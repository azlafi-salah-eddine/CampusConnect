<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Informations d'un étudiant visibles par les autres membres d'un club.
 * Les coordonnées personnelles ne sont exposées qu'à l'administrateur
 * et à l'étudiant concerné lui-même.
 */
class EtudiantSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $utilisateur = $this->utilisateur;
        $viewer = $request->user();

        $canSeeContact = $viewer !== null
            && ($viewer->isAdministrateur()
                || (int) $viewer->id_utilisateur === (int) $this->id_utilisateur);

        return [
            'id_utilisateur' => $this->id_utilisateur,
            'CNE' => $this->CNE,
            'filiere' => $this->filiere,
            'niveau' => $this->niveau,
            'departement' => $this->departement,
            'nom' => $utilisateur?->nom,
            'prenom' => $utilisateur?->prenom,
            'nom_complet' => $utilisateur?->nom_complet,
            'email' => $canSeeContact ? $utilisateur?->email : null,
            'telephone' => $canSeeContact ? $utilisateur?->telephone : null,
            'photo_profil' => $utilisateur?->photo_url,
            'est_responsable' => (bool) ($this->est_responsable ?? false),
        ];
    }
}
