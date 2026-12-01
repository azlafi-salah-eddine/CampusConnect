<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DemandeReservationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_demande_reservation' => $this->id_demande_reservation,
            'id_reservation' => $this->id_reservation,
            'id_materiel' => $this->id_materiel,
            'date_demande' => $this->date_demande?->toIso8601String(),
            'date_debut' => $this->date_debut?->toIso8601String(),
            'date_fin' => $this->date_fin?->toIso8601String(),
            'date_decision' => $this->date_decision?->toIso8601String(),
            'quantite' => $this->quantite,
            'statut' => $this->statut,
            'materiel' => $this->whenLoaded('materiel', fn () => [
                'id_materiel' => $this->materiel->id_materiel,
                'nom' => $this->materiel->nom,
            ]),
            'utilisateur' => $this->whenLoaded('utilisateur', fn () => [
                'id_utilisateur' => $this->utilisateur->id_utilisateur,
                'nom_complet' => $this->utilisateur->nom_complet,
            ]),
            'administrateur_decision' => $this->whenLoaded('administrateurDecision', fn () => [
                'id_utilisateur' => $this->administrateurDecision->utilisateur->id_utilisateur,
                'nom_complet' => $this->administrateurDecision->utilisateur->nom_complet,
            ]),
            'permissions' => [
                'annuler' => $request->user()->can('cancel', $this->resource),
                'decider' => $this->statut === 'en_attente'
                    && $request->user()->can('decide', $this->resource),
            ],
        ];
    }
}
