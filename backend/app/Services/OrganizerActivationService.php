<?php

namespace App\Services;

use App\Mail\OrganizerActivationMail;
use App\Models\Organisateur;
use App\Models\OrganizerActivation;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Création et activation des comptes organisateurs par l'administration.
 *
 * L'activation organisateur est distincte du statut du compte :
 * un compte peut être « actif » tout en attendant son activation par e-mail.
 */
class OrganizerActivationService
{
    public const EXPIRES_HOURS = 72;

    public const RESEND_SECONDS = 60;

    public function create(array $data): array
    {
        [$user, $token] = DB::transaction(function () use ($data) {
            $user = User::create([
                'role' => 'organisateur',
                'nom' => $data['nom'],
                'prenom' => $data['prenom'],
                'email' => strtolower($data['email']),
                'mot_de_passe' => Hash::make(Str::random(40)),
                'telephone' => $data['telephone'] ?? null,
                'date_creation' => now(),
                'statut' => 'actif',
            ]);

            Organisateur::create([
                'id_utilisateur' => $user->id_utilisateur,
                'fonction' => $data['fonction'] ?? null,
                'organisme' => $data['organisme'] ?? null,
            ]);

            return [$user, $this->issueToken($user)];
        });

        return [$user->fresh(['organisateur', 'organizerActivation']), $this->deliver($user, $token)];
    }

    public function resend(User $user): array
    {
        if (! $user->isOrganisateur()) {
            throw ValidationException::withMessages([
                'user' => 'Seul un compte organisateur peut recevoir une activation.',
            ]);
        }

        $activation = $user->organizerActivation;

        if ($activation?->activated_at) {
            throw ValidationException::withMessages([
                'user' => 'Ce compte organisateur est déjà activé.',
            ]);
        }

        if ($activation && $activation->sent_at
            && $activation->sent_at->copy()->addSeconds(self::RESEND_SECONDS)->isFuture()) {
            abort(429, 'Veuillez patienter 60 secondes avant de renvoyer l’activation.');
        }

        $token = DB::transaction(fn () => $this->issueToken($user));

        return $this->deliver($user->fresh(['organisateur', 'organizerActivation']), $token);
    }

    public function check(string $email, string $token): User
    {
        $user = $this->validatedUser($email, $token);

        return $user->load(['organisateur', 'organizerActivation']);
    }

    public function activate(string $email, string $token, string $password): User
    {
        return DB::transaction(function () use ($email, $token, $password) {
            $user = $this->validatedUser($email, $token);
            $activation = OrganizerActivation::query()
                ->whereKey($user->id_utilisateur)
                ->lockForUpdate()
                ->firstOrFail();

            $user->mot_de_passe = Hash::make($password);
            $user->save();
            $activation->update(['activated_at' => now()]);

            return $user->fresh(['organisateur', 'organizerActivation']);
        });
    }

    private function validatedUser(string $email, string $token): User
    {
        $email = strtolower(trim($email));
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! $user->isOrganisateur()) {
            throw ValidationException::withMessages([
                'token' => 'Ce lien d’activation est invalide ou expiré.',
            ]);
        }

        $activation = OrganizerActivation::query()->whereKey($user->id_utilisateur)->first();

        if (! $activation || $activation->activated_at || $activation->isExpired()
            || ! hash_equals($activation->token_hash, hash('sha256', $token))) {
            throw ValidationException::withMessages([
                'token' => 'Ce lien d’activation est invalide ou expiré.',
            ]);
        }

        return $user;
    }

    private function issueToken(User $user): string
    {
        $token = bin2hex(random_bytes(32));

        OrganizerActivation::updateOrCreate(
            ['id_utilisateur' => $user->id_utilisateur],
            [
                'token_hash' => hash('sha256', $token),
                'expires_at' => now()->addHours(self::EXPIRES_HOURS),
                'sent_at' => now(),
                'activated_at' => null,
            ]
        );

        return $token;
    }

    /**
     * Envoie le lien d'activation via le transport SMTP dédié aux OTP.
     * Retourne false si le transport échoue, sans exposer d'identifiants.
     */
    private function deliver(User $user, string $token): array
    {
        $url = rtrim((string) config('edulink.frontend_url'), '/')
            .'/activation-organisateur?'.http_build_query([
                'email' => $user->email,
                'token' => $token,
            ]);

        try {
            $mailer = config('edulink.otp_mailer');
            $transport = config("mail.mailers.{$mailer}.transport");
            if ($transport !== 'smtp' && ! (app()->runningUnitTests() && $transport === 'array')) {
                throw new \RuntimeException('Un transport SMTP est requis.');
            }

            Mail::mailer($mailer)->to($user->email)->send(
                new OrganizerActivationMail($url, $user->nom_complet, self::EXPIRES_HOURS)
            );
        } catch (Throwable) {
            // Autorise une relance immédiate après un échec de transport.
            OrganizerActivation::query()
                ->whereKey($user->id_utilisateur)
                ->update(['sent_at' => now()->subSeconds(self::RESEND_SECONDS + 1)]);

            return ['mail_sent' => false, 'resend_after' => self::RESEND_SECONDS];
        }

        return ['mail_sent' => true, 'resend_after' => self::RESEND_SECONDS];
    }
}
