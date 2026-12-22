<?php

namespace Tests\Feature;

use App\Mail\NewOrganizerRegistrationRequestMail;
use App\Mail\OrganizerRegistrationApprovedMail;
use App\Mail\OrganizerRegistrationRejectedMail;
use App\Mail\RegistrationVerificationCode;
use App\Models\Organisateur;
use App\Models\OrganizerRegistrationRequest;
use App\Models\PendingRegistration;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class OrganizerRegistrationTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/']);
    }

    private function payload(string $email, array $overrides = []): array
    {
        return array_merge([
            'nom' => 'Berrada', 'prenom' => 'Salma', 'email' => $email,
            'fonction' => 'Coordinatrice vie associative', 'organisme' => 'Université SMS',
            'password' => 'Organisateur@123', 'password_confirmation' => 'Organisateur@123',
            'role' => 'administrateur',
        ], $overrides);
    }

    private function registerAndVerify(string $email): array
    {
        $this->postJson('/api/auth/register-organizer', $this->payload($email))
            ->assertCreated()
            ->assertJsonPath('data.role', 'organisateur')
            ->assertJsonPath('data.verification_required', true)
            ->assertJsonPath('data.mail_sent', true);

        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
        $pending = PendingRegistration::where('email', $email)->firstOrFail();
        $this->assertSame('organisateur', $pending->role);
        $this->assertNotSame('Organisateur@123', $pending->mot_de_passe);
        $this->assertTrue(Hash::check('Organisateur@123', $pending->mot_de_passe));

        $mail = Mail::sent(RegistrationVerificationCode::class)->last();
        $this->assertSame('organisateur', $mail->accountRole);

        $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $mail->code])
            ->assertOk()
            ->assertJsonPath('data.role', 'organisateur')
            ->assertJsonPath('data.pending_approval', true)
            ->assertJsonPath('data.verification_required', false);

        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
        $request = OrganizerRegistrationRequest::where('email', $email)->firstOrFail();
        $this->assertSame('pending', $request->statut);
        $this->assertNotNull($request->email_verified_at);
        $this->assertGuest('web');

        return [$request, $pending];
    }

    public function test_organizer_registration_requires_otp_and_creates_pending_request_without_active_account(): void
    {
        $admin = $this->createAdministrateur();
        [$request] = $this->registerAndVerify('salma.berrada@example.com');

        $this->assertSame('Coordinatrice vie associative', $request->fonction);
        $this->assertSame('Université SMS', $request->organisme);
        $this->assertSame(0, User::where('email', 'salma.berrada@example.com')->count());
        $this->assertSame(0, User::where('email', 'salma.berrada@example.com')->where('role', 'administrateur')->count());

        Mail::assertSent(NewOrganizerRegistrationRequestMail::class, fn ($mail) => $mail->hasTo($admin->email)
            && $mail->applicantEmail === 'salma.berrada@example.com');
        $this->assertDatabaseHas('NOTIFICATION', [
            'id_destinataire' => $admin->id_utilisateur,
            'type_notification' => 'demande_organisateur',
            'canal_envoi' => 'in_app',
        ]);

        $this->postJson('/api/auth/login', ['email' => 'salma.berrada@example.com', 'password' => 'Organisateur@123'])
            ->assertForbidden()->assertJsonPath('code', 'ORGANIZER_PENDING_APPROVAL');
        $this->assertGuest('web');
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->getJson('/api/dashboard/organizer')->assertUnauthorized();
    }

    public function test_non_admins_cannot_list_or_decide_organizer_requests(): void
    {
        $request = OrganizerRegistrationRequest::create([
            'nom' => 'Test', 'prenom' => 'Organisateur', 'email' => 'pending.org@example.com',
            'mot_de_passe' => Hash::make('Organisateur@123'), 'statut' => 'pending', 'email_verified_at' => now(),
        ]);

        $this->getJson('/api/admin/organizer-requests')->assertUnauthorized();
        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/approve')->assertUnauthorized();

        Sanctum::actingAs($this->createEtudiant());
        $this->getJson('/api/admin/organizer-requests')->assertForbidden();
        $this->getJson('/api/admin/organizer-requests/'.$request->id)->assertForbidden();
        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/approve')->assertForbidden();
        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/reject')->assertForbidden();

        Sanctum::actingAs($this->createOrganisateur());
        $this->getJson('/api/admin/organizer-requests')->assertForbidden();
        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/approve')->assertForbidden();

        $this->assertDatabaseHas('ORGANIZER_REGISTRATION_REQUEST', ['id' => $request->id, 'statut' => 'pending']);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => 'pending.org@example.com']);
    }

    public function test_administrator_approval_creates_active_organizer_account_and_notifies_applicant(): void
    {
        $admin = $this->createAdministrateur();
        [$request] = $this->registerAndVerify('approved.org@example.com');

        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/organizer-requests')
            ->assertOk()
            ->assertJsonPath('data.counts.pending', 1)
            ->assertJsonPath('data.requests.0.email', 'approved.org@example.com')
            ->assertJsonMissingPath('data.requests.0.mot_de_passe');
        $this->getJson('/api/admin/organizer-requests/'.$request->id)
            ->assertOk()
            ->assertJsonPath('data.request.statut', 'pending');

        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/approve')
            ->assertOk()
            ->assertJsonPath('data.request.statut', 'approved')
            ->assertJsonPath('data.mail_sent', true)
            ->assertJsonPath('data.user.role', 'organisateur');

        $user = User::where('email', 'approved.org@example.com')->firstOrFail();
        $this->assertSame('organisateur', $user->role);
        $this->assertSame('actif', $user->statut);
        $this->assertTrue(Hash::check('Organisateur@123', $user->mot_de_passe));
        $this->assertNotSame('Organisateur@123', $user->mot_de_passe);
        $organisateur = Organisateur::findOrFail($user->id_utilisateur);
        $this->assertSame('Coordinatrice vie associative', $organisateur->fonction);
        $this->assertSame('Université SMS', $organisateur->organisme);
        $this->assertFalse($user->fresh()->needsOrganizerActivation());

        $request->refresh();
        $this->assertSame('approved', $request->statut);
        $this->assertSame($admin->id_utilisateur, $request->decided_by);
        $this->assertNotNull($request->decided_at);
        Mail::assertSent(OrganizerRegistrationApprovedMail::class, fn ($mail) => $mail->hasTo('approved.org@example.com'));

        // La décision ne peut pas être rejouée.
        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/approve')->assertUnprocessable();

        // Le nouvel organisateur peut se connecter et accéder à son interface.
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['email' => 'approved.org@example.com', 'password' => 'Organisateur@123'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'organisateur');
        Sanctum::actingAs($user->fresh());
        $this->getJson('/api/dashboard/organizer')->assertOk();
        $this->getJson('/api/events/managed-clubs')->assertOk();
    }

    public function test_rejection_keeps_account_unauthorized_and_notifies_applicant(): void
    {
        $admin = $this->createAdministrateur();
        [$request] = $this->registerAndVerify('rejected.org@example.com');

        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/reject', ['reason' => 'Demande incomplète'])
            ->assertOk()
            ->assertJsonPath('data.request.statut', 'rejected')
            ->assertJsonPath('data.mail_sent', true);

        $request->refresh();
        $this->assertSame('rejected', $request->statut);
        $this->assertSame('Demande incomplète', $request->rejection_reason);
        $this->assertSame($admin->id_utilisateur, $request->decided_by);
        $this->assertNotNull($request->decided_at);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => 'rejected.org@example.com']);
        Mail::assertSent(OrganizerRegistrationRejectedMail::class, fn ($mail) => $mail->hasTo('rejected.org@example.com')
            && $mail->reason === 'Demande incomplète');

        $this->postJson('/api/admin/organizer-requests/'.$request->id.'/reject')->assertUnprocessable();

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['email' => 'rejected.org@example.com', 'password' => 'Organisateur@123'])
            ->assertForbidden()->assertJsonPath('code', 'ORGANIZER_REQUEST_REJECTED');
        $this->assertGuest('web');
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->getJson('/api/dashboard/organizer')->assertUnauthorized();

        // Une nouvelle demande reste possible après un refus.
        $this->postJson('/api/auth/register-organizer', $this->payload('rejected.org@example.com', ['password' => 'Nouveau@12345', 'password_confirmation' => 'Nouveau@12345']))
            ->assertCreated();
    }

    public function test_duplicate_and_invalid_organizer_registrations_are_rejected(): void
    {
        $this->postJson('/api/auth/register-organizer', $this->payload('bad-email', ['password' => 'short', 'password_confirmation' => 'different']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);

        $this->createEtudiant(['email' => 'existing.student@example.com']);
        $this->postJson('/api/auth/register-organizer', $this->payload('existing.student@example.com'))
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        [$request] = $this->registerAndVerify('duplicate.org@example.com');
        $this->postJson('/api/auth/register-organizer', $this->payload('duplicate.org@example.com'))
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('ORGANIZER_REGISTRATION_REQUEST', 1);
        $this->assertSame('pending', $request->fresh()->statut);
    }

    public function test_organizer_otp_expiry_resend_and_attempt_limits(): void
    {
        $email = 'otp.organizer@example.com';
        $this->postJson('/api/auth/register-organizer', $this->payload($email))->assertCreated();
        $firstCode = Mail::sent(RegistrationVerificationCode::class)->last()->code;
        $pending = PendingRegistration::where('email', $email)->firstOrFail();

        $this->postJson('/api/auth/resend-otp', compact('email'))->assertStatus(429);
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/resend-otp', compact('email'))->assertOk();
        $secondCode = Mail::sent(RegistrationVerificationCode::class)->last()->code;
        $this->assertNotSame($firstCode, $secondCode);

        $wrong = $secondCode === '000000' ? '111111' : '000000';
        $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $wrong])->assertUnprocessable();
        $this->assertDatabaseHas('PENDING_REGISTRATION', ['id' => $pending->id, 'attempts' => 1]);
        $this->assertDatabaseMissing('ORGANIZER_REGISTRATION_REQUEST', ['email' => $email]);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);

        $this->travel(5)->minutes();
        $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $secondCode])->assertUnprocessable();
        $this->assertDatabaseMissing('ORGANIZER_REGISTRATION_REQUEST', ['email' => $email]);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
    }
}
