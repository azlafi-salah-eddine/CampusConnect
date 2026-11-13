<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_utilisateur' => $this->id_utilisateur,
            'role' => $this->role,
            'nom' => $this->nom,
            'prenom' => $this->prenom,
            'nom_complet' => $this->nom_complet,
            'email' => $this->email,
            'telephone' => $this->telephone,
            'photo_profil' => $this->photo_url,
            'statut' => $this->statut,
            'date_creation' => $this->date_creation?->toIso8601String(),
            'profil' => match ($this->role) {
                'etudiant' => $this->whenLoaded('etudiant', fn () => new EtudiantResource($this->etudiant)),
                'organisateur' => $this->whenLoaded('organisateur', fn () => new OrganisateurResource($this->organisateur)),
                'administrateur' => $this->whenLoaded('administrateur', fn () => new AdministrateurResource($this->administrateur)),
                default => null,
            },
        ];
    }
}
