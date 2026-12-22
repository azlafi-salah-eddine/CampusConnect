<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Vue administrateur d'une demande organisateur : aucun secret (mot de passe, OTP).
 */
class OrganizerRegistrationRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'prenom' => $this->prenom,
            'nom_complet' => $this->nom_complet,
            'email' => $this->email,
            'fonction' => $this->fonction,
            'organisme' => $this->organisme,
            'statut' => $this->statut,
            'statut_label' => match ($this->statut) {
                'pending' => 'En attente',
                'approved' => 'Acceptée',
                'rejected' => 'Refusée',
                default => $this->statut,
            },
            'email_verified_at' => $this->email_verified_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'decided_at' => $this->decided_at?->toIso8601String(),
            'rejection_reason' => $this->rejection_reason,
            'decided_by' => $this->whenLoaded('decideur', fn () => $this->decideur?->nom_complet),
        ];
    }
}
