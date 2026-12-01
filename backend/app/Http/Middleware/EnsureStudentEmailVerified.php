<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStudentEmailVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->needsEmailVerification()) {
            return response()->json([
                'message' => 'Veuillez vérifier votre adresse universitaire.',
                'code' => 'EMAIL_NOT_VERIFIED',
                'data' => ['email' => $request->user()->email, 'verification_required' => true],
            ], 403);
        }

        return $next($request);
    }
}
