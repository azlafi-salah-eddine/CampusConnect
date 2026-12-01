<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\OtpRequest;
use App\Models\User;
use App\Services\StudentEmailVerificationService;
use Illuminate\Http\JsonResponse;

class EmailVerificationController extends Controller
{
    public function verify(OtpRequest $request, StudentEmailVerificationService $service): JsonResponse
    {
        $service->verify($request->validated('email'), $request->validated('code'));

        return response()->json(['message' => 'Adresse universitaire vérifiée. Vous pouvez vous connecter.']);
    }

    public function resend(OtpRequest $request, StudentEmailVerificationService $service): JsonResponse
    {
        $user = User::where('email', $request->validated('email'))->first();
        $delivery = $user ? $service->send($user) : ['mail_sent' => true, 'resend_after' => 60];
        if (! $delivery['mail_sent']) {
            return response()->json(['message' => 'L’envoi est indisponible. Réessayez dans une minute ou contactez l’administration.', 'data' => $delivery], 503);
        }

        return response()->json([
            'message' => 'Si un compte étudiant attend une vérification, un nouveau code a été envoyé.',
            'data' => ['resend_after' => 60],
        ]);
    }
}
