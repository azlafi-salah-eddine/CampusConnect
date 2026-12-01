<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Requests\ReservationRequest;
use App\Http\Resources\DemandeReservationResource;
use App\Http\Resources\ReservationResource;
use App\Models\Reservation;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ReservationController extends Controller
{
    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $query = Reservation::with(['materiel', 'utilisateur']);
        if (! $request->user()->isAdministrateur()) {
            $query->where('id_utilisateur', $request->user()->getKey());
        }
        if ($request->filled('statut')) {
            $query->where('statut', $request->input('statut'));
        }
        if ($request->filled('q')) {
            $query->whereHas('materiel', fn ($q) => $q->where('nom', 'like', '%'.$request->input('q').'%'));
        }

        return ReservationResource::collection($query->orderByDesc('id_reservation')->paginate($request->pageSize()));
    }

    public function store(ReservationRequest $request, ReservationService $service): JsonResponse
    {
        $demande = $service->request($request->user(), $request->validated());

        return response()->json([
            'message' => 'Votre demande de réservation a été envoyée à l’administration.',
            'data' => new DemandeReservationResource($demande),
        ], 201);
    }

    public function cancel(ListRequest $request, Reservation $reservation, ReservationService $service): ReservationResource
    {
        $this->authorize('cancel', $reservation);

        return new ReservationResource($service->cancel($reservation)->load(['materiel', 'utilisateur']));
    }
}
