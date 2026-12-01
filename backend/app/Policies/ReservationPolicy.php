<?php

namespace App\Policies;

use App\Models\Reservation;
use App\Models\User;

class ReservationPolicy
{
    public function view(User $user, Reservation $reservation): bool
    {
        return $user->isAdministrateur() || (int) $reservation->id_utilisateur === (int) $user->getKey();
    }

    public function cancel(User $user, Reservation $reservation): bool
    {
        return $this->view($user, $reservation);
    }
}
