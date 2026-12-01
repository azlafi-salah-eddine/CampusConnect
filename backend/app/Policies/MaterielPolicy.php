<?php

namespace App\Policies;

use App\Models\Materiel;
use App\Models\User;

class MaterielPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActif();
    }

    public function view(User $user, Materiel $materiel): bool
    {
        return $user->isActif();
    }

    public function create(User $user): bool
    {
        return $user->isAdministrateur();
    }

    public function update(User $user, Materiel $materiel): bool
    {
        return $user->isAdministrateur();
    }
}
