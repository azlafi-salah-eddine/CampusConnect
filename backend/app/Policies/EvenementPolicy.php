<?php

namespace App\Policies;

use App\Models\DesignationResponsable;
use App\Models\Evenement;
use App\Models\User;

class EvenementPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActif();
    }

    public function create(User $user): bool
    {
        return $user->isActif() && ($user->isOrganisateur() || ($user->isEtudiant()
            && DesignationResponsable::where('id_etudiant', $user->getKey())->where('statut', 'active')->exists()));
    }

    public function view(User $user, Evenement $event): bool
    {
        return $user->isActif() && (in_array($event->statut, ['publie', 'termine'], true)
            || $this->update($user, $event)
            || $event->inscriptions()->where('id_etudiant', $user->getKey())->exists());
    }

    public function update(User $user, Evenement $event): bool
    {
        return $user->isActif() && ($user->isAdministrateur() || $this->attendance($user, $event));
    }

    public function attendance(User $user, Evenement $event): bool
    {
        if (! $user->isActif()) {
            return false;
        }
        if ($event->id_club === null) {
            return $user->isOrganisateur() && (int) $event->id_createur === (int) $user->getKey();
        }

        return $user->isEtudiant() && (int) $event->club?->responsableActif?->id_etudiant === (int) $user->getKey();
    }

    public function participants(User $user, Evenement $event): bool
    {
        return $this->update($user, $event);
    }

    public function delete(User $user, Evenement $event): bool
    {
        return $this->update($user, $event);
    }
}
