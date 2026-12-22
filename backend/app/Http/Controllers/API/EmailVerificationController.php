<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\OtpRequest;
use App\Http\Resources\UserResource;
use App\Models\PendingRegistration;
use App\Models\User;
use App\Services\PendingRegistrationService;
use App\Services\StudentEmailVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

class EmailVerificationController extends Controller
{
    public function verify(
        OtpRequest $request,
        PendingRegistrationService $pendingService,
        StudentEmailVerificationService $service
    ): JsonResponse {
        $email = $request->validated('email');
        $code = $request->validated('code');

        $pending = PendingRegistration::query()
            ->where('email', $email)
            ->whereNull('consumed_at')
            ->whereNull('verified_at')
            ->first();

        if ($pending) {
            $result = $pendingService->verify($email, $code);

            if ($result['role'] === PendingRegistration::ROLE_ETUDIANT) {
                $user = $result['user'];
                Auth::guard('web')->login($user);

                if ($request->hasSession()) {
                    $request->session()->regenerate();
                }

                return response()->json([
                    'message' => 'Adresse vérifiée. Votre compte étudiant est prêt.',
                    'data' => [
                        'role' => 'etudiant',
                        'account_created' => true,
                        'verification_required' => false,
                        'onboarding_required' => true,
                        'user' => new UserResource($user->load(['etudiant.interests', 'organisateur', 'administrateur'])),
                    ],
                ]);
            }

            return response()->json([
                'message' => 'Adresse vérifiée. Votre demande d’inscription organisateur a été transmise à l’administration.',
                'data' => [
                    'role' => 'organisateur',
                    'pending_approval' => true,
                    'verification_required' => false,
                ],
            ]);
        }

        // Flux historique : changement d'adresse ou compte créé avant l'onboarding en attente.
        $service->verify($email, $code);

        return response()->json(['message' => 'Adresse universitaire vérifiée. Vous pouvez vous connecter.']);
    }

    public function resend(
        OtpRequest $request,
        PendingRegistrationService $pendingService,
        StudentEmailVerificationService $service
    ): JsonResponse {
        $email = $request->validated('email');

        $activePending = PendingRegistration::query()
            ->where('email', $email)
            ->whereNull('consumed_at')
            ->whereNull('verified_at')
            ->exists();

        if ($activePending) {
            $delivery = $pendingService->resend($email);
            if (! $delivery['mail_sent']) {
                return response()->json([
                    'message' => 'L’envoi est indisponible. Réessayez dans une minute ou contactez l’administration.',
                    'data' => ['resend_after' => $delivery['resend_after']],
                ], 503);
            }

            return response()->json([
                'message' => 'Un nouveau code de vérification a été envoyé.',
                'data' => ['resend_after' => $delivery['resend_after']],
            ]);
        }

        $user = User::where('email', $email)->first();
        $delivery = $user ? $service->send($user) : ['mail_sent' => true, 'resend_after' => 60];
        if (! $delivery['mail_sent']) {
            return response()->json([
                'message' => 'L’envoi est indisponible. Réessayez dans une minute ou contactez l’administration.',
                'data' => $delivery,
            ], 503);
        }

        return response()->json([
            'message' => 'Si un compte étudiant attend une vérification, un nouveau code a été envoyé.',
            'data' => ['resend_after' => 60],
        ]);
    }
}
