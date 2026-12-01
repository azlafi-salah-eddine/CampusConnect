<?php

namespace App\Http\Resources;

use App\Models\OrganizerActivation;
use App\Models\StudentEmailVerification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Vue administrateur maîtrisée : aucune donnée secrète (mot de passe, OTP,
 * jeton d'activation) n'est exposée.
 */
class AdminUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $verification = $this->emailVerification;
        $activation = $this->organizerActivation;

        return [
            'id_utilisateur' => $this->id_utilisateur,
            'nom' => $this->nom,
            'prenom' => $this->prenom,
            'nom_complet' => $this->nom_complet,
            'email' => $this->email,
            'telephone' => $this->telephone,
            'photo_profil' => $this->photo_url,
            'role' => $this->role,
            'role_label' => $this->roleLabel(),
            'statut' => $this->statut,
            'statut_label' => $this->statut === 'actif' ? 'Actif' : 'Désactivé',
            'date_creation' => $this->date_creation?->toIso8601String(),
            'email_verification' => $this->verificationPayload($verification),
            'organizer_activation' => $this->role === 'organisateur'
                ? $this->activationPayload($activation)
                : null,
            'profil' => match ($this->role) {
                'etudiant' => $this->whenLoaded('etudiant', fn () => new EtudiantResource($this->etudiant)),
                'organisateur' => $this->whenLoaded('organisateur', fn () => new OrganisateurResource($this->organisateur)),
                'administrateur' => $this->whenLoaded('administrateur', fn () => new AdministrateurResource($this->administrateur)),
                default => null,
            },
        ];
    }

    private function roleLabel(): string
    {
        return match ($this->role) {
            'etudiant' => 'Étudiant',
            'organisateur' => 'Organisateur',
            'administrateur' => 'Administrateur',
            default => $this->role,
        };
    }

    private function verificationPayload(?StudentEmailVerification $verification): array
    {
        if ($this->role !== 'etudiant') {
            return ['status' => 'non_requise', 'label' => 'Non requise', 'verified_at' => null];
        }

        if (! $verification) {
            return [
                'status' => 'non_requise',
                'label' => 'Compte antérieur — non requise',
                'verified_at' => null,
            ];
        }

        if ($verification->verified_at && strtolower($verification->email) === strtolower($this->email)) {
            return [
                'status' => 'verifiee',
                'label' => 'Adresse vérifiée',
                'verified_at' => $verification->verified_at->toIso8601String(),
            ];
        }

        return ['status' => 'en_attente', 'label' => 'En attente de vérification', 'verified_at' => null];
    }

    private function activationPayload(?OrganizerActivation $activation): array
    {
        if (! $activation) {
            return ['status' => 'non_requise', 'label' => 'Compte historique — sans activation', 'sent_at' => null, 'activated_at' => null];
        }

        if ($activation->activated_at) {
            return [
                'status' => 'active',
                'label' => 'Compte activé',
                'sent_at' => $activation->sent_at?->toIso8601String(),
                'activated_at' => $activation->activated_at->toIso8601String(),
            ];
        }

        return [
            'status' => $activation->isExpired() ? 'expiree' : 'en_attente',
            'label' => $activation->isExpired() ? 'Lien expiré' : 'Activation en attente',
            'sent_at' => $activation->sent_at?->toIso8601String(),
            'activated_at' => null,
        ];
    }
}
