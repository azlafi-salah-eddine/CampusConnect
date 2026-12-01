<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Requests\StoreClubRequest;
use App\Http\Requests\UpdateClubRequest;
use App\Http\Resources\AdhesionResource;
use App\Http\Resources\ClubResource;
use App\Http\Resources\EtudiantSummaryResource;
use App\Models\Adhesion;
use App\Models\Club;
use App\Models\User;
use App\Services\ClubService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ClubController extends Controller
{
    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $query = Club::query()->with('responsableActif.etudiant.utilisateur');

        $statut = $request->query('statut');

        if ($user->isAdministrateur() && $statut === 'tous') {
            // Tous les statuts (gestion administrative).
        } elseif ($user->isAdministrateur() && $statut === 'archive') {
            $query->where('statut', 'archive');
        } else {
            $query->where('statut', 'actif');
        }

        $search = trim((string) $request->input('q', ''));

        if ($search !== '') {
            $query->where(fn ($match) => $match
                ->where('nom', 'like', '%'.$search.'%')
                ->orWhere('description', 'like', '%'.$search.'%'));
        }

        if ($user->isEtudiant() && $request->filled('adhesion_statut')) {
            $query->whereHas('adhesions', fn ($adhesion) => $adhesion
                ->where('id_etudiant', $user->getKey())
                ->where('statut', $request->input('adhesion_statut')));
        }

        $clubs = $query
            ->withCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count'])
            ->orderBy('nom')
            ->orderBy('id_club')
            ->paginate($request->pageSize());

        $clubIds = $clubs->getCollection()->modelKeys();
        $adhesions = Adhesion::query()
            ->where('id_etudiant', $user->getKey())
            ->whereIn('statut', ['en_attente', 'acceptee'])
            ->whereIn('id_club', $clubIds)
            ->get()
            ->keyBy('id_club');

        $clubs->getCollection()->each(function (Club $club) use ($user, $adhesions) {
            $this->decorateClub($club, $user, $adhesions->get($club->id_club));
        });

        $membershipCounts = $user->isEtudiant()
            ? Adhesion::query()->where('id_etudiant', $user->getKey())->whereHas('club', fn ($club) => $club->where('statut', 'actif'))
                ->whereIn('statut', ['acceptee', 'en_attente'])->selectRaw('statut, COUNT(*) AS total')->groupBy('statut')->pluck('total', 'statut')
            : collect();
        $clubCounts = [
            'total' => Club::query()->count(),
            'actifs' => Club::query()->where('statut', 'actif')->count(),
            'archives' => Club::query()->where('statut', 'archive')->count(),
        ];

        return ClubResource::collection($clubs)->additional(['stats' => [
            ...$clubCounts,
            'mes_clubs' => (int) ($membershipCounts['acceptee'] ?? 0),
            'demandes_en_attente' => (int) ($membershipCounts['en_attente'] ?? 0),
        ]]);
    }

    public function show(ListRequest $request, Club $club): JsonResponse
    {
        $this->authorize('view', $club);

        $user = $request->user();

        $club->load([
            'responsableActif.etudiant.utilisateur',
        ])->loadCount(['membres as membres_count', 'demandesEnAttente as demandes_en_attente_count']);

        $adhesion = $user->isEtudiant() ? $this->activeAdhesions($user, $club->id_club)->first() : null;

        $this->decorateClub($club, $user, $adhesion);

        $peutGerer = $user->can('viewRequests', $club);

        $members = $club->membres()->with('etudiant.utilisateur')
            ->orderBy('id_adhesion')->paginate($request->pageSize());

        $membres = $members->getCollection()->map(function (Adhesion $adhesion) use ($club) {
            $etudiant = $adhesion->etudiant;

            $etudiant->setAttribute(
                'est_responsable',
                (int) $club->responsableActif?->id_etudiant === (int) $etudiant->id_utilisateur
            );

            return new EtudiantSummaryResource($etudiant);
        });

        $demandes = $peutGerer
            ? Adhesion::query()
                ->where('id_club', $club->id_club)
                ->where('statut', 'en_attente')
                ->with(['etudiant.utilisateur', 'club'])
                ->orderBy('date_demande')
                ->limit(5)
                ->get()
            : collect();

        return response()->json([
            'data' => [
                'club' => new ClubResource($club),
                'membres' => $membres,
                'membres_meta' => array_diff_key($members->toArray(), array_flip(['data', 'links'])),
                'demandes_en_attente' => AdhesionResource::collection($demandes)->resolve(),
                'permissions' => [
                    'peut_rejoindre' => (bool) $club->peut_rejoindre,
                    'peut_gerer_demandes' => $peutGerer,
                    'peut_administrer' => $user->isAdministrateur(),
                ],
            ],
        ]);
    }

    public function store(StoreClubRequest $request, ClubService $service): JsonResponse
    {
        $this->authorize('create', Club::class);

        $club = $service->create(
            $request->user(),
            $request->validated(),
            $request->file('logo')
        );

        return response()->json([
            'message' => 'Le club a été créé avec succès.',
            'data' => ['club' => new ClubResource($club)],
        ], 201);
    }

    public function update(UpdateClubRequest $request, Club $club, ClubService $service): JsonResponse
    {
        $this->authorize('update', $club);

        $club = $service->update(
            $club,
            $request->validated(),
            $request->file('logo'),
            $request->boolean('remove_logo')
        );

        return response()->json([
            'message' => 'Le club a été modifié.',
            'data' => ['club' => new ClubResource($club)],
        ]);
    }

    public function archive(Club $club, ClubService $service): JsonResponse
    {
        $this->authorize('archive', $club);

        $club = $service->archive($club);

        return response()->json([
            'message' => 'Le club a été archivé.',
            'data' => ['club' => new ClubResource($club)],
        ]);
    }

    private function activeAdhesions(User $user, ?int $clubId = null)
    {
        return Adhesion::query()
            ->where('id_etudiant', $user->id_utilisateur)
            ->whereIn('statut', ['en_attente', 'acceptee'])
            ->when($clubId, fn ($query) => $query->where('id_club', $clubId))
            ->get()
            ->keyBy('id_club');
    }

    private function decorateClub(Club $club, User $user, ?Adhesion $adhesion): void
    {
        $club->setAttribute('adhesion_statut', $adhesion?->statut);
        $club->setAttribute('mon_adhesion', $adhesion ? [
            'id_adhesion' => $adhesion->id_adhesion,
            'statut' => $adhesion->statut,
        ] : null);
        $club->setAttribute('peut_rejoindre', $user->isEtudiant() && $club->isActif() && $adhesion === null);
    }
}
