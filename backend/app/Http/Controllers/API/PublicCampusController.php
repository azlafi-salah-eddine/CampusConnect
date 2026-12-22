<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Resources\PublicClubResource;
use App\Http\Resources\PublicEventResource;
use App\Models\Club;
use App\Models\Evenement;
use App\Models\Inscription;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PublicCampusController extends Controller
{
    public function statistics(): JsonResponse
    {
        $now = now();
        $students = User::query()->where('role', 'etudiant');
        $organized = $this->visibleEvents()->whereIn('statut', ['publie', 'termine'])
            ->where(function (Builder $query) use ($now): void {
                $query->where('date_fin', '<', $now->toDateString())
                    ->orWhere(fn (Builder $day) => $day->where('date_fin', $now->toDateString())
                        ->where('heure_fin', '<=', $now->toTimeString()));
            });

        return response()->json(['data' => [
            'etudiants_inscrits' => (clone $students)->count(),
            'etudiants_actifs' => $students->where('statut', 'actif')->count(),
            'clubs_actifs' => $this->activeClubs()->count(),
            'evenements_publies' => $this->visibleEvents()->where('statut', 'publie')->count(),
            'evenements_organises' => (clone $organized)->count(),
            'participations' => Inscription::query()
                ->where('statut_inscription', 'confirmee')
                ->where('statut_presence', 'present')
                ->whereIn('id_evenement', $organized->select('id_evenement'))
                ->count(),
        ]]);
    }

    public function clubs(Request $request): AnonymousResourceCollection
    {
        $filters = $this->filters($request);
        $search = trim($filters['q'] ?? '');
        $clubs = $this->activeClubs()->select(['id_club', 'nom', 'description', 'logo', 'date_creation'])->withCount('membres');

        if ($search !== '') {
            $clubs->where(fn (Builder $query) => $query->whereLike('nom', "%{$search}%")
                ->orWhereLike('description', "%{$search}%"));
        }

        return PublicClubResource::collection($clubs->orderBy('nom')->orderBy('id_club')
            ->paginate($filters['per_page'] ?? 12)->appends(collect($filters)->except('page')->all()));
    }

    public function club(string $club): PublicClubResource
    {
        return new PublicClubResource($this->activeClubs()
            ->select(['id_club', 'nom', 'description', 'logo', 'date_creation'])
            ->withCount('membres')->findOrFail($club));
    }

    public function events(Request $request): AnonymousResourceCollection
    {
        $filters = $this->filters($request);
        $search = trim($filters['q'] ?? '');
        $now = now();
        $events = $this->publishedEvents()->where(function (Builder $query) use ($now): void {
            $query->where('date_debut', '>', $now->toDateString())
                ->orWhere(fn (Builder $day) => $day->where('date_debut', $now->toDateString())
                    ->where('heure_debut', '>', $now->toTimeString()));
        });

        if ($search !== '') {
            $events->where(fn (Builder $query) => $query->whereLike('titre', "%{$search}%")
                ->orWhereLike('lieu', "%{$search}%")
                ->orWhereHas('club', fn (Builder $club) => $club->whereLike('nom', "%{$search}%")));
        }

        return PublicEventResource::collection($events->orderBy('date_debut')->orderBy('heure_debut')->orderBy('id_evenement')
            ->paginate($filters['per_page'] ?? 12)->appends(collect($filters)->except('page')->all()));
    }

    public function event(string $event): PublicEventResource
    {
        return new PublicEventResource($this->publishedEvents()->findOrFail($event));
    }

    /** @return Builder<Club> */
    private function activeClubs(): Builder
    {
        return Club::query()->where('statut', 'actif');
    }

    /** @return Builder<Evenement> */
    private function visibleEvents(): Builder
    {
        return Evenement::query()->where(fn (Builder $query) => $query->whereNull('id_club')
            ->orWhereHas('club', fn (Builder $club) => $club->where('statut', 'actif')));
    }

    /** @return Builder<Evenement> */
    private function publishedEvents(): Builder
    {
        return $this->visibleEvents()->where('statut', 'publie')
            ->select(['id_evenement', 'titre', 'description', 'date_debut', 'date_fin', 'heure_debut',
                'heure_fin', 'lieu', 'statut', 'id_club', 'id_createur', 'images', 'date_limite_inscription', 'capacite_maximale'])
            ->with(['club:id_club,nom', 'createur.etudiant', 'createur.organisateur'])
            ->withCount(['inscriptions' => fn (Builder $query) => $query->where('statut_inscription', 'confirmee')]);
    }

    /** @return array{page?: int, per_page?: int, q?: string|null} */
    private function filters(Request $request): array
    {
        return $request->validate([
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'q' => ['nullable', 'string', 'max:100'],
        ]);
    }
}
