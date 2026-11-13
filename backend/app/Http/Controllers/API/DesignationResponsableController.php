<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreDesignationRequest;
use App\Http\Resources\ClubResource;
use App\Http\Resources\DesignationResource;
use App\Http\Resources\EtudiantSummaryResource;
use App\Models\Adhesion;
use App\Models\Club;
use App\Models\DesignationResponsable;
use App\Services\DesignationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class DesignationResponsableController extends Controller
{
    public function show(Club $club): JsonResponse
    {
        Gate::authorize('viewAny', DesignationResponsable::class);

        $club->load([
            'responsableActif.etudiant.utilisateur',
            'membres.etudiant.utilisateur',
        ])->loadCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count']);

        $club->setAttribute('adhesion_statut', null);
        $club->setAttribute('mon_adhesion', null);
        $club->setAttribute('peut_rejoindre', false);

        $activeId = $club->responsableActif?->id_etudiant;

        $membres = $club->membres
            ->sortBy(fn (Adhesion $adhesion) => $adhesion->etudiant?->utilisateur?->nom)
            ->values()
            ->map(function (Adhesion $adhesion) use ($activeId) {
                $etudiant = $adhesion->etudiant;
                $etudiant->setAttribute('est_responsable', (int) $activeId === (int) $etudiant->id_utilisateur);

                return new EtudiantSummaryResource($etudiant);
            });

        $historique = DesignationResponsable::query()
            ->where('id_club', $club->id_club)
            ->with(['etudiant.utilisateur', 'club', 'administrateur.utilisateur'])
            ->orderByDesc('date_designation')
            ->get();

        return response()->json([
            'data' => [
                'club' => new ClubResource($club),
                'responsable' => $club->responsableActif
                    ? new DesignationResource($club->responsableActif)
                    : null,
                'membres' => $membres,
                'historique' => DesignationResource::collection($historique)->resolve(),
            ],
        ]);
    }

    public function store(StoreDesignationRequest $request, Club $club, DesignationService $service): JsonResponse
    {
        Gate::authorize('create', DesignationResponsable::class);

        $designation = $service->designate(
            $request->user(),
            $club,
            (int) $request->validated('id_etudiant')
        );

        $designation->load(['etudiant.utilisateur', 'club', 'administrateur.utilisateur']);

        return response()->json([
            'message' => 'Le responsable du club a été désigné.',
            'data' => ['designation' => new DesignationResource($designation)],
        ], 201);
    }

    public function terminate(DesignationResponsable $designation, DesignationService $service): JsonResponse
    {
        Gate::authorize('terminate', $designation);

        $designation = $service->terminate($designation);

        return response()->json([
            'message' => 'La désignation a été terminée.',
            'data' => ['designation' => new DesignationResource($designation)],
        ]);
    }
}
