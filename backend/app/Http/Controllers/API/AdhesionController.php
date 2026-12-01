<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\DecideAdhesionRequest;
use App\Http\Requests\ListRequest;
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
    public function mine(ListRequest $request): AnonymousResourceCollection
    {
        $adhesions = Adhesion::query()
            ->where('id_etudiant', $request->user()->id_utilisateur)
            ->with(['club', 'etudiant.utilisateur'])
            ->when($request->filled('statut'), fn ($query) => $query->where('statut', $request->input('statut')))
            ->when($request->filled('q'), fn ($query) => $query->whereHas('club', fn ($club) => $club->where('nom', 'like', '%'.$request->input('q').'%')))
            ->orderByDesc('date_demande')
            ->orderByDesc('id_adhesion')
            ->paginate($request->pageSize());

        $counts = Adhesion::query()->where('id_etudiant', $request->user()->getKey())
            ->selectRaw('statut, COUNT(*) AS total')->groupBy('statut')->pluck('total', 'statut');

        return AdhesionResource::collection($adhesions)->additional(['stats' => [
            'total' => $counts->sum(),
            'enAttente' => (int) ($counts['en_attente'] ?? 0),
            'acceptees' => (int) ($counts['acceptee'] ?? 0),
        ]]);
    }

    public function managedClubs(ListRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $clubs = Club::query()
            ->whereHas('designations', function ($query) use ($user) {
                $query->where('statut', 'active')
                    ->where('id_etudiant', $user->id_utilisateur);
            })
            ->with('responsableActif.etudiant.utilisateur')
            ->withCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count'])
            ->when($request->filled('q'), fn ($query) => $query->where('nom', 'like', '%'.$request->input('q').'%'))
            ->orderBy('nom')
            ->orderBy('id_club')
            ->paginate($request->pageSize());

        $clubs->getCollection()->each(function (Club $club) {
            $club->setAttribute('adhesion_statut', null);
            $club->setAttribute('mon_adhesion', null);
            $club->setAttribute('peut_rejoindre', false);
        });

        return ClubResource::collection($clubs);
    }

    public function clubAdhesions(ListRequest $request, Club $club): JsonResponse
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
            ->when($request->filled('statut'), fn ($query) => $query->where('statut', $request->input('statut')))
            ->when($request->filled('q'), fn ($query) => $query->whereHas('etudiant.utilisateur', fn ($student) => $student
                ->where('nom', 'like', '%'.$request->input('q').'%')
                ->orWhere('prenom', 'like', '%'.$request->input('q').'%')))
            ->orderByDesc('date_demande')
            ->orderByDesc('id_adhesion')
            ->paginate($request->pageSize());

        $counts = Adhesion::query()->where('id_club', $club->id_club)
            ->selectRaw('statut, COUNT(*) AS total')->groupBy('statut')->pluck('total', 'statut');

        return response()->json([
            'data' => [
                'club' => new ClubResource($club),
                'demandes' => AdhesionResource::collection($demandes->getCollection())->resolve(),
                'meta' => array_diff_key($demandes->toArray(), array_flip(['data', 'links'])),
                'counts' => [...$counts->toArray(), 'toutes' => $counts->sum()],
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

        $adhesion = $service->decide($adhesion, $request->validated('statut'), $request->user());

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
