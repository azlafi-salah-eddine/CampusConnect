<?php

namespace App\Services;

use App\Mail\PasswordResetCode;
use App\Models\PasswordResetOtp;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Récupération de mot de passe étudiant par OTP.
 *
 * Ce mécanisme est totalement séparé de la vérification d'inscription :
 * table dédiée, sel dédié, jetons dédiés et durée de vie dédiée.
 */
class PasswordResetService
{
    public const OTP_TTL_MINUTES = 5;

    public const TOKEN_TTL_MINUTES = 15;

    public const MAX_ATTEMPTS = 5;

    public const RESEND_SECONDS = 60;

    /**
     * Demande d'envoi d'un code. La réponse du contrôleur reste générique afin
     * de ne jamais révéler l'existence d'un compte.
     */
    public function request(string $email): array
    {
        $email = strtolower(trim($email));
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! $user->isEtudiant() || ! $user->isActif()) {
            return ['mail_sent' => true, 'resend_after' => self::RESEND_SECONDS, 'sent' => false];
        }

        return DB::transaction(function () use ($user, $email) {
            $record = PasswordResetOtp::query()->whereKey($user->id_utilisateur)->lockForUpdate()->first();

            if ($record && $record->otp_hash && $record->sent_at
                && $record->sent_at->copy()->addSeconds(self::RESEND_SECONDS)->isFuture()) {
                $remaining = max(1, (int) ceil(now()->diffInSeconds(
                    $record->sent_at->copy()->addSeconds(self::RESEND_SECONDS),
                    false
                )));

                return ['mail_sent' => true, 'resend_after' => $remaining, 'sent' => false];
            }

            do {
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            } while ($record && $record->otp_hash
                && Hash::check($this->secret($email, $code), $record->otp_hash));

            $record ??= new PasswordResetOtp(['id_utilisateur' => $user->id_utilisateur]);
            $record->fill([
                'email' => $email,
                'otp_hash' => Hash::make($this->secret($email, $code)),
                'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
                'sent_at' => now(),
                'attempts' => 0,
                'verified_at' => null,
                'reset_token_hash' => null,
                'reset_token_expires_at' => null,
                'used_at' => null,
            ])->save();

            try {
                $mailer = config('edulink.otp_mailer');
                $transport = config("mail.mailers.{$mailer}.transport");
                if ($transport !== 'smtp' && ! (app()->runningUnitTests() && $transport === 'array')) {
                    throw new \RuntimeException('Un transport SMTP est requis.');
                }
                Mail::mailer($mailer)->to($email)->send(new PasswordResetCode($code, $user->nom_complet));
            } catch (Throwable) {
                // Aucun journal du code ni des identifiants SMTP.
                $record->update([
                    'otp_hash' => null,
                    'expires_at' => null,
                    'sent_at' => null,
                ]);

                return ['mail_sent' => false, 'resend_after' => self::RESEND_SECONDS, 'sent' => false];
            }

            return ['mail_sent' => true, 'resend_after' => self::RESEND_SECONDS, 'sent' => true];
        });
    }

    /**
     * Vérifie le code et retourne un jeton de réinitialisation à usage unique.
     */
    public function verify(string $email, string $code): string
    {
        $email = strtolower(trim($email));

        $result = DB::transaction(function () use ($email, $code) {
            $record = PasswordResetOtp::query()->where('email', $email)->lockForUpdate()->first();
            $user = $record ? User::query()->find($record->id_utilisateur) : null;

            if (! $record || ! $user || ! $user->isEtudiant() || ! $user->isActif()
                || strtolower($user->email) !== $email || $record->used_at || $record->verified_at
                || ! $record->otp_hash || ! $record->expires_at
                || $record->expires_at->lessThanOrEqualTo(now())
                || $record->attempts >= self::MAX_ATTEMPTS) {
                return ['error' => 'Code invalide, expiré ou déjà utilisé. Demandez un nouveau code.'];
            }

            $record->attempts++;

            if (! Hash::check($this->secret($email, $code), $record->otp_hash)) {
                if ($record->attempts >= self::MAX_ATTEMPTS) {
                    $record->otp_hash = null;
                    $record->expires_at = null;
                }
                $record->save();

                return ['error' => 'Code incorrect. Après '.self::MAX_ATTEMPTS.' essais, un nouveau code est nécessaire.'];
            }

            $token = bin2hex(random_bytes(32));
            $record->update([
                'verified_at' => now(),
                'otp_hash' => null,
                'expires_at' => null,
                'reset_token_hash' => hash('sha256', $token),
                'reset_token_expires_at' => now()->addMinutes(self::TOKEN_TTL_MINUTES),
            ]);

            return ['token' => $token, 'expires_in' => self::TOKEN_TTL_MINUTES * 60];
        });

        // L'exception est levée après la transaction pour conserver les tentatives.
        if (isset($result['error'])) {
            throw ValidationException::withMessages(['code' => $result['error']]);
        }

        return $result['token'];
    }

    /**
     * Consomme le jeton et enregistre le nouveau mot de passe.
     */
    public function reset(string $email, string $token, string $password): User
    {
        $email = strtolower(trim($email));

        return DB::transaction(function () use ($email, $token, $password) {
            $record = PasswordResetOtp::query()->where('email', $email)->lockForUpdate()->first();
            $user = $record ? User::query()->lockForUpdate()->find($record->id_utilisateur) : null;

            if (! $record || ! $user || ! $user->isEtudiant() || ! $user->isActif()
                || strtolower($user->email) !== $email || $record->used_at
                || ! $record->reset_token_hash || ! $record->reset_token_expires_at
                || $record->reset_token_expires_at->lessThanOrEqualTo(now())
                || ! hash_equals($record->reset_token_hash, hash('sha256', $token))) {
                throw ValidationException::withMessages([
                    'token' => 'Cette autorisation de réinitialisation est invalide ou expirée. Recommencez la procédure.',
                ]);
            }

            $user->mot_de_passe = Hash::make($password);
            $user->save();

            $record->update([
                'otp_hash' => null,
                'expires_at' => null,
                'attempts' => 0,
                'reset_token_hash' => null,
                'reset_token_expires_at' => null,
                'used_at' => now(),
            ]);

            $this->revokeSessions($user);

            return $user;
        });
    }

    /**
     * Révocation best-effort : le schéma existant peut ne pas posséder de table
     * de sessions ou de jetons personnels. Aucune erreur n'est exposée.
     */
    private function revokeSessions(User $user): void
    {
        foreach ([
            'sessions' => 'user_id',
            'personal_access_tokens' => 'tokenable_id',
        ] as $table => $column) {
            try {
                if (Schema::hasTable($table)) {
                    DB::table($table)->where($column, $user->id_utilisateur)->delete();
                }
            } catch (Throwable) {
                // La révocation est un complément de sécurité, jamais un blocage.
            }
        }
    }

    private function secret(string $email, string $code): string
    {
        return hash_hmac('sha256', 'password-reset|'.strtolower($email).'|'.$code, config('app.key'));
    }
}
