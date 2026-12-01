<?php

namespace Tests\Feature;

use App\Mail\OrganizerActivationMail;
use App\Models\OrganizerActivation;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class OrganizerActivationTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/']);
    }

    private function createOrganizerAccount(): array
    {
        $admin = $this->createAdministrateur();
        Sanctum::actingAs($admin);

        $email = 'organisateur.'.bin2hex(random_bytes(4)).'@example.com';
        $this->postJson('/api/admin/users/organisateurs', [
            'nom' => 'Nouvel',
            'prenom' => 'Organisateur',
            'email' => $email,
            'telephone' => '0611223344',
            'fonction' => 'Chargé de la vie associative',
            'organisme' => 'Université',
        ])->assertCreated()->assertJsonPath('data.mail_sent', true);

        $user = User::query()->where('email', $email)->firstOrFail();
        $mail = Mail::sent(OrganizerActivationMail::class)->last();
        parse_str((string) parse_url($mail->activationUrl, PHP_URL_QUERY), $query);

        return [$user, $query['token'], $admin];
    }

    public function test_administrator_creates_organizer_with_pending_activation(): void
    {
        [$user] = $this->createOrganizerAccount();

        $this->assertSame('organisateur', $user->role);
        $this->assertSame('actif', $user->statut);
        $this->assertNotNull($user->organisateur);
        $activation = OrganizerActivation::findOrFail($user->id_utilisateur);
        $this->assertNull($activation->activated_at);
        $this->assertNotNull($activation->expires_at);
        $this->assertTrue($user->needsOrganizerActivation());
    }

    public function test_pending_organizer_cannot_access_protected_resources(): void
    {
        [$user] = $this->createOrganizerAccount();
        Sanctum::actingAs($user);

        $this->getJson('/api/auth/me')
            ->assertForbidden()
            ->assertJsonPath('code', 'ORGANIZER_NOT_ACTIVATED');
        $this->getJson('/api/clubs')
            ->assertForbidden()
            ->assertJsonPath('code', 'ORGANIZER_NOT_ACTIVATED');
    }

    public function test_activation_requires_a_valid_token_and_sets_the_password(): void
    {
        [$user, $token] = $this->createOrganizerAccount();

        $this->postJson('/api/auth/organizer-activation/check', [
            'email' => $user->email,
            'token' => str_repeat('a', 64),
        ])->assertUnprocessable()->assertJsonValidationErrors('token');

        $this->postJson('/api/auth/organizer-activation/check', [
            'email' => $user->email,
            'token' => $token,
        ])->assertOk()->assertJsonPath('data.user.email', $user->email);

        $this->postJson('/api/auth/activate-organizer', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'Organisateur@123',
            'password_confirmation' => 'Different@123',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->postJson('/api/auth/activate-organizer', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'Organisateur@123',
            'password_confirmation' => 'Organisateur@123',
        ])->assertOk();

        $user->refresh();
        $this->assertTrue(Hash::check('Organisateur@123', $user->mot_de_passe));
        $this->assertFalse($user->needsOrganizerActivation());
        $this->assertNotNull(OrganizerActivation::find($user->id_utilisateur)->activated_at);

        // Le lien ne peut pas être rejoué.
        $this->postJson('/api/auth/activate-organizer', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'Autre@12345',
            'password_confirmation' => 'Autre@12345',
        ])->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_activation_sends_a_new_link_after_cooldown_and_expires_old_links(): void
    {
        [$user, $oldToken, $admin] = $this->createOrganizerAccount();

        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/users/'.$user->id_utilisateur.'/activation-email')
            ->assertStatus(429);

        $this->travel(61)->seconds();
        Mail::fake();

        $this->postJson('/api/admin/users/'.$user->id_utilisateur.'/activation-email')
            ->assertOk()->assertJsonPath('data.mail_sent', true);

        $mail = Mail::sent(OrganizerActivationMail::class)->last();
        parse_str((string) parse_url($mail->activationUrl, PHP_URL_QUERY), $query);
        $newToken = $query['token'];
        $this->assertNotSame($oldToken, $newToken);

        $this->postJson('/api/auth/organizer-activation/check', [
            'email' => $user->email,
            'token' => $oldToken,
        ])->assertUnprocessable();

        $this->travel(73)->hours();

        $this->postJson('/api/auth/organizer-activation/check', [
            'email' => $user->email,
            'token' => $newToken,
        ])->assertUnprocessable()->assertJsonValidationErrors('token');
    }
}
