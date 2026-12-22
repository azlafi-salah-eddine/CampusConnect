<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RejectOrganizerRegistrationRequest;
use App\Http\Requests\Auth\RegisterOrganizerRequest;
use App\Http\Requests\ListRequest;
use App\Http\Resources\AdminUserResource;
use App\Http\Resources\OrganizerRegistrationRequestResource;
use App\Models\OrganizerRegistrationRequest;
use App\Services\OrganizerRegistrationService;
use App\Services\PendingRegistrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrganizerRegistrationController extends Controller
{
    /**
     * Auto-inscription publique d'un organisateur : crée une inscription en attente
     * et envoie un OTP. Aucun compte UTILISATEUR n'est créé ici.
     */
    public function register(RegisterOrganizerRequest $request, PendingRegistrationService $pending): JsonResponse
    {
        $validated = $request->validated();
        $delivery = $pending->startOrganizer($validated);

        return response()->json([
            'message' => $delivery['mail_sent']
                ? 'Un code de vérification a été envoyé à votre adresse email. Votre demande sera transmise à l’administration après validation.'
                : 'L’envoi du code est indisponible. Utilisez le renvoi dans une minute ou contactez l’administration.',
            'data' => [
                'email' => strtolower($validated['email']),
                'role' => 'organisateur',
                'verification_required' => true,
                ...$delivery,
            ],
        ], 201);
    }

    public function index(ListRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $query = OrganizerRegistrationRequest::query()->with('decideur');

        if (! empty($filters['statut']) && in_array($filters['statut'], ['pending', 'approved', 'rejected'], true)) {
            $query->where('statut', $filters['statut']);
        }

        if (! empty($filters['q'])) {
            $term = '%'.addcslashes($filters['q'], '%_\\').'%';
            $query->where(function ($search) use ($term) {
                $search->where('nom', 'like', $term)
                    ->orWhere('prenom', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhereRaw("CONCAT(prenom, ' ', nom) LIKE ?", [$term]);
            });
        }

        $requests = $query
            ->orderByRaw("CASE WHEN statut = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? 10))
            ->withQueryString();

        $counts = OrganizerRegistrationRequest::query()
            ->selectRaw('statut, COUNT(*) AS total')
            ->groupBy('statut')
            ->pluck('total', 'statut');

        return response()->json([
            'data' => [
                'requests' => OrganizerRegistrationRequestResource::collection($requests->items())->resolve(),
                'meta' => [
                    'current_page' => $requests->currentPage(),
                    'last_page' => $requests->lastPage(),
                    'per_page' => $requests->perPage(),
                    'total' => $requests->total(),
                    'from' => $requests->firstItem(),
                    'to' => $requests->lastItem(),
                ],
                'counts' => [
                    'pending' => (int) ($counts['pending'] ?? 0),
                    'approved' => (int) ($counts['approved'] ?? 0),
                    'rejected' => (int) ($counts['rejected'] ?? 0),
                ],
            ],
        ]);
    }

    public function show(OrganizerRegistrationRequest $organizerRequest): JsonResponse
    {
        return response()->json([
            'data' => ['request' => new OrganizerRegistrationRequestResource($organizerRequest->load('decideur'))],
        ]);
    }

    public function approve(
        Request $request,
        OrganizerRegistrationRequest $organizerRequest,
        OrganizerRegistrationService $service
    ): JsonResponse {
        $result = $service->approve($organizerRequest, $request->user());

        return response()->json([
            'message' => $result['mail_sent']
                ? 'La demande a été acceptée. Le compte organisateur est actif et le demandeur a été notifié.'
                : 'La demande a été acceptée et le compte organisateur est actif, mais l’envoi de l’email a échoué.',
            'data' => [
                'request' => new OrganizerRegistrationRequestResource($result['request']),
                'user' => new AdminUserResource($result['user']),
                'mail_sent' => $result['mail_sent'],
            ],
        ]);
    }

    public function reject(
        RejectOrganizerRegistrationRequest $request,
        OrganizerRegistrationRequest $organizerRequest,
        OrganizerRegistrationService $service
    ): JsonResponse {
        $result = $service->reject(
            $organizerRequest,
            $request->user(),
            $request->validated('reason')
        );

        return response()->json([
            'message' => $result['mail_sent']
                ? 'La demande a été refusée et le demandeur a été informé par email.'
                : 'La demande a été refusée, mais l’envoi de l’email de notification a échoué.',
            'data' => [
                'request' => new OrganizerRegistrationRequestResource($result['request']),
                'mail_sent' => $result['mail_sent'],
            ],
        ]);
    }
}
