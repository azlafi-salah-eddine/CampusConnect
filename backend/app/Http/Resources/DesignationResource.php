<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DesignationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_designation' => $this->id_designation,
            'date_designation' => $this->date_designation?->toIso8601String(),
            'date_fin' => $this->date_fin?->toIso8601String(),
            'statut' => $this->statut,
            'etudiant' => $this->etudiant
                ? new EtudiantSummaryResource($this->etudiant)
                : null,
            'club' => $this->club
                ? [
                    'id_club' => $this->club->id_club,
                    'nom' => $this->club->nom,
                    'statut' => $this->club->statut,
                ]
                : null,
            'administrateur' => $this->administrateur?->utilisateur
                ? [
                    'id_utilisateur' => $this->administrateur->id_utilisateur,
                    'nom_complet' => $this->administrateur->utilisateur->nom_complet,
                ]
                : null,
        ];
    }
}
