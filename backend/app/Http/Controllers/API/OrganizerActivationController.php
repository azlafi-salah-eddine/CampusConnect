<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ActivateOrganizerRequest;
use App\Http\Requests\Auth\CheckOrganizerActivationRequest;
use App\Http\Resources\UserResource;
use App\Services\OrganizerActivationService;
use Illuminate\Http\JsonResponse;

class OrganizerActivationController extends Controller
{
    public function check(CheckOrganizerActivationRequest $request, OrganizerActivationService $service): JsonResponse
    {
        $user = $service->check($request->validated('email'), $request->validated('token'));

        return response()->json([
            'data' => [
                'user' => [
                    'nom' => $user->nom,
                    'prenom' => $user->prenom,
                    'nom_complet' => $user->nom_complet,
                    'email' => $user->email,
                ],
            ],
        ]);
    }

    public function activate(ActivateOrganizerRequest $request, OrganizerActivationService $service): JsonResponse
    {
        $user = $service->activate(
            $request->validated('email'),
            $request->validated('token'),
            $request->validated('password')
        );

        return response()->json([
            'message' => 'Votre compte organisateur est activé. Vous pouvez maintenant vous connecter.',
            'data' => ['user' => new UserResource($user->load(['organisateur', 'organizerActivation']))],
        ]);
    }
}
