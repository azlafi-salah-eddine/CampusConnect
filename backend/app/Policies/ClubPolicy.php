<?php

namespace App\Policies;

use App\Models\Club;
use App\Models\User;

class ClubPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActif();
    }

    public function view(User $user, Club $club): bool
    {
        return $user->isActif();
    }

    public function create(User $user): bool
    {
        return $user->isAdministrateur();
    }

    public function update(User $user, Club $club): bool
    {
        return $user->isAdministrateur();
    }

    public function archive(User $user, Club $club): bool
    {
        return $user->isAdministrateur();
    }

    /**
     * Le responsable actif gère les demandes de son club.
     * L'administrateur ne peut traiter que la phase initiale,
     * tant qu'aucun responsable n'est encore désigné.
     */
    public function viewRequests(User $user, Club $club): bool
    {
        if ($user->isAdministrateur()) {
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
