<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizerActivated
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->needsOrganizerActivation()) {
            return response()->json([
                'message' => 'Votre compte organisateur doit être activé via le lien reçu par e-mail.',
                'code' => 'ORGANIZER_NOT_ACTIVATED',
            ], 403);
        }

        return $next($request);
    }
}
