<?php

namespace App\Policies;

use App\Models\Message;
use App\Models\User;

class MessagePolicy
{
    public function conversation(User $user, User $contact): bool
    {
        if (! $user->isActif() || ! $contact->isActif() || $user->needsOrganizerActivation()
            || $contact->needsOrganizerActivation() || (int) $user->getKey() === (int) $contact->getKey()) {
            return false;
        }

        if ($user->isEtudiant()) {
            return $contact->isOrganisateur();
        }

        return $user->isOrganisateur() && ($contact->isEtudiant() || $contact->isOrganisateur());
    }

    public function view(User $user, Message $message): bool
    {
        return ! $user->isAdministrateur() && in_array((int) $user->getKey(), [(int) $message->id_expediteur, (int) $message->id_destinataire], true);
    }
}
