<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\AttendanceRequest;
use App\Http\Requests\ListRequest;
use App\Http\Requests\RegistrationRequest;
use App\Http\Resources\RegistrationResource;
use App\Models\Evenement;
use App\Models\HistoriqueActivite;
use App\Models\Inscription;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

class EventRegistrationController extends Controller
{
    public function mine(ListRequest $request): AnonymousResourceCollection
    {
        abort_unless($request->user()->isEtudiant(), 403, 'Cet historique est réservé aux étudiants.');
        $query = Inscription::with('evenement')->where('id_etudiant', $request->user()->getKey());
        if ($request->filled('statut')) {
            $query->where('statut_inscription', $request->input('statut'));
        }
        if ($request->filled('q')) {
            $query->whereHas('evenement', fn ($q) => $q->where('titre', 'like', '%'.$request->input('q').'%'));
        }

        return RegistrationResource::collection($query->orderByDesc('id_inscription')->paginate($request->pageSize()));
    }

    public function history(ListRequest $request): AnonymousResourceCollection
    {
        abort_unless($request->user()->isEtudiant(), 403, 'Cet historique est personnel.');

        return JsonResource::collection(HistoriqueActivite::where('id_etudiant', $request->user()->getKey())
            ->when($request->filled('q'), fn ($q) => $q->where('description', 'like', '%'.$request->input('q').'%'))
            ->when($request->filled('statut'), fn ($q) => $q->where('statut', $request->input('statut')))
            ->orderByDesc('id_historique')->paginate($request->pageSize()));
    }

    public function attendanceHistory(ListRequest $request, Evenement $evenement): AnonymousResourceCollection
    {
        $this->authorize('participants', $evenement);

        return JsonResource::collection(HistoriqueActivite::where('type_activite', 'presence_evenement')
            ->where('details->id_evenement', $evenement->getKey())
            ->with('etudiant:id_utilisateur,nom,prenom')
            ->when($request->filled('statut'), fn ($q) => $q->where('statut', $request->input('statut')))
            ->when($request->filled('q'), fn ($q) => $q->whereHas('etudiant', fn ($student) => $student
                ->where(fn ($name) => $name->where('nom', 'like', '%'.$request->input('q').'%')->orWhere('prenom', 'like', '%'.$request->input('q').'%'))))
            ->orderByDesc('id_historique')->paginate($request->pageSize()));
    }

    public function participants(ListRequest $request, Evenement $evenement): AnonymousResourceCollection
    {
        $this->authorize('participants', $evenement);
        $query = $evenement->inscriptions()->with('etudiant');
        if ($request->filled('statut')) {
            $query->where('statut_presence', $request->input('statut'));
        }
        if ($request->filled('q')) {
            $query->whereHas('etudiant', fn ($q) => $q->where(fn ($q) => $q->where('nom', 'like', '%'.$request->input('q').'%')->orWhere('prenom', 'like', '%'.$request->input('q').'%')));
        }
        $statistics = $evenement->inscriptions()->where('statut_inscription', 'confirmee')->selectRaw('statut_presence, COUNT(*) AS total')->groupBy('statut_presence')->pluck('total', 'statut_presence');

        return RegistrationResource::collection($query->orderBy('id_inscription')->paginate($request->pageSize()))->additional(['statistiques' => $statistics]);
    }

    public function store(RegistrationRequest $request, Evenement $evenement, EventService $service): JsonResponse
    {
        return response()->json(['message' => 'Votre inscription est confirmée.', 'data' => new RegistrationResource($service->register($request->user(), $evenement))], 201);
    }

    public function cancel(ListRequest $request, Inscription $inscription, EventService $service): RegistrationResource
    {
        $this->authorize('cancel', $inscription);

        return new RegistrationResource($service->cancel($inscription));
    }

    public function attendance(AttendanceRequest $request, Inscription $inscription, EventService $service): RegistrationResource
    {
        return new RegistrationResource($service->attendance($request->user(), $inscription, $request->validated('statut_presence')));
    }
}
