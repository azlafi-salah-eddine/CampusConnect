<?php

namespace App\Services;

use App\Mail\OrganizerRegistrationApprovedMail;
use App\Mail\OrganizerRegistrationRejectedMail;
use App\Models\Organisateur;
use App\Models\OrganizerRegistrationRequest;
use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

/**
 * Traitement administrateur des demandes d'inscription organisateur.
 * Le compte utilisateur n'est créé qu'après acceptation explicite.
 */
class OrganizerRegistrationService
{
    public function approve(OrganizerRegistrationRequest $request, User $admin): array
    {
        [$approved, $user] = DB::transaction(function () use ($request, $admin) {
            $locked = OrganizerRegistrationRequest::query()->lockForUpdate()->findOrFail($request->getKey());

            if (! $locked->isPending()) {
                throw ValidationException::withMessages([
                    'request' => 'Cette demande a déjà été traitée.',
                ]);
            }

            if (User::query()->where('email', $locked->email)->exists()) {
                throw ValidationException::withMessages([
                    'email' => 'Un compte utilise déjà cette adresse email.',
                ]);
            }

            $user = User::create([
                'role' => 'organisateur',
                'nom' => $locked->nom,
                'prenom' => $locked->prenom,
                'email' => $locked->email,
                'mot_de_passe' => $locked->mot_de_passe,
                'date_creation' => now(),
                'statut' => 'actif',
            ]);

            Organisateur::create([
                'id_utilisateur' => $user->id_utilisateur,
                'fonction' => $locked->fonction,
                'organisme' => $locked->organisme,
            ]);

            $locked->update([
                'statut' => OrganizerRegistrationRequest::STATUS_APPROVED,
                'decided_by' => $admin->id_utilisateur,
                'decided_at' => now(),
                'rejection_reason' => null,
            ]);

            return [$locked, $user];
        });

        $loginUrl = rtrim((string) config('edulink.frontend_url'), '/').'/login';
        $mailSent = $this->deliver(
            $approved->email,
            new OrganizerRegistrationApprovedMail($loginUrl, $approved->nom_complet),
        );

        return [
            'request' => $approved->fresh(),
            'user' => $user->fresh(['organisateur', 'etudiant', 'administrateur', 'emailVerification', 'organizerActivation']),
            'mail_sent' => $mailSent,
        ];
    }

    public function reject(OrganizerRegistrationRequest $request, User $admin, ?string $reason = null): array
    {
        $reason = $reason !== null ? trim($reason) : null;
        $reason = $reason === '' ? null : $reason;

        $rejected = DB::transaction(function () use ($request, $admin, $reason) {
            $locked = OrganizerRegistrationRequest::query()->lockForUpdate()->findOrFail($request->getKey());

            if (! $locked->isPending()) {
                throw ValidationException::withMessages([
                    'request' => 'Cette demande a déjà été traitée.',
                ]);
            }

            $locked->update([
                'statut' => OrganizerRegistrationRequest::STATUS_REJECTED,
                'decided_by' => $admin->id_utilisateur,
                'decided_at' => now(),
                'rejection_reason' => $reason,
            ]);

            return $locked;
        });

        $mailSent = $this->deliver(
            $rejected->email,
            new OrganizerRegistrationRejectedMail($rejected->nom_complet, $reason),
        );

        return [
            'request' => $rejected->fresh(),
            'mail_sent' => $mailSent,
        ];
    }

    private function deliver(string $to, Mailable $mailable): bool
    {
        try {
            $mailer = config('edulink.otp_mailer');
            $transport = config("mail.mailers.{$mailer}.transport");

            if ($transport !== 'smtp' && ! (app()->runningUnitTests() && $transport === 'array')) {
                throw new RuntimeException('Un transport SMTP est requis.');
            }

            Mail::mailer($mailer)->to($to)->send($mailable);

            return true;
        } catch (Throwable) {
            // Aucun identifiant SMTP n'est exposé ; la décision reste enregistrée.
            return false;
        }
    }
}
