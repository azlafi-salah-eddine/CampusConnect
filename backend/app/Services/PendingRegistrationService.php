<?php

namespace App\Services;

use App\Mail\NewOrganizerRegistrationRequestMail;
use App\Mail\RegistrationVerificationCode;
use App\Models\Etudiant;
use App\Models\Filiere;
use App\Models\OrganizerRegistrationRequest;
use App\Models\PendingRegistration;
use App\Models\StudentEmailVerification;
use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

/**
 * Inscription en deux temps : l'utilisateur reste dans PENDING_REGISTRATION
 * tant que son adresse n'est pas vérifiée par OTP. Aucun compte n'est créé
 * dans UTILISATEUR avant la validation du code.
 */
class PendingRegistrationService
{
    public const EXPIRES_MINUTES = 5;

    public const RESEND_SECONDS = 60;

    public const MAX_RESENDS = 5;

    public const MAX_ATTEMPTS = 5;

    public function startStudent(array $data): array
    {
        $pending = DB::transaction(function () use ($data) {
            $filiere = Filiere::forSelection((int) $data['id_filiere']);
            $email = strtolower(trim((string) $data['email']));

            if (User::query()->where('email', $email)->exists()) {
                throw ValidationException::withMessages([
                    'email' => 'Un compte utilise déjà cette adresse email.',
                ]);
            }

            $record = PendingRegistration::query()->where('email', $email)->lockForUpdate()->first()
                ?? new PendingRegistration(['email' => $email]);

            $record->fill([
                'role' => PendingRegistration::ROLE_ETUDIANT,
                'nom' => $data['nom'],
                'prenom' => $data['prenom'],
                'mot_de_passe' => Hash::make($data['password']),
                'id_filiere' => $filiere->getKey(),
                'fonction' => null,
                'organisme' => null,
                'otp_hash' => null,
                'expires_at' => null,
                'sent_at' => null,
                'attempts' => 0,
                'resend_count' => 0,
                'verified_at' => null,
                'consumed_at' => null,
            ])->save();

            return $record;
        });

        return $this->sendOtp($pending->fresh());
    }

    public function startOrganizer(array $data): array
    {
        $pending = DB::transaction(function () use ($data) {
            $email = strtolower(trim((string) $data['email']));

            if (User::query()->where('email', $email)->exists()) {
                throw ValidationException::withMessages([
                    'email' => 'Un compte utilise déjà cette adresse email.',
                ]);
            }

            $alreadyRequested = OrganizerRegistrationRequest::query()
                ->where('email', $email)
                ->whereIn('statut', [OrganizerRegistrationRequest::STATUS_PENDING, OrganizerRegistrationRequest::STATUS_APPROVED])
                ->exists();

            if ($alreadyRequested) {
                throw ValidationException::withMessages([
                    'email' => 'Une demande d’inscription organisateur est déjà en attente ou validée pour cette adresse email.',
                ]);
            }

            $record = PendingRegistration::query()->where('email', $email)->lockForUpdate()->first()
                ?? new PendingRegistration(['email' => $email]);

            $record->fill([
                'role' => PendingRegistration::ROLE_ORGANISATEUR,
                'nom' => $data['nom'],
                'prenom' => $data['prenom'],
                'mot_de_passe' => Hash::make($data['password']),
                'id_filiere' => null,
                'fonction' => $data['fonction'] ?? null,
                'organisme' => $data['organisme'] ?? null,
                'otp_hash' => null,
                'expires_at' => null,
                'sent_at' => null,
                'attempts' => 0,
                'resend_count' => 0,
                'verified_at' => null,
                'consumed_at' => null,
            ])->save();

            return $record;
        });

        return $this->sendOtp($pending->fresh());
    }

