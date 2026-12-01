<?php

namespace Tests\Feature;

use App\Mail\StudentVerificationCode;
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
            'CNE' => 'OTP-'.bin2hex(random_bytes(6)), 'filiere' => 'Info',
            'niveau' => 'L3', 'departement' => 'Sciences',
            'password' => 'Secret@12345', 'password_confirmation' => 'Secret@12345',
        ];
    }

    private function registerStudent(): array
    {
        $email = 'otp-'.bin2hex(random_bytes(5)).'@usms.ac.ma';
        $response = $this->postJson('/api/auth/register', $this->payload($email))->assertCreated();
        $response->assertJsonPath('data.mail_sent', true);
        $mail = Mail::sent(StudentVerificationCode::class)->last();

        return [$email, $mail->code, User::where('email', $email)->firstOrFail()];
    }

    public function test_domain_is_case_insensitive_and_university_only(): void
    {
        foreach (['a@gmail.com', 'a@outlook.com', 'a@usms.ac.ma.evil.test', 'not-an-email'] as $email) {
            $this->postJson('/api/auth/register', $this->payload($email))
                ->assertUnprocessable()->assertJsonValidationErrors('email');
            $this->assertDatabaseMissing('UTILISATEUR', ['email' => $email]);
        }
        $this->postJson('/api/auth/register', $this->payload('Case@USMS.AC.MA'))
            ->assertCreated()->assertJsonPath('data.email', 'case@usms.ac.ma');
        Mail::assertSent(StudentVerificationCode::class);
    }

    public function test_registration_stores_only_hash_and_blocks_login_until_verified(): void
    {
        [$email, $code, $user] = $this->registerStudent();
        $record = StudentEmailVerification::findOrFail($user->id_utilisateur);
        $this->assertMatchesRegularExpression('/^[0-9]{6}$/', $code);
        $this->assertNotSame($code, $record->otp_hash);
        $this->assertTrue(Hash::check(hash_hmac('sha256', $email.'|'.$code, config('app.key')), $record->otp_hash));
        $this->assertEquals(300, $record->sent_at->diffInSeconds($record->expires_at));
        $this->assertGuest('web');
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'Secret@12345'])
            ->assertForbidden()->assertJsonPath('code', 'EMAIL_NOT_VERIFIED');

        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertOk();
        $record->refresh();
        $this->assertNotNull($record->verified_at);
        $this->assertNull($record->otp_hash);
        $this->assertNull($record->expires_at);
        $this->assertGuest('web');
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'Secret@12345'])->assertOk();
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
    }

    public function test_expired_code_is_rejected_at_five_minutes(): void
    {
        [$email, $code] = $this->registerStudent();
        $this->travel(5)->minutes();
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
    }

    public function test_five_wrong_attempts_persist_and_invalidate_code(): void
    {
        [$email, $code, $user] = $this->registerStudent();
        $wrong = $code === '000000' ? '111111' : '000000';
        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $wrong])->assertUnprocessable();
            $this->assertDatabaseHas('STUDENT_EMAIL_VERIFICATION', ['id_utilisateur' => $user->id_utilisateur, 'attempts' => $attempt]);
        }
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
        $this->assertNull(StudentEmailVerification::find($user->id_utilisateur)->otp_hash);
    }

    public function test_resend_cooldown_and_previous_code_invalidation(): void
    {
        [$email, $code, $user] = $this->registerStudent();
        $this->postJson('/api/auth/resend-otp', compact('email'))->assertStatus(429);
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/resend-otp', compact('email'))->assertOk();
        $newCode = Mail::sent(StudentVerificationCode::class)->last()->code;
        $record = StudentEmailVerification::find($user->id_utilisateur);
        $this->assertEquals(0, $record->attempts);
        $this->assertNotSame($code, $newCode);
        $this->postJson('/api/auth/verify-email', compact('email', 'code'))->assertUnprocessable();
        $this->postJson('/api/auth/verify-email', ['email' => $email, 'code' => $newCode])->assertOk();
    }

    public function test_pending_accounts_cannot_use_protected_resources_even_with_session(): void
    {
        [$email, $code, $user] = $this->registerStudent();
        Sanctum::actingAs($user);
        foreach (['/api/profile', '/api/clubs', '/api/auth/me'] as $path) {
            $this->getJson($path)->assertForbidden()->assertJsonPath('code', 'EMAIL_NOT_VERIFIED');
        }
    }

    public function test_unavailable_mail_keeps_account_pending_without_exposing_code(): void
    {
        config(['edulink.otp_mailer' => 'log']);
        $payload = $this->payload();
        $response = $this->postJson('/api/auth/register', $payload)->assertCreated();
        $response->assertJsonPath('data.mail_sent', false);
        $record = StudentEmailVerification::where('email', $payload['email'])->firstOrFail();
        $this->assertNull($record->otp_hash);
        $this->assertNull($record->verified_at);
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

        Mail::swap(new MailManager($this->app));
        Mail::fake();
        config(['edulink.otp_mailer' => 'array']);
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/resend-otp', ['email' => $payload['email']])->assertOk();
        $mail = Mail::sent(StudentVerificationCode::class)->last();
        $this->assertStringContainsString($mail->code, $mail->render());
        $this->postJson('/api/auth/verify-email', ['email' => $payload['email'], 'code' => $mail->code])->assertOk();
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
