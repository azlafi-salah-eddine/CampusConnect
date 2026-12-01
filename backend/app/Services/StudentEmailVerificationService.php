<?php

namespace App\Services;

use App\Mail\StudentVerificationCode;
use App\Models\StudentEmailVerification;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class StudentEmailVerificationService
{
    public function enroll(User $user): void
    {
        StudentEmailVerification::updateOrCreate(['id_utilisateur' => $user->id_utilisateur], [
            'email' => strtolower($user->email),
            'otp_hash' => null,
            'expires_at' => null,
            'sent_at' => null,
            'verified_at' => null,
            'attempts' => 0,
        ]);
    }

    public function send(User $user): array
    {
        return DB::transaction(function () use ($user) {
            $record = StudentEmailVerification::whereKey($user->id_utilisateur)->lockForUpdate()->first();
            if (! $record || ! $user->isEtudiant() || ! $user->isActif()) {
                return ['mail_sent' => true, 'resend_after' => 60];
            }
            if ($record->verified_at && $record->email === strtolower($user->email)) {
                return ['mail_sent' => true, 'resend_after' => 60];
            }
            if ($record->sent_at && $record->sent_at->copy()->addSeconds(60)->isFuture()) {
                abort(429, 'Veuillez patienter 60 secondes avant de demander un nouveau code.');
            }

            do {
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            } while ($record->otp_hash && Hash::check($this->secret($user->email, $code), $record->otp_hash));
            $record->fill([
                'email' => strtolower($user->email),
                'otp_hash' => Hash::make($this->secret($user->email, $code)),
                'expires_at' => now()->addMinutes(5),
                'sent_at' => now(),
                'attempts' => 0,
                'verified_at' => null,
            ])->save();

            try {
                $mailer = config('edulink.otp_mailer');
                $transport = config("mail.mailers.{$mailer}.transport");
                if ($transport !== 'smtp' && ! (app()->runningUnitTests() && $transport === 'array')) {
                    throw new \RuntimeException('Un transport SMTP est requis.');
                }
                Mail::mailer($mailer)->to($user->email)->send(new StudentVerificationCode($code, $user->nom_complet));
            } catch (Throwable) {
                // Do not log transport exceptions: they may contain the message or SMTP credentials.
                $record->update(['otp_hash' => null, 'expires_at' => null]);

                return ['mail_sent' => false, 'resend_after' => 60];
            }

            return ['mail_sent' => true, 'resend_after' => 60];
        });
    }

    public function verify(string $email, string $code): void
    {
        $error = DB::transaction(function () use ($email, $code) {
            $record = StudentEmailVerification::where('email', $email)->lockForUpdate()->first();
            $user = $record ? User::find($record->id_utilisateur) : null;
            if (! $record || ! $user || ! $user->isActif() || strtolower($user->email) !== $email
                || $record->verified_at || ! $record->otp_hash || ! $record->expires_at
                || $record->expires_at->lessThanOrEqualTo(now()) || $record->attempts >= 5) {
                return 'Code invalide, expiré ou déjà utilisé. Demandez un nouveau code.';
            }

            $record->attempts++;
            if (! Hash::check($this->secret($email, $code), $record->otp_hash)) {
                if ($record->attempts >= 5) {
                    $record->otp_hash = null;
                    $record->expires_at = null;
                }
                $record->save();

                return 'Code incorrect. Après 5 essais, un nouveau code est nécessaire.';
            }

            $record->update(['verified_at' => now(), 'otp_hash' => null, 'expires_at' => null]);

            return null;
        });

        // Throw outside the transaction so failed attempts remain persisted.
        if ($error) {
            throw ValidationException::withMessages(['code' => $error]);
        }
    }

    private function secret(string $email, string $code): string
    {
        return hash_hmac('sha256', strtolower($email).'|'.$code, config('app.key'));
    }
}
