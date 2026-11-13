<?php

namespace App\Policies;

use App\Models\DesignationResponsable;
use App\Models\User;

class DesignationResponsablePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isAdministrateur();
    }

    public function create(User $user): bool
    {
        return $user->isAdministrateur();
    }

    public function terminate(User $user, DesignationResponsable $designation): bool
    {
        return $user->isAdministrateur();
    }
}
