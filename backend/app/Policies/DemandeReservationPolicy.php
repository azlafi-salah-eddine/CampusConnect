<?php

namespace App\Policies;

use App\Models\DemandeReservation;
use App\Models\User;

class DemandeReservationPolicy
{
    public function view(User $user, DemandeReservation $demande): bool
    {
        return $user->isActif() && ($user->isAdministrateur()
            || (int) $demande->id_utilisateur === (int) $user->getKey());
    }

    public function cancel(User $user, DemandeReservation $demande): bool
    {
        return $user->isActif()
            && (int) $demande->id_utilisateur === (int) $user->getKey()
            && $demande->statut === 'en_attente'
            && $demande->date_debut->isFuture();
    }

    public function decide(User $user): bool
    {
        return $user->isActif() && $user->isAdministrateur();
    }
}