    public function sendOtp(PendingRegistration $pending, bool $isResend = false): array
    {
        return DB::transaction(function () use ($pending, $isResend) {
            $record = PendingRegistration::query()->lockForUpdate()->find($pending->getKey());

            if (! $record || $record->consumed_at || $record->verified_at) {
                return ['mail_sent' => true, 'resend_after' => self::RESEND_SECONDS];
            }

            if ($record->sent_at && $record->sent_at->copy()->addSeconds(self::RESEND_SECONDS)->isFuture()) {
                abort(429, 'Veuillez patienter 60 secondes avant de demander un nouveau code.');
            }

            if ($isResend && $record->resend_count >= self::MAX_RESENDS) {
                abort(429, 'Nombre maximal de renvois atteint. Relancez votre inscription.');
            }

            do {
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            } while ($record->otp_hash && Hash::check($this->secret($record->email, $code), $record->otp_hash));

            $record->fill([
                'otp_hash' => Hash::make($this->secret($record->email, $code)),
                'expires_at' => now()->addMinutes(self::EXPIRES_MINUTES),
                'sent_at' => now(),
                'attempts' => 0,
                'resend_count' => $isResend ? $record->resend_count + 1 : $record->resend_count,
            ])->save();

            try {
                $this->sendMailable($record->email, new RegistrationVerificationCode(
                    $code,
                    $record->nom_complet,
                    $record->role,
                ));
            } catch (Throwable) {
                // Ne pas journaliser l'exception : elle peut contenir le code ou des identifiants SMTP.
                $record->update(['otp_hash' => null, 'expires_at' => null]);

                return ['mail_sent' => false, 'resend_after' => self::RESEND_SECONDS];
            }

            return ['mail_sent' => true, 'resend_after' => self::RESEND_SECONDS];
        });
    }

    /**
     * @return array{mail_sent: bool, resend_after: int, handled: bool}
     */
    public function resend(string $email): array
    {
        $pending = PendingRegistration::query()->where('email', strtolower(trim($email)))->first();

        if (! $pending || $pending->consumed_at || $pending->verified_at) {
            return ['handled' => false, 'mail_sent' => true, 'resend_after' => self::RESEND_SECONDS];
        }

        return ['handled' => true, ...$this->sendOtp($pending, true)];
    }

