<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\VerifyResetOtpRequest;
use App\Services\PasswordResetService;
use Illuminate\Http\JsonResponse;

class PasswordResetController extends Controller
{
    private const GENERIC_MESSAGE = 'Si cette adresse correspond à un compte éligible, un code de vérification vous sera envoyé.';

    public function forgot(ForgotPasswordRequest $request, PasswordResetService $service): JsonResponse
    {
        $delivery = $service->request($request->validated('email'));

        if (! $delivery['mail_sent']) {
            // L'API ne prétend jamais que l'envoi a réussi si SMTP échoue.
            return response()->json([
                'message' => 'L’envoi du code est momentanément indisponible. Réessayez dans une minute.',
                'data' => ['resend_after' => $delivery['resend_after']],
            ], 503);
        }

        return response()->json([
            'message' => self::GENERIC_MESSAGE,
            'data' => ['resend_after' => $delivery['resend_after']],
        ]);
    }

    public function verify(VerifyResetOtpRequest $request, PasswordResetService $service): JsonResponse
    {
        $token = $service->verify($request->validated('email'), $request->validated('code'));

        return response()->json([
            'message' => 'Code vérifié. Définissez maintenant votre nouveau mot de passe.',
            'data' => [
                'reset_token' => $token,
                'expires_in' => PasswordResetService::TOKEN_TTL_MINUTES * 60,
            ],
        ]);
    }

    public function reset(ResetPasswordRequest $request, PasswordResetService $service): JsonResponse
    {
        $service->reset(
            $request->validated('email'),
            $request->validated('token'),
            $request->validated('password')
        );

        return response()->json([
            'message' => 'Votre mot de passe a été réinitialisé. Vous pouvez vous connecter avec vos nouveaux identifiants.',
        ]);
    }
}
