<?php

namespace App\Policies;

use App\Models\Inscription;
use App\Models\User;

class InscriptionPolicy
{
    public function view(User $user, Inscription $inscription): bool
    {
        return (int) $inscription->id_etudiant === (int) $user->getKey() || $user->can('participants', $inscription->evenement);
    }

    public function cancel(User $user, Inscription $inscription): bool
    {
        return $user->isEtudiant() && (int) $inscription->id_etudiant === (int) $user->getKey();
    }
}
