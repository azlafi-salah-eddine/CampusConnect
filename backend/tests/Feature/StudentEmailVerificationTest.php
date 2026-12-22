<?php

namespace Tests\Feature;

use App\Mail\RegistrationVerificationCode;
use App\Mail\StudentVerificationCode;
use App\Models\Filiere;
use App\Models\PendingRegistration;
use App\Models\StudentEmailVerification;
use App\Models\User;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Mail\MailManager;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class StudentEmailVerificationTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/']);
    }

    private function payload(string $email = 'otp-test@usms.ac.ma'): array
    {
        return [
            'nom' => 'Test', 'prenom' => 'OTP', 'email' => $email,
            'id_filiere' => Filiere::firstOrCreate(['nom' => 'Info'], ['active' => true])->getKey(),
            'password' => 'Secret@12345', 'password_confirmation' => 'Secret@12345',
        ];
    }

    private function registerStudent(): array
    {
        $email = 'otp-'.bin2hex(random_bytes(5)).'@usms.ac.ma';
        $response = $this->postJson('/api/auth/register', $this->payload($email))->assertCreated();
        $response->assertJsonPath('data.mail_sent', true);
        $mail = Mail::sent(RegistrationVerificationCode::class)->last();
        $pending = PendingRegistration::where('email', $email)->firstOrFail();

        return [$email, $mail->code, $pending];
    }

    public function test_domain_is_case_insensitive_and_university_only(): void
    {
        foreach (['a@gmail.com', 'a@outlook.com', 'a@usms.ac.ma.evil.test', 'not-an-email'] as $email) {
            $this->postJson('/api/auth/register', $this->payload($email))
                ->assertUnprocessable()->assertJsonValidationErrors('email');
            $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
            $this->assertDatabaseMissing('PENDING_REGISTRATION', ['email' => $email]);
        }
        $this->postJson('/api/auth/register', $this->payload('Case@USMS.AC.MA'))
            ->assertCreated()->assertJsonPath('data.email', 'case@usms.ac.ma');
        Mail::assertSent(RegistrationVerificationCode::class);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => 'case@usms.ac.ma']);
        $this->assertDatabaseHas('PENDING_REGISTRATION', ['email' => 'case@usms.ac.ma', 'role' => 'etudiant']);
    }

    public function test_unverified_student_is_not_inserted_in_users_and_account_is_created_after_verification(): void
    {
        [$email, $code, $pending] = $this->registerStudent();
        $record = PendingRegistration::findOrFail($pending->id);
        $this->assertMatchesRegularExpression('/^[0-9]{6}$/', $code);
        $this->assertNotSame($code, $record->otp_hash);
        $this->assertTrue(Hash::check(hash_hmac('sha256', $email.'|'.$code, config('app.key')), $record->otp_hash));
        $this->assertEquals(300, $record->sent_at->diffInSeconds($record->expires_at));
        $this->assertNotSame('Secret@12345', $record->mot_de_passe);
        $this->assertTrue(Hash::check('Secret@12345', $record->mot_de_passe));
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
        $this->assertGuest('web');
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'Secret@12345'])
            ->assertForbidden()->assertJsonPath('code', 'EMAIL_NOT_VERIFIED');
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);

        $this->postJson('/api/auth/verify-email', compact('email', 'code'))
            ->assertOk()
            ->assertJsonPath('data.account_created', true)
            ->assertJsonPath('data.role', 'etudiant')
            ->assertJsonPath('data.onboarding_required', true);

        $this->assertDatabaseHas('UTILISATEUR', ['email' => $email, 'role' => 'etudiant']);
        $user = User::where('email', $email)->firstOrFail();
        $this->assertTrue(Hash::check('Secret@12345', $user->mot_de_passe));
        $this->assertDatabaseHas('ETUDIANT', [
            'id_utilisateur' => $user->id_utilisateur,
            'id_filiere' => $this->payload()['id_filiere'],
        ]);
        $this->assertNotNull(StudentEmailVerification::findOrFail($user->id_utilisateur)->verified_at);
        $this->assertFalse($user->fresh()->needsEmailVerification());
        $record->refresh();
        $this->assertNotNull($record->verified_at);
        $this->assertNotNull($record->consumed_at);
        $this->assertNull($record->otp_hash);
        $this->assertNull($record->expires_at);
        $this->assertAuthenticated('web');

        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
        $this->postJson('/api/auth/logout')->assertOk();
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'Secret@12345'])
            ->assertOk()->assertJsonPath('data.user.role', 'etudiant');
    }

    public function test_expired_code_is_rejected_at_five_minutes(): void
    {
        [$email, $code] = $this->registerStudent();
        $this->travel(5)->minutes();
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
    }

    public function test_five_wrong_attempts_persist_and_invalidate_code(): void
    {
        [$email, $code, $pending] = $this->registerStudent();
        $wrong = $code === '000000' ? '111111' : '000000';
        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $wrong])->assertUnprocessable();
            $this->assertDatabaseHas('PENDING_REGISTRATION', ['id' => $pending->id, 'attempts' => $attempt]);
        }
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
        $this->assertNull(PendingRegistration::find($pending->id)->otp_hash);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
    }

    public function test_resend_cooldown_and_previous_code_invalidation(): void
    {
        [$email, $code, $pending] = $this->registerStudent();
        $this->postJson('/api/auth/resend-otp', compact('email'))->assertStatus(429);
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/resend-otp', compact('email'))->assertOk();
        $newCode = Mail::sent(RegistrationVerificationCode::class)->last()->code;
        $record = PendingRegistration::findOrFail($pending->id);
        $this->assertEquals(0, $record->attempts);
        $this->assertEquals(1, $record->resend_count);
        $this->assertNotSame($code, $newCode);
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
        $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $newCode])->assertOk();
        $this->assertDatabaseHas('UTILISATEUR', ['email' => $email, 'role' => 'etudiant']);
    }

    public function test_resend_attempts_are_capped_and_never_create_an_account(): void
    {
        [$email] = $this->registerStudent();
        for ($i = 0; $i < 5; $i++) {
            $this->travel(61)->seconds();
            $this->postJson('/api/auth/resend-otp', compact('email'))->assertOk();
        }
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/resend-otp', compact('email'))->assertStatus(429);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
    }

    public function test_pending_registration_and_legacy_unverified_student_cannot_use_protected_resources(): void
    {
        [$email] = $this->registerStudent();
        $this->assertGuest('web');
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->getJson('/api/profile')->assertUnauthorized();
        $this->getJson('/api/clubs')->assertUnauthorized();
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);

        $student = $this->createEtudiant();
        StudentEmailVerification::create([
            'id_utilisateur' => $student->id_utilisateur,
            'email' => strtolower($student->email),
            'verified_at' => null,
        ]);
        Sanctum::actingAs($student);
        foreach (['/api/profile', '/api/clubs', '/api/auth/me'] as $path) {
            $this->getJson($path)->assertForbidden()->assertJsonPath('code', 'EMAIL_NOT_VERIFIED');
        }
    }

    public function test_unavailable_mail_keeps_pending_without_exposing_code_or_creating_account(): void
    {
        config(['edulink.otp_mailer' => 'log']);
        $payload = $this->payload();
        $response = $this->postJson('/api/auth/register', $payload)->assertCreated();
        $response->assertJsonPath('data.mail_sent', false);
        $record = PendingRegistration::where('email', $payload['email'])->firstOrFail();
        $this->assertNull($record->otp_hash);
        $this->assertNull($record->verified_at);
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $payload['email']]);
        Mail::assertNothingSent();
        $this->assertStringNotContainsString('otp_hash', $response->getContent());
    }

    public function test_registration_verification_and_resend_are_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/register', [])->assertUnprocessable();
        }
        $this->postJson('/api/auth/register', [])->assertStatus(429);
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/auth/verify-email', ['email' => 'unknown@usms.ac.ma', 'code' => '123456'])->assertUnprocessable();
        }
        $this->postJson('/api/auth/verify-email', ['email' => 'unknown@usms.ac.ma', 'code' => '123456'])->assertStatus(429);
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/resend-otp', ['email' => 'unknown@usms.ac.ma'])->assertOk();
        }
        $this->postJson('/api/auth/resend-otp', ['email' => 'unknown@usms.ac.ma'])->assertStatus(429);
    }

    public function test_smtp_failure_is_safe_and_retry_recovers(): void
    {
        config(['edulink.otp_mailer' => 'smtp']);
        $transport = \Mockery::mock(Mailer::class);
        $transport->shouldReceive('to')->once()->andThrow(new \RuntimeException('Private SMTP failure details'));
        Mail::shouldReceive('mailer')->with('smtp')->once()->andReturn($transport);
        $payload = $this->payload();
        $response = $this->postJson('/api/auth/register', $payload)->assertCreated();
        $response->assertJsonPath('data.mail_sent', false);
        $this->assertStringNotContainsString('Private SMTP', $response->getContent());
        $this->assertGuest('web');
        $this->assertDatabaseMissing('UTILISATEUR', ['email' => $payload['email']]);

        Mail::swap(new MailManager($this->app));
        Mail::fake();
        config(['edulink.otp_mailer' => 'array']);
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/resend-otp', ['email' => $payload['email']])->assertOk();
        $mail = Mail::sent(RegistrationVerificationCode::class)->last();
        $this->assertStringContainsString($mail->code, $mail->render());
        $this->postJson('/api/auth/verify-email', ['email' => $payload['email'], 'code' => $mail->code])->assertOk();
        $this->assertDatabaseHas('UTILISATEUR', ['email' => $payload['email'], 'role' => 'etudiant']);
    }

    public function test_malformed_email_array_is_rejected_without_server_error(): void
    {
        $this->postJson('/api/auth/resend-otp', ['email' => ['invalid']])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_email_change_requires_new_verification_and_password(): void
    {
        $student = $this->createEtudiant(['email' => 'old@usms.ac.ma']);
        Sanctum::actingAs($student);
        $payload = ['nom' => $student->nom, 'prenom' => $student->prenom,
            'email' => 'new@usms.ac.ma', 'CNE' => $student->etudiant->CNE];
        $this->putJson('/api/profile', $payload)->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $this->putJson('/api/profile', [...$payload, 'current_password' => 'Password@123'])
            ->assertOk()->assertJsonPath('data.verification_required', true);
        $this->assertTrue($student->fresh()->needsEmailVerification());
        Mail::assertSent(StudentVerificationCode::class);
    }
}
