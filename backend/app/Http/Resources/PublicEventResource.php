<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicEventResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $registrationStatus = $this->resource->registrationStatus();

        return [
            'id_evenement' => $this->id_evenement,
            'titre' => $this->titre,
            'description' => $this->description,
            'date_debut' => $this->date_debut?->toDateString(),
            'date_fin' => $this->date_fin?->toDateString(),
            'heure_debut' => $this->heure_debut ? substr($this->heure_debut, 0, 5) : null,
            'heure_fin' => $this->heure_fin ? substr($this->heure_fin, 0, 5) : null,
            'lieu' => $this->lieu,
            'statut' => $this->statut,
            'images' => $this->resource->imageResources(),
            'createur' => $this->resource->creatorSummary(),
            'inscriptions_statut' => $registrationStatus,
            'club' => $this->club ? ['id_club' => $this->club->id_club, 'nom' => $this->club->nom] : null,
        ];
    }
}