    /**
     * Vérifie le code puis crée le compte étudiant ou la demande organisateur.
     *
     * @return array{role: string, user?: User, pending_approval?: bool, request?: OrganizerRegistrationRequest}
     */
    public function verify(string $email, string $code): array
    {
        $email = strtolower(trim($email));
        $error = null;

        $result = DB::transaction(function () use ($email, $code, &$error) {
            $record = PendingRegistration::query()->where('email', $email)->lockForUpdate()->first();

            if (! $record || $record->consumed_at || $record->verified_at || ! $record->otp_hash
                || ! $record->expires_at || $record->expires_at->lessThanOrEqualTo(now())
                || $record->attempts >= self::MAX_ATTEMPTS) {
                $error = 'Code invalide, expiré ou déjà utilisé. Demandez un nouveau code.';

                return null;
            }

            $record->attempts++;

            if (! Hash::check($this->secret($email, $code), $record->otp_hash)) {
                if ($record->attempts >= self::MAX_ATTEMPTS) {
                    $record->otp_hash = null;
                    $record->expires_at = null;
                }
                $record->save();
                $error = 'Code incorrect. Après 5 essais, un nouveau code est nécessaire.';

                return null;
            }

            if ($record->isStudent()) {
                if (User::query()->where('email', $email)->exists()) {
                    $error = 'Un compte utilise déjà cette adresse email.';

                    return null;
                }

                $user = User::create([
                    'role' => 'etudiant',
                    'nom' => $record->nom,
                    'prenom' => $record->prenom,
                    'email' => $email,
                    'mot_de_passe' => $record->mot_de_passe,
                    'date_creation' => now(),
                    'statut' => 'actif',
                ]);

                Etudiant::create([
                    'id_utilisateur' => $user->id_utilisateur,
                    'id_filiere' => $record->id_filiere,
                ]);

                StudentEmailVerification::updateOrCreate(
                    ['id_utilisateur' => $user->id_utilisateur],
                    [
                        'email' => strtolower($user->email),
                        'otp_hash' => null,
                        'expires_at' => null,
                        'sent_at' => now(),
                        'verified_at' => now(),
                        'attempts' => 0,
                    ]
                );

                $record->fill(['verified_at' => now(), 'otp_hash' => null, 'expires_at' => null, 'consumed_at' => now()])->save();

                return ['role' => PendingRegistration::ROLE_ETUDIANT, 'user' => $user];
            }

            $alreadyRequested = OrganizerRegistrationRequest::query()
                ->where('email', $email)
                ->whereIn('statut', [OrganizerRegistrationRequest::STATUS_PENDING, OrganizerRegistrationRequest::STATUS_APPROVED])
                ->exists();

            if ($alreadyRequested) {
                $error = 'Une demande d’inscription est déjà en cours pour cette adresse email.';

                return null;
            }

            $request = OrganizerRegistrationRequest::create([
                'nom' => $record->nom,
                'prenom' => $record->prenom,
                'email' => $email,
                'mot_de_passe' => $record->mot_de_passe,
                'fonction' => $record->fonction,
                'organisme' => $record->organisme,
                'statut' => OrganizerRegistrationRequest::STATUS_PENDING,
                'email_verified_at' => now(),
            ]);

            $record->fill(['verified_at' => now(), 'otp_hash' => null, 'expires_at' => null, 'consumed_at' => now()])->save();

            return [
                'role' => PendingRegistration::ROLE_ORGANISATEUR,
                'pending_approval' => true,
                'request' => $request,
            ];
        });

        // L'exception est levée hors transaction pour conserver les tentatives échouées.
        if ($error) {
            throw ValidationException::withMessages(['code' => $error]);
        }

        if ($result['role'] === PendingRegistration::ROLE_ORGANISATEUR) {
            $this->notifyAdministrators($result['request']);
        }

        return $result;
    }

    private function notifyAdministrators(OrganizerRegistrationRequest $request): void
    {
        $admins = User::query()
            ->where('role', 'administrateur')
            ->where('statut', 'actif')
            ->get();

        if ($admins->isEmpty()) {
            return;
        }

        $reviewUrl = rtrim((string) config('edulink.frontend_url'), '/').'/admin/organisateurs';

        foreach ($admins as $admin) {
            DB::table('NOTIFICATION')->insert([
                'titre' => 'Nouvelle demande d’inscription organisateur',
                'contenu' => $request->nom_complet.' ('.$request->email.') souhaite devenir organisateur sur EduLink.',
                'type_notification' => 'demande_organisateur',
                'date_creation' => now(),
                'date_envoi' => now(),
                'statut_lecture' => 0,
                'canal_envoi' => 'in_app',
                'id_destinataire' => $admin->id_utilisateur,
            ]);
        }

        foreach ($admins as $admin) {
            try {
                $this->sendMailable($admin->email, new NewOrganizerRegistrationRequestMail(
                    $request->nom_complet,
                    $request->email,
                    $request->fonction,
                    $request->organisme,
                    $reviewUrl,
                ));
            } catch (Throwable) {
                // La notification in-app et la liste des demandes restent disponibles pour l'administrateur.
            }
        }
    }

    private function sendMailable(string $to, Mailable $mailable): void
    {
        $mailer = config('edulink.otp_mailer');
        $transport = config("mail.mailers.{$mailer}.transport");

        if ($transport !== 'smtp' && ! (app()->runningUnitTests() && $transport === 'array')) {
            throw new RuntimeException('Un transport SMTP est requis.');
        }

        Mail::mailer($mailer)->to($to)->send($mailable);
    }

    private function secret(string $email, string $code): string
    {
        return hash_hmac('sha256', strtolower($email).'|'.$code, config('app.key'));
    }
}
