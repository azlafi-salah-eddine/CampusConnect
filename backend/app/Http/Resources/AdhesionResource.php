<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdhesionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_adhesion' => $this->id_adhesion,
            'date_demande' => $this->date_demande?->toIso8601String(),
            'date_decision' => $this->date_decision?->toIso8601String(),
            'date_depart' => $this->date_depart?->toIso8601String(),
            'statut' => $this->statut,
            'est_active' => in_array($this->statut, ['en_attente', 'acceptee'], true),
            'etudiant' => $this->etudiant
                ? new EtudiantSummaryResource($this->etudiant)
                : null,
            'club' => $this->club
                ? [
                    'id_club' => $this->club->id_club,
                    'nom' => $this->club->nom,
                    'description' => $this->club->description,
                    'logo_url' => $this->club->logo_url,
                    'statut' => $this->club->statut,
                ]
                : null,
        ];
    }
}
