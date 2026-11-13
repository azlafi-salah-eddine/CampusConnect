<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\DecideAdhesionRequest;
use App\Http\Resources\AdhesionResource;
use App\Http\Resources\ClubResource;
use App\Models\Adhesion;
use App\Models\Club;
use App\Services\AdhesionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AdhesionController extends Controller
{
    public function mine(Request $request): AnonymousResourceCollection
    {
        $adhesions = Adhesion::query()
            ->where('id_etudiant', $request->user()->id_utilisateur)
            ->with(['club', 'etudiant.utilisateur'])
            ->orderByDesc('date_demande')
            ->get();

        return AdhesionResource::collection($adhesions);
    }

    public function managedClubs(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $clubs = Club::query()
            ->whereHas('designations', function ($query) use ($user) {
                $query->where('statut', 'active')
                    ->where('id_etudiant', $user->id_utilisateur);
            })
            ->with('responsableActif.etudiant.utilisateur')
            ->withCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count'])
            ->orderBy('nom')
            ->get();

        $clubs->each(function (Club $club) {
            $club->setAttribute('adhesion_statut', null);
            $club->setAttribute('mon_adhesion', null);
            $club->setAttribute('peut_rejoindre', false);
        });

        return ClubResource::collection($clubs);
    }

    public function clubAdhesions(Club $club): JsonResponse
    {
        $this->authorize('viewRequests', $club);

        $club->load('responsableActif.etudiant.utilisateur')
            ->loadCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count']);

        $club->setAttribute('adhesion_statut', null);
        $club->setAttribute('mon_adhesion', null);
        $club->setAttribute('peut_rejoindre', false);

        $demandes = Adhesion::query()
            ->where('id_club', $club->id_club)
            ->with(['etudiant.utilisateur', 'club'])
            ->orderByDesc('date_demande')
            ->get();

        return response()->json([
            'data' => [
                'club' => new ClubResource($club),
                'demandes' => AdhesionResource::collection($demandes)->resolve(),
                'peut_gerer' => true,
            ],
        ]);
    }

    public function store(Request $request, Club $club, AdhesionService $service): JsonResponse
    {
        $this->authorize('view', $club);

        $adhesion = $service->request($request->user(), $club);
        $adhesion->load(['club', 'etudiant.utilisateur']);

        return response()->json([
            'message' => "Votre demande d'adhésion a été envoyée.",
            'data' => ['adhesion' => new AdhesionResource($adhesion)],
        ], 201);
    }

    public function decide(DecideAdhesionRequest $request, Adhesion $adhesion, AdhesionService $service): JsonResponse
    {
        $this->authorize('decide', $adhesion);

        $adhesion = $service->decide($adhesion, $request->validated('statut'));

        return response()->json([
            'message' => $adhesion->statut === 'acceptee'
                ? "La demande d'adhésion a été acceptée."
                : "La demande d'adhésion a été refusée.",
            'data' => ['adhesion' => new AdhesionResource($adhesion)],
        ]);
    }

    public function leave(Adhesion $adhesion, AdhesionService $service): JsonResponse
    {
        $this->authorize('leave', $adhesion);

        $adhesion = $service->leave($adhesion, request()->user());

        return response()->json([
            'message' => 'Vous avez quitté ce club.',
            'data' => ['adhesion' => new AdhesionResource($adhesion)],
        ]);
    }
}
