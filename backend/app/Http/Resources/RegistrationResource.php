<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RegistrationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_inscription' => $this->id_inscription, 'id_evenement' => $this->id_evenement,
            'statut_inscription' => $this->statut_inscription, 'statut_presence' => $this->statut_presence,
            'date_inscription' => $this->date_inscription?->toIso8601String(),
            'date_desinscription' => $this->date_desinscription?->toIso8601String(),
            'date_confirmation_presence' => $this->date_confirmation_presence?->toIso8601String(),
            'permissions' => $this->whenLoaded('evenement', fn () => [
                'annuler' => $request->user()->can('cancel', $this->resource)
                    && $this->statut_inscription === 'confirmee' && $this->evenement->startsAt()->gt(now()),
            ]),
            'evenement' => $this->whenLoaded('evenement', fn () => [
                'id_evenement' => $this->evenement->id_evenement, 'titre' => $this->evenement->titre, 'lieu' => $this->evenement->lieu,
                'date_debut' => $this->evenement->date_debut?->format('Y-m-d'), 'heure_debut' => substr($this->evenement->heure_debut, 0, 5),
                'statut' => $this->evenement->statut,
            ]),
            'etudiant' => $this->whenLoaded('etudiant', fn () => ['id_utilisateur' => $this->etudiant->id_utilisateur, 'nom_complet' => $this->etudiant->nom_complet]),
        ];
    }
}
