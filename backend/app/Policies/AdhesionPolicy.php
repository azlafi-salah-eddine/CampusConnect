<?php

namespace App\Policies;

use App\Models\Adhesion;
use App\Models\User;

class AdhesionPolicy
{
    public function leave(User $user, Adhesion $adhesion): bool
    {
        return $user->isEtudiant()
            && (int) $adhesion->id_etudiant === (int) $user->id_utilisateur;
    }

    public function decide(User $user, Adhesion $adhesion): bool
    {
        $club = $adhesion->club;

        if (! $club) {
            return false;
        }

        if ($user->isAdministrateur()) {
            if (! $club->isActif()) {
                return false;
            }

            return ! $club->designations()->where('statut', 'active')->exists();
        }

        if (! $user->isEtudiant()) {
            return false;
        }

        return $club->designations()
            ->where('statut', 'active')
            ->where('id_etudiant', $user->id_utilisateur)
            ->exists();
    }
}
