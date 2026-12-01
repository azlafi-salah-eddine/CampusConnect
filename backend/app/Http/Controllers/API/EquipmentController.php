<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\CategoryRequest;
use App\Http\Requests\EquipmentRequest;
use App\Http\Requests\ListRequest;
use App\Http\Resources\EquipmentResource;
use App\Models\Categorie;
use App\Models\Materiel;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EquipmentController extends Controller
{
    public function storeCategory(CategoryRequest $request): JsonResponse
    {
        return response()->json(['data' => Categorie::create($request->validated()), 'message' => 'Catégorie créée.'], 201);
    }

    public function updateCategory(CategoryRequest $request, Categorie $categorie): JsonResponse
    {
        $categorie->update($request->validated());

        return response()->json([
            'data' => $categorie->fresh(),
            'message' => 'Catégorie modifiée.',
        ]);
    }

    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $query = Materiel::with('categorie');
        foreach (['id_categorie', 'etat'] as $field) {
            if ($request->filled($field)) {
                $query->where($field, $request->input($field));
            }
        }
        if ($request->filled('q')) {
            $query->where('nom', 'like', '%'.$request->input('q').'%');
        }
        $this->availability($query, $request);

        return EquipmentResource::collection($query->orderBy('nom')->orderBy('id_materiel')->paginate($request->pageSize()));
    }

    public function show(ListRequest $request, Materiel $materiel): EquipmentResource
    {
        $query = Materiel::with('categorie')->whereKey($materiel->getKey());
        $this->availability($query, $request);

        return new EquipmentResource($query->firstOrFail());
    }

    public function categories(ListRequest $request): AnonymousResourceCollection
    {
        return JsonResource::collection(Categorie::when($request->filled('q'), fn ($q) => $q->where('nom_categorie', 'like', '%'.$request->input('q').'%'))
            ->orderBy('nom_categorie')->orderBy('id_categorie')->paginate($request->pageSize()));
    }

    public function store(EquipmentRequest $request): JsonResponse
    {
        $this->authorize('create', Materiel::class);

        return response()->json(['message' => 'Matériel créé.', 'data' => new EquipmentResource(Materiel::create($request->validated())->load('categorie'))], 201);
    }

    public function update(EquipmentRequest $request, Materiel $materiel): EquipmentResource
    {
        $this->authorize('update', $materiel);
        $item = DB::transaction(function () use ($request, $materiel) {
            $item = Materiel::whereKey($materiel->getKey())->lockForUpdate()->firstOrFail();
            $peak = DB::selectOne("SELECT COALESCE(MAX((SELECT COALESCE(SUM(allocation.quantite), 0) FROM (SELECT date_debut, date_fin, quantite FROM RESERVATION WHERE id_materiel = ? AND statut = 'confirmee' AND date_fin > CURRENT_TIMESTAMP UNION ALL SELECT date_debut, date_fin, quantite FROM DEMANDE_RESERVATION WHERE id_materiel = ? AND statut = 'en_attente' AND date_fin > CURRENT_TIMESTAMP) AS allocation WHERE allocation.date_debut <= GREATEST(point.date_debut, CURRENT_TIMESTAMP) AND allocation.date_fin > GREATEST(point.date_debut, CURRENT_TIMESTAMP))), 0) AS peak FROM (SELECT date_debut FROM RESERVATION WHERE id_materiel = ? AND statut = 'confirmee' AND date_fin > CURRENT_TIMESTAMP UNION SELECT date_debut FROM DEMANDE_RESERVATION WHERE id_materiel = ? AND statut = 'en_attente' AND date_fin > CURRENT_TIMESTAMP) AS point", [$item->getKey(), $item->getKey(), $item->getKey(), $item->getKey()])->peak;
            if ((int) $peak > $request->integer('quantite_totale') || ((int) $peak > 0 && $request->input('etat') !== 'disponible')) {
                throw ValidationException::withMessages(['quantite_totale' => 'Des réservations confirmées empêchent cette réduction de disponibilité.']);
            }
            $item->update($request->validated());

            return $item->fresh('categorie');
        }, 3);

        return new EquipmentResource($item);
    }

    private function availability(Builder $query, ListRequest $request): void
    {
        $start = Carbon::parse($request->input('date_debut', now()))->utc()->toDateTimeString();
        $end = Carbon::parse($request->input('date_fin', now()->addSecond()))->utc()->toDateTimeString();
        $query->withSum(['reservations as quantite_reservee' => fn ($q) => $q->where('statut', 'confirmee')->where('date_debut', '<', $end)->where('date_fin', '>', $start)], 'quantite');
        $query->withSum(['demandesReservation as quantite_demandee' => fn ($q) => $q->where('statut', 'en_attente')->where('date_debut', '<', $end)->where('date_fin', '>', $start)], 'quantite');
    }
}
