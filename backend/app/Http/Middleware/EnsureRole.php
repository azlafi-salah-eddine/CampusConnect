<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Vérifie le rôle applicatif de l'utilisateur authentifié.
     * Les contrôles sont effectués côté API, jamais uniquement dans React.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Vous devez être connecté pour accéder à cette ressource.'], 401);
        }

        if (! $user->isActif()) {
            return response()->json([
                'message' => 'Ce compte a été désactivé. Contactez un administrateur.',
                'code' => 'ACCOUNT_DISABLED',
            ], 403);
        }

        if ($roles !== [] && ! in_array($user->role, $roles, true)) {
            return response()->json(['message' => "Votre rôle ne permet pas d'accéder à cette ressource."], 403);
        }

        return $next($request);
    }
}
