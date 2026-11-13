<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\Etudiant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = DB::transaction(function () use ($validated) {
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

            return $user;
        });

        Auth::guard('web')->login($user);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'message' => 'Votre compte étudiant a été créé avec succès.',
            'data' => ['user' => new UserResource($this->withProfile($user))],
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
