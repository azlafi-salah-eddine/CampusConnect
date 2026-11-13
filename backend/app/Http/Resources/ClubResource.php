<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ClubResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $responsable = null;

        if ($this->responsableActif?->etudiant) {
            $utilisateur = $this->responsableActif->etudiant->utilisateur;

            $responsable = [
                'id_utilisateur' => $this->responsableActif->etudiant->id_utilisateur,
                'nom_complet' => $utilisateur?->nom_complet,
                'email' => $utilisateur?->email,
                'CNE' => $this->responsableActif->etudiant->CNE,
                'photo_profil' => $utilisateur?->photo_url,
                'date_designation' => $this->responsableActif->date_designation?->toIso8601String(),
            ];
        }

        return [
            'id_club' => $this->id_club,
            'nom' => $this->nom,
            'description' => $this->description,
            'logo_url' => $this->logo_url,
            'date_creation' => $this->date_creation?->toIso8601String(),
            'statut' => $this->statut,
            'membres_count' => (int) ($this->membres_count ?? 0),
            'demandes_en_attente_count' => (int) ($this->demandes_en_attente_count ?? 0),
            'responsable' => $responsable,
            'adhesion_statut' => $this->adhesion_statut ?? null,
            'mon_adhesion' => $this->mon_adhesion ?? null,
            'peut_rejoindre' => (bool) ($this->peut_rejoindre ?? false),
        ];
    }
}
