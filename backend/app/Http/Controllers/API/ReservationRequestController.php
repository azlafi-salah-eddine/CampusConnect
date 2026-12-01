<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\DecideReservationRequest;
use App\Http\Requests\ListRequest;
use App\Http\Resources\DemandeReservationResource;
use App\Models\DemandeReservation;
use App\Services\ReservationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ReservationRequestController extends Controller
{
    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $query = DemandeReservation::query()->with(['materiel', 'utilisateur', 'administrateurDecision.utilisateur']);

        if (! $request->user()->isAdministrateur()) {
            $query->where('id_utilisateur', $request->user()->getKey());
        }

        if ($request->filled('statut')) {
            $query->where('statut', $request->input('statut'));
        }

        if ($request->filled('q')) {
            $query->where(function (Builder $search) use ($request): void {
                $search->whereHas('materiel', fn (Builder $material) => $material->where('nom', 'like', '%'.$request->input('q').'%'));
                if ($request->user()->isAdministrateur()) {
                    $search->orWhereHas('utilisateur', fn (Builder $user) => $user
                        ->where('nom', 'like', '%'.$request->input('q').'%')
                        ->orWhere('prenom', 'like', '%'.$request->input('q').'%'));
                }
            });
        }

        return DemandeReservationResource::collection(
            $query->orderByDesc('id_demande_reservation')->paginate($request->pageSize())
        );
    }

    public function cancel(ListRequest $request, DemandeReservation $demande, ReservationService $service): DemandeReservationResource
    {
        $this->authorize('cancel', $demande);

        return new DemandeReservationResource($service->cancelRequest($demande));
    }

    public function decide(DecideReservationRequest $request, DemandeReservation $demande, ReservationService $service): JsonResponse
    {
        $this->authorize('decide', $demande);
        $result = $service->decide($demande, $request->user(), $request->validated('decision'));

        return response()->json([
            'message' => $result['message'],
            'data' => new DemandeReservationResource($result['demande']),
        ]);
    }
}
