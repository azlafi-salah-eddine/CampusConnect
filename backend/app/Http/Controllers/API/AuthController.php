<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\Etudiant;
use App\Models\User;
use App\Services\StudentEmailVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request, StudentEmailVerificationService $verification): JsonResponse
    {
        $validated = $request->validated();

        $user = DB::transaction(function () use ($validated, $verification) {
            $user = User::create([
                'role' => 'etudiant',
                'nom' => $validated['nom'],
                'prenom' => $validated['prenom'],
                'email' => $validated['email'],
                'mot_de_passe' => Hash::make($validated['password']),
                'telephone' => $validated['telephone'] ?? null,
                'date_creation' => now(),
                'statut' => 'actif',
            ]);

            Etudiant::create([
                'id_utilisateur' => $user->id_utilisateur,
                'CNE' => $validated['CNE'],
                'filiere' => $validated['filiere'] ?? null,
                'niveau' => $validated['niveau'] ?? null,
                'departement' => $validated['departement'] ?? null,
            ]);

            $verification->enroll($user);

            return $user;
        });

        $delivery = $verification->send($user);

        return response()->json([
            'message' => $delivery['mail_sent']
                ? 'Compte créé. Vérifiez votre adresse universitaire avec le code envoyé par e-mail.'
                : 'Compte créé, mais l’envoi du code est indisponible. Utilisez le renvoi dans une minute ou contactez l’administration.',
            'data' => ['email' => $user->email, 'verification_required' => true, ...$delivery],
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->mot_de_passe)) {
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
        return $user->load(['etudiant', 'organisateur', 'administrateur']);
    }
}
