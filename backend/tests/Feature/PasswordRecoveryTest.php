<?php

namespace Tests\Feature;

use App\Mail\PasswordResetCode;
use App\Models\PasswordResetOtp;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class PasswordRecoveryTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/']);
    }

    private function student(string $email = 'recup.etudiant@usms.ac.ma'): User
    {
        return $this->createEtudiant([
            'email' => $email,
            'mot_de_passe' => Hash::make('Ancien@12345'),
        ]);
    }

    private function requestCode(User $student): string
    {
        $this->postJson('/api/auth/forgot-password', ['email' => $student->email])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'Si cette adresse correspond à un compte éligible, un code de vérification vous sera envoyé.'
            );

        return Mail::sent(PasswordResetCode::class)->last()->code;
    }

    public function test_eligible_student_receives_a_hashed_code_valid_for_five_minutes(): void
    {
        $student = $this->student();
        $code = $this->requestCode($student);

        $this->assertMatchesRegularExpression('/^[0-9]{6}$/', $code);
        $record = PasswordResetOtp::findOrFail($student->id_utilisateur);
        $this->assertNotSame($code, $record->otp_hash);
        $this->assertTrue(Hash::check(
            hash_hmac('sha256', 'password-reset|'.$student->email.'|'.$code, config('app.key')),
            $record->otp_hash
        ));
        $this->assertNull($record->used_at);
        $this->assertNull($record->reset_token_hash);
        $this->assertSame(300, (int) $record->sent_at->diffInSeconds($record->expires_at));
        Mail::assertSent(PasswordResetCode::class, fn (PasswordResetCode $mail) => $mail->hasTo($student->email));
    }

    public function test_invalid_domain_is_rejected_and_unknown_university_email_is_generic(): void
    {
        $this->postJson('/api/auth/forgot-password', ['email' => 'etudiant@gmail.com'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        Mail::assertNothingSent();

        $this->postJson('/api/auth/forgot-password', ['email' => 'inconnu'.bin2hex(random_bytes(4)).'@usms.ac.ma'])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'Si cette adresse correspond à un compte éligible, un code de vérification vous sera envoyé.'
            );
        Mail::assertNothingSent();
    }

    public function test_correct_code_returns_single_use_token_and_resets_password(): void
    {
        $student = $this->student();
        $code = $this->requestCode($student);

        $verify = $this->postJson('/api/auth/verify-reset-otp', [
            'email' => $student->email,
            'code' => $code,
        ])->assertOk()->assertJsonStructure(['data' => ['reset_token', 'expires_in']]);

        $token = $verify->json('data.reset_token');
        $this->assertSame(64, strlen($token));

        $this->postJson('/api/auth/reset-password', [
            'email' => $student->email,
            'token' => $token,
            'password' => 'Nouveau@12345',
            'password_confirmation' => 'Nouveau@12345',
        ])->assertOk();

        $fresh = $student->fresh();
        $this->assertTrue(Hash::check('Nouveau@12345', $fresh->mot_de_passe));
        $this->assertFalse(Hash::check('Ancien@12345', $fresh->mot_de_passe));

        $record = PasswordResetOtp::findOrFail($student->id_utilisateur);
        $this->assertNotNull($record->used_at);
        $this->assertNull($record->reset_token_hash);
        $this->assertNull($record->otp_hash);

        // Le jeton est à usage unique.
        $this->postJson('/api/auth/reset-password', [
            'email' => $student->email,
            'token' => $token,
            'password' => 'Encore@12345',
            'password_confirmation' => 'Encore@12345',
        ])->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_wrong_code_attempts_are_limited_and_invalidate_the_code(): void
    {
        $student = $this->student();
        $code = $this->requestCode($student);
        $wrong = $code === '000000' ? '111111' : '000000';

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/auth/verify-reset-otp', [
                'email' => $student->email,
                'code' => $wrong,
            ])->assertUnprocessable();
            $this->assertDatabaseHas('PASSWORD_RESET_OTP', [
                'id_utilisateur' => $student->id_utilisateur,
                'attempts' => $attempt,
            ]);
        }

        $this->assertNull(PasswordResetOtp::find($student->id_utilisateur)->otp_hash);
        $this->postJson('/api/auth/verify-reset-otp', [
            'email' => $student->email,
            'code' => $code,
        ])->assertUnprocessable();
    }

    public function test_expired_code_is_rejected(): void
    {
        $student = $this->student();
        $code = $this->requestCode($student);

        $this->travel(5)->minutes();

        $this->postJson('/api/auth/verify-reset-otp', [
            'email' => $student->email,
            'code' => $code,
        ])->assertUnprocessable()->assertJsonValidationErrors('code');
    }

    public function test_resend_cooldown_prevents_new_code_then_allows_it(): void
    {
        $student = $this->student();
        $this->requestCode($student);
        $firstHash = PasswordResetOtp::findOrFail($student->id_utilisateur)->otp_hash;
        $this->assertSame(1, Mail::sent(PasswordResetCode::class)->count());

        $this->postJson('/api/auth/forgot-password', ['email' => $student->email])
            ->assertOk()
            ->assertJsonPath('data.resend_after', 60);
        $this->assertSame(1, Mail::sent(PasswordResetCode::class)->count());
        $this->assertSame($firstHash, PasswordResetOtp::find($student->id_utilisateur)->otp_hash);

        $this->travel(61)->seconds();
        $this->postJson('/api/auth/forgot-password', ['email' => $student->email])->assertOk();
        $this->assertSame(2, Mail::sent(PasswordResetCode::class)->count());
        $this->assertNotSame($firstHash, PasswordResetOtp::find($student->id_utilisateur)->otp_hash);
    }

    public function test_reset_authorization_expires_after_fifteen_minutes(): void
    {
        $student = $this->student();
        $code = $this->requestCode($student);
        $token = $this->postJson('/api/auth/verify-reset-otp', [
            'email' => $student->email,
            'code' => $code,
        ])->assertOk()->json('data.reset_token');

        $this->travel(16)->minutes();

        $this->postJson('/api/auth/reset-password', [
            'email' => $student->email,
            'token' => $token,
            'password' => 'Nouveau@12345',
            'password_confirmation' => 'Nouveau@12345',
        ])->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_password_confirmation_must_match(): void
    {
        $student = $this->student();
        $code = $this->requestCode($student);
        $token = $this->postJson('/api/auth/verify-reset-otp', [
            'email' => $student->email,
            'code' => $code,
        ])->assertOk()->json('data.reset_token');

        $this->postJson('/api/auth/reset-password', [
            'email' => $student->email,
            'token' => $token,
            'password' => 'Nouveau@12345',
            'password_confirmation' => 'Different@12345',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_forgot_password_endpoint_is_rate_limited(): void
    {
        $email = 'limite'.bin2hex(random_bytes(4)).'@usms.ac.ma';
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/forgot-password', ['email' => $email])->assertOk();
        }

        $this->postJson('/api/auth/forgot-password', ['email' => $email])->assertStatus(429);
    }
}
