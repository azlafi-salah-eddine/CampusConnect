<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_evenement' => $this->id_evenement, 'titre' => $this->titre, 'description' => $this->description,
            'date_debut' => $this->date_debut?->format('Y-m-d'), 'date_fin' => $this->date_fin?->format('Y-m-d'),
            'heure_debut' => substr($this->heure_debut, 0, 5), 'heure_fin' => substr($this->heure_fin, 0, 5),
            'lieu' => $this->lieu, 'capacite_maximale' => $this->when($request->user()->can('update', $this->resource), $this->capacite_maximale), 'statut' => $this->statut,
            'date_limite_inscription' => $this->date_limite_inscription?->toIso8601String(),
            'date_creation' => $this->date_creation?->toIso8601String(),
            'id_club' => $this->id_club,
            'club' => $this->club ? ['id_club' => $this->club->id_club, 'nom' => $this->club->nom, 'logo_url' => $this->club->logo_url] : null,
            'createur' => $this->resource->creatorSummary(),
            'images' => $this->resource->imageResources(),
            'inscriptions_count' => $this->when($request->user()->can('participants', $this->resource), (int) ($this->inscriptions_count ?? 0)),
            'inscriptions_statut' => $this->resource->registrationStatus(),
            'mon_inscription' => $this->whenLoaded('inscriptions', fn () => $this->inscriptions->first() ? new RegistrationResource($this->inscriptions->first()) : null),
            'permissions' => [
                'gerer' => $request->user()->can('update', $this->resource),
                'participants' => $request->user()->can('participants', $this->resource),
                'presences' => $request->user()->can('attendance', $this->resource)
                    && in_array($this->statut, ['publie', 'termine'], true) && $this->startsAt()->lte(now()),
                'inscrire' => $request->user()->isEtudiant() && $this->resource->registrationStatus() === 'ouvertes',
                'desinscrire' => $request->user()->isEtudiant() && $this->startsAt()->gt(now()),
            ],
        ];
    }
}
