<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReservationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_reservation' => $this->id_reservation, 'id_materiel' => $this->id_materiel,
            'date_reservation' => $this->date_reservation?->toIso8601String(), 'date_debut' => $this->date_debut?->toIso8601String(), 'date_fin' => $this->date_fin?->toIso8601String(),
            'quantite' => $this->quantite, 'statut' => $this->statut,
            'materiel' => $this->whenLoaded('materiel', fn () => ['id_materiel' => $this->materiel->id_materiel, 'nom' => $this->materiel->nom]),
            'utilisateur' => $this->whenLoaded('utilisateur', fn () => ['id_utilisateur' => $this->utilisateur->id_utilisateur, 'nom_complet' => $this->utilisateur->nom_complet]),
            'permissions' => ['annuler' => $request->user()->can('cancel', $this->resource) && $this->date_debut->isFuture() && $this->statut !== 'annulee'],
        ];
    }
}
