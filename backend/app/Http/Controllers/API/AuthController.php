<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\OrganizerRegistrationRequest;
use App\Models\PendingRegistration;
use App\Models\User;
use App\Services\PendingRegistrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request, PendingRegistrationService $pending): JsonResponse
    {
        $validated = $request->validated();
        $delivery = $pending->startStudent($validated);

        return response()->json([
            'message' => $delivery['mail_sent']
                ? 'Un code de vérification a été envoyé à votre adresse universitaire. Votre compte sera créé après validation.'
                : 'L’envoi du code est indisponible. Utilisez le renvoi dans une minute ou contactez l’administration.',
            'data' => [
                'email' => strtolower($validated['email']),
                'verification_required' => true,
                ...$delivery,
            ],
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->mot_de_passe)) {
            $email = strtolower($validated['email']);

            $pending = PendingRegistration::query()->where('email', $email)->first();
            if ($pending && ! $pending->consumed_at && ! $pending->verified_at
                && Hash::check($validated['password'], $pending->mot_de_passe)) {
                return response()->json([
                    'message' => 'Veuillez vérifier votre adresse email avant de vous connecter.',
                    'code' => 'EMAIL_NOT_VERIFIED',
                    'data' => ['email' => $email, 'role' => 'etudiant', 'verification_required' => true],
                ], 403);
            }

            $organizerRequest = OrganizerRegistrationRequest::query()
                ->where('email', $email)
                ->orderByDesc('id')
                ->first();
            if ($organizerRequest && Hash::check($validated['password'], $organizerRequest->mot_de_passe)) {
                if ($organizerRequest->statut === OrganizerRegistrationRequest::STATUS_PENDING) {
                    return response()->json([
                        'message' => 'Votre demande d’inscription organisateur est en attente de validation par un administrateur.',
                        'code' => 'ORGANIZER_PENDING_APPROVAL',
                        'data' => ['email' => $email, 'role' => 'organisateur'],
                    ], 403);
                }
                if ($organizerRequest->statut === OrganizerRegistrationRequest::STATUS_REJECTED) {
                    return response()->json([
                        'message' => 'Votre demande d’inscription organisateur a été refusée. Consultez votre boîte email pour plus d’informations.',
                        'code' => 'ORGANIZER_REQUEST_REJECTED',
                        'data' => ['email' => $email, 'role' => 'organisateur'],
                    ], 403);
                }
            }

            throw ValidationException::withMessages([
                'email' => 'Adresse email ou mot de passe incorrect.',
            ]);
        }

        if (! $user->isActif()) {
            throw ValidationException::withMessages([
                'email' => 'Ce compte a été désactivé. Contactez un administrateur.',
            ]);
        }

        if ($user->needsOrganizerActivation()) {
            return response()->json([
                'message' => 'Votre compte organisateur doit être activé via le lien reçu par e-mail.',
                'code' => 'ORGANIZER_NOT_ACTIVATED',
                'data' => ['email' => $user->email],
            ], 403);
        }

        if ($user->needsEmailVerification()) {
            return response()->json([
                'message' => 'Veuillez vérifier votre adresse universitaire avant de vous connecter.',
                'code' => 'EMAIL_NOT_VERIFIED',
                'data' => ['email' => $user->email, 'verification_required' => true],
            ], 403);
        }

        Auth::guard('web')->login($user);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'message' => 'Connexion réussie.',
            'data' => ['user' => new UserResource($this->withProfile($user))],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->isActif()) {
            Auth::guard('web')->logout();

            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json([
                'message' => 'Ce compte a été désactivé. Contactez un administrateur.',
            ], 403);
        }

        return response()->json([
            'data' => ['user' => new UserResource($this->withProfile($user))],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => 'Vous avez été déconnecté.',
        ]);
    }

    private function withProfile(User $user): User
    {
        return $user->load(['etudiant.interests', 'organisateur', 'administrateur']);
    }
}
