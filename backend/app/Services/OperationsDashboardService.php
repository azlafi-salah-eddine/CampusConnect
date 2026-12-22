<?php

namespace App\Services;

use App\Http\Resources\EventResource;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\RegistrationResource;
use App\Models\Evenement;
use App\Models\HistoriqueActivite;
use App\Models\Inscription;
use App\Models\Message;
use App\Models\Notification;
use App\Models\User;

class OperationsDashboardService
{
    public function forUser(User $user): array
    {
        abort_unless($user->isActif(), 403, 'Ce compte a été désactivé. Contactez un administrateur.');

        $events = Evenement::query();
        if ($user->isOrganisateur()) {
            $events->where('id_createur', $user->getKey());
        } elseif ($user->isEtudiant()) {
            $events->where('statut', 'publie');
        }
        $registrations = Inscription::query();
        if ($user->isEtudiant()) {
            $registrations->where('id_etudiant', $user->getKey());
        } elseif ($user->isOrganisateur()) {
            $registrations->whereHas('evenement', fn ($q) => $q->where('id_createur', $user->getKey()));
        }
        $notifications = Notification::inMvp()->where('id_destinataire', $user->getKey())->where('canal_envoi', 'in_app');
        $upcoming = (clone $events)->where('statut', 'publie')->whereRaw('TIMESTAMP(date_debut, heure_debut) > ?', [now()])->with(['club.responsableActif', 'createur'])
            ->withCount(['inscriptions' => fn ($q) => $q->where('statut_inscription', 'confirmee')])->orderBy('date_debut')->orderBy('id_evenement')->limit(4)->get();

        return [
            'stats' => [
                'evenements' => (clone $events)->count(),
                'evenements_publies' => (clone $events)->where('statut', 'publie')->count(),
                'evenements_annules' => (clone $events)->where('statut', 'annule')->count(),
                'inscriptions' => (clone $registrations)->where('statut_inscription', 'confirmee')->count(),
                'presences' => (clone $registrations)->where('statut_inscription', 'confirmee')->where('statut_presence', 'present')->count(),
                'presences_en_attente' => (clone $registrations)->where('statut_inscription', 'confirmee')->where('statut_presence', 'en_attente')->whereHas('evenement', fn ($q) => $q->whereIn('statut', ['publie', 'termine'])->whereRaw('TIMESTAMP(date_debut, heure_debut) <= ?', [now()]))->count(),
                'notifications_non_lues' => (clone $notifications)->where('statut_lecture', false)->count(),
                'messages_non_lus' => $user->isAdministrateur() ? 0 : Message::where('id_destinataire', $user->getKey())->where('statut_lecture', false)->count(),
            ],
            'evenements' => EventResource::collection($upcoming)->resolve(),
            'inscriptions' => $user->isEtudiant() ? RegistrationResource::collection((clone $registrations)->with('evenement')->latest('id_inscription')->limit(4)->get())->resolve() : [],
            'notifications' => NotificationResource::collection((clone $notifications)->with('message')->latest('id_notification')->limit(4)->get())->resolve(),
            'activites' => $user->isAdministrateur() ? HistoriqueActivite::whereNotIn('type_activite', ['demande_reservation', 'decision_reservation', 'reservation_materiel'])->select(['id_historique', 'type_activite', 'description', 'statut', 'date_activite'])->latest('id_historique')->limit(6)->get()->toArray() : [],
        ];
    }
}
