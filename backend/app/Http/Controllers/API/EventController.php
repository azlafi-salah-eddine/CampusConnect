<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\EventRequest;
use App\Http\Requests\ListRequest;
use App\Http\Resources\EventResource;
use App\Models\Club;
use App\Models\Evenement;
use App\Services\EventService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

class EventController extends Controller
{
    private function query(ListRequest $request): Builder
    {
        return Evenement::query()->with(['club.responsableActif', 'createur.etudiant', 'createur.organisateur',
            'inscriptions' => fn ($q) => $q->where('id_etudiant', $request->user()->getKey())->orderByDesc('id_inscription')->limit(1)])
            ->withCount(['inscriptions' => fn ($q) => $q->where('statut_inscription', 'confirmee')]);
    }

    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $query = $this->query($request);
        if (! $user->isAdministrateur()) {
            $query->where(function (Builder $visible) use ($user): void {
                $visible->whereIn('statut', ['publie', 'termine'])
                    ->orWhere('id_createur', $user->getKey())
                    ->orWhereHas('club.responsableActif', fn ($q) => $q->where('id_etudiant', $user->getKey()))
                    ->orWhereHas('inscriptions', fn ($q) => $q->where('id_etudiant', $user->getKey()));
            });
        }
        if ($request->boolean('mine')) {
            $query->where(fn ($q) => $q->where('id_createur', $user->getKey())
                ->orWhereHas('club.responsableActif', fn ($q) => $q->where('id_etudiant', $user->getKey())));
        }
        foreach (['id_club', 'statut'] as $field) {
            if ($request->filled($field)) {
                $query->where($field, $request->input($field));
            }
        }
        if ($request->filled('q')) {
            $query->where('titre', 'like', '%'.$request->input('q').'%');
        }
        $sort = in_array($request->input('sort'), ['titre', 'date_debut', 'date_creation'], true) ? $request->input('sort') : 'date_debut';

        return EventResource::collection($query->orderBy($sort, $request->input('direction', 'asc'))->orderBy('id_evenement')->paginate($request->pageSize()))
            ->additional(['permissions' => ['creer' => $user->can('create', Evenement::class)]]);
    }

    public function managedClubs(ListRequest $request): AnonymousResourceCollection
    {
        $clubs = Club::where('statut', 'actif')->whereHas('responsableActif', fn ($q) => $q->where('id_etudiant', $request->user()->getKey()))
            ->when($request->filled('q'), fn ($q) => $q->where('nom', 'like', '%'.$request->input('q').'%'))
            ->select(['id_club', 'nom'])->orderBy('nom')->orderBy('id_club')->paginate($request->pageSize());

        return JsonResource::collection($clubs);
    }

    public function show(ListRequest $request, Evenement $evenement): EventResource
    {
        $this->authorize('view', $evenement);

        return new EventResource($this->query($request)->findOrFail($evenement->getKey()));
    }

    public function store(EventRequest $request, EventService $service): JsonResponse
    {
        $event = $service->save($request->user(), $request->validated());
        $event = $this->loadEvent($event, $request->user()->getKey());

        return response()->json(['message' => 'Événement créé.', 'data' => new EventResource($event)], 201);
    }

    public function update(EventRequest $request, Evenement $evenement, EventService $service): EventResource
    {
        return new EventResource($this->loadEvent($service->save($request->user(), $request->validated(), $evenement), $request->user()->getKey()));
    }

    public function destroy(ListRequest $request, Evenement $evenement): JsonResponse
    {
        $this->authorize('delete', $evenement);
        abort_if($evenement->statut === 'termine', 422, 'Un événement terminé ne peut pas être annulé.');
        $evenement->update(['statut' => 'annule']);

        return response()->json(['message' => 'Événement annulé. Les inscriptions et leur historique sont conservés.']);
    }

    private function loadEvent(Evenement $event, int $userId): Evenement
    {
        return $event->load(['club.responsableActif', 'createur.etudiant', 'createur.organisateur', 'inscriptions' => fn ($q) => $q->where('id_etudiant', $userId)->latest('id_inscription')->limit(1)])
            ->loadCount(['inscriptions' => fn ($q) => $q->where('statut_inscription', 'confirmee')]);
    }
}
