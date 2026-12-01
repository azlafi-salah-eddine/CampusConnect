<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\Etudiant;
use App\Services\StudentEmailVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'data' => [
                'user' => new UserResource(
                    $request->user()->load(['etudiant', 'organisateur', 'administrateur'])
                ),
            ],
        ]);
    }

    public function update(UpdateProfileRequest $request, StudentEmailVerificationService $verification): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        $emailChanged = $user->isEtudiant() && strtolower($user->email) !== $data['email'];

        if (! empty($data['password']) || $emailChanged) {
            if (! Hash::check($data['current_password'] ?? '', $user->mot_de_passe)) {
                throw ValidationException::withMessages([
                    'current_password' => 'Le mot de passe actuel est incorrect.',
                ]);
            }
        }

        $oldPhoto = $user->photo_profil;
        $newPhoto = null;

        if ($request->hasFile('photo')) {
            $stored = $request->file('photo')->store('profile-photos', 'uploads');
            $newPhoto = '/uploads/'.$stored;
        }

        try {
            DB::transaction(function () use ($request, $user, $data, $newPhoto, $emailChanged, $verification) {
                $user->nom = $data['nom'];
                $user->prenom = $data['prenom'];
                $user->email = $data['email'];
                $user->telephone = $data['telephone'] ?? null;

                if ($newPhoto) {
                    $user->photo_profil = $newPhoto;
                } elseif ($request->boolean('remove_photo')) {
                    $user->photo_profil = null;
                }

                if (! empty($data['password'])) {
                    $user->mot_de_passe = Hash::make($data['password']);
                }

                // Le rôle n'est jamais modifiable depuis le profil.
                $user->save();
                if ($emailChanged) {
                    $verification->enroll($user);
                }

                if ($user->isEtudiant()) {
                    $etudiant = $user->etudiant ?? new Etudiant(['id_utilisateur' => $user->id_utilisateur]);

                    $etudiant->CNE = $data['CNE'];
                    $etudiant->filiere = $data['filiere'] ?? null;
                    $etudiant->niveau = $data['niveau'] ?? null;
                    $etudiant->departement = $data['departement'] ?? null;
                    $etudiant->id_utilisateur = $user->id_utilisateur;
                    $etudiant->save();
                }

                if ($user->isOrganisateur() && $user->organisateur) {
                    $user->organisateur->update([
                        'fonction' => $data['fonction'] ?? null,
                        'organisme' => $data['organisme'] ?? null,
                    ]);
                }

                if ($user->isAdministrateur() && $user->administrateur) {
                    $user->administrateur->update([
                        'niveau_acces' => $data['niveau_acces'] ?? null,
                    ]);
                }
            });
        } catch (\Throwable $exception) {
            if ($newPhoto) {
                $this->deletePhotoFile($newPhoto);
            }

            throw $exception;
        }

        if ($oldPhoto && ($newPhoto || $request->boolean('remove_photo'))) {
            $this->deletePhotoFile($oldPhoto);
        }

        if ($emailChanged) {
            $delivery = $verification->send($user);
            Auth::guard('web')->logout();
            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json([
                'message' => $delivery['mail_sent']
                    ? 'Profil enregistré. Vérifiez votre nouvelle adresse avant de vous reconnecter.'
                    : 'Profil enregistré. L’envoi du code est indisponible ; réessayez dans une minute.',
                'data' => ['email' => $user->email, 'verification_required' => true, ...$delivery],
            ]);
        }

        return response()->json([
            'message' => 'Votre profil a été mis à jour.',
            'data' => [
                'user' => new UserResource(
                    $user->fresh()->load(['etudiant', 'organisateur', 'administrateur'])
                ),
            ],
        ]);
    }

    private function deletePhotoFile(?string $path): void
    {
        if (! $path || str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return;
        }

        $relative = Str::after($path, '/uploads/');

        if ($relative !== $path && Storage::disk('uploads')->exists($relative)) {
            Storage::disk('uploads')->delete($relative);
        }
    }
}
