<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdhesionResource;
use App\Http\Resources\ClubResource;
use App\Http\Resources\UserResource;
use App\Models\Adhesion;
use App\Models\Administrateur;
use App\Models\Club;
use App\Models\DesignationResponsable;
use App\Models\Etudiant;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function student(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->isEtudiant()) {
            return response()->json(['message' => 'Ce tableau de bord est réservé aux étudiants.'], 403);
        }

        $adhesions = Adhesion::query()
            ->where('id_etudiant', $user->id_utilisateur)
            ->with('club')
            ->orderByDesc('date_demande')
            ->get();

        $actives = $adhesions->whereIn('statut', ['en_attente', 'acceptee'])->keyBy('id_club');

        $clubs = Club::query()
            ->where('statut', 'actif')
            ->with('responsableActif.etudiant.utilisateur')
            ->withCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count'])
            ->orderBy('nom')
            ->limit(6)
            ->get();

        $clubs->each(function (Club $club) use ($actives) {
            $adhesion = $actives->get($club->id_club);
            $club->setAttribute('adhesion_statut', $adhesion?->statut);
            $club->setAttribute('mon_adhesion', $adhesion ? [
                'id_adhesion' => $adhesion->id_adhesion,
                'statut' => $adhesion->statut,
            ] : null);
            $club->setAttribute('peut_rejoindre', $adhesion === null);
        });

        $responsabilites = DesignationResponsable::query()
            ->where('id_etudiant', $user->id_utilisateur)
            ->where('statut', 'active')
            ->count();

        $activites = $adhesions->take(6)->map(fn (Adhesion $adhesion) => [
            'id' => 'adhesion-'.$adhesion->id_adhesion,
            'type' => 'adhesion',
            'titre' => match ($adhesion->statut) {
                'acceptee' => 'Adhésion acceptée',
                'refusee' => "Demande d'adhésion refusée",
                'quittee' => 'Vous avez quitté le club',
                default => "Demande d'adhésion envoyée",
            },
            'club' => $adhesion->club?->nom,
            'statut' => $adhesion->statut,
            'date' => $adhesion->date_demande?->toIso8601String(),
        ])->values();

        return response()->json([
            'data' => [
                'stats' => [
                    'clubs_rejoints' => $adhesions->where('statut', 'acceptee')->count(),
                    'demandes_en_attente' => $adhesions->where('statut', 'en_attente')->count(),
                    'clubs_disponibles' => Club::query()->where('statut', 'actif')->count(),
                    'responsabilites' => $responsabilites,
                ],
                'clubs_disponibles' => ClubResource::collection($clubs)->resolve(),
                'activites_recentes' => $activites,
            ],
        ]);
    }

    public function organizer(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->isOrganisateur()) {
            return response()->json(['message' => 'Ce tableau de bord est réservé aux organisateurs.'], 403);
        }

        return response()->json([
            'data' => [
                'user' => new UserResource($user->load('organisateur')),
                'stats' => [
                    'clubs_actifs' => Club::query()->where('statut', 'actif')->count(),
                    'etudiants' => Etudiant::query()->count(),
                    'adhesions_acceptees' => Adhesion::query()->where('statut', 'acceptee')->count(),
                ],
            ],
        ]);
    }

    public function admin(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->isAdministrateur()) {
            return response()->json(['message' => 'Ce tableau de bord est réservé aux administrateurs.'], 403);
        }

        $clubsRecents = Club::query()
            ->with('responsableActif.etudiant.utilisateur')
            ->withCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count'])
            ->orderByDesc('date_creation')
            ->limit(5)
            ->get();

        $clubsRecents->each(function (Club $club) {
            $club->setAttribute('adhesion_statut', null);
            $club->setAttribute('mon_adhesion', null);
            $club->setAttribute('peut_rejoindre', false);
        });

        $demandesRecentes = Adhesion::query()
            ->where('statut', 'en_attente')
            ->with(['etudiant.utilisateur', 'club'])
            ->orderBy('date_demande')
            ->limit(5)
            ->get();

        return response()->json([
            'data' => [
                'stats' => [
                    'utilisateurs' => User::query()->count(),
                    'etudiants' => Etudiant::query()->count(),
                    'organisateurs' => Organisateur::query()->count(),
                    'administrateurs' => Administrateur::query()->count(),
                    'clubs' => Club::query()->count(),
                    'clubs_actifs' => Club::query()->where('statut', 'actif')->count(),
                    'clubs_archives' => Club::query()->where('statut', 'archive')->count(),
                    'demandes_en_attente' => Adhesion::query()->where('statut', 'en_attente')->count(),
                    'adhesions_acceptees' => Adhesion::query()->where('statut', 'acceptee')->count(),
                    'responsables_actifs' => DesignationResponsable::query()->where('statut', 'active')->count(),
                ],
                'clubs_recents' => ClubResource::collection($clubsRecents)->resolve(),
                'demandes_recentes' => AdhesionResource::collection($demandesRecentes)->resolve(),
            ],
        ]);
    }
}
