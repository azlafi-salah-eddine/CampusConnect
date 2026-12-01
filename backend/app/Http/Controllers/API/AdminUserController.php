<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminUserIndexRequest;
use App\Http\Requests\Admin\AdminUserUpdateRequest;
use App\Http\Requests\Admin\StoreOrganizerRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\Etudiant;
use App\Models\User;
use App\Services\OrganizerActivationService;
use App\Services\StudentEmailVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminUserController extends Controller
{
    private const RELATIONS = ['etudiant', 'organisateur', 'administrateur', 'emailVerification', 'organizerActivation'];

    public function index(AdminUserIndexRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $query = User::query()->with(self::RELATIONS);

        if (! empty($filters['q'])) {
            $term = '%'.addcslashes($filters['q'], '%_\\').'%';
            $query->where(function ($search) use ($term) {
                $search->where('nom', 'like', $term)
                    ->orWhere('prenom', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhereRaw("CONCAT(prenom, ' ', nom) LIKE ?", [$term])
                    ->orWhereRaw("CONCAT(nom, ' ', prenom) LIKE ?", [$term]);
            });
        }

        if (! empty($filters['role'])) {
            $query->where('role', $filters['role']);
        }

        if (! empty($filters['statut'])) {
            $query->where('statut', $filters['statut']);
        }

        match ($filters['verification'] ?? null) {
            'verifie' => $query->where('role', 'etudiant')
                ->whereHas('emailVerification', fn ($q) => $q->whereNotNull('verified_at')),
            'en_attente' => $query->where('role', 'etudiant')
                ->whereHas('emailVerification', fn ($q) => $q->whereNull('verified_at')),
            'non_requise' => $query->where(fn ($q) => $q
                ->where('role', '!=', 'etudiant')
                ->orWhereDoesntHave('emailVerification')),
            default => null,
        };

        $users = $query
            ->orderByDesc('date_creation')
            ->orderByDesc('id_utilisateur')
            ->paginate((int) ($filters['per_page'] ?? 10))
            ->withQueryString();

        return response()->json([
            'data' => [
                'users' => AdminUserResource::collection($users->items())->resolve(),
                'meta' => [
                    'current_page' => $users->currentPage(),
                    'last_page' => $users->lastPage(),
                    'per_page' => $users->perPage(),
                    'total' => $users->total(),
                    'from' => $users->firstItem(),
                    'to' => $users->lastItem(),
                ],
            ],
        ]);
    }

    public function show(User $user): JsonResponse
    {
        $user->load(self::RELATIONS);

        return response()->json([
            'data' => ['user' => new AdminUserResource($user)],
        ]);
    }

    public function update(
        AdminUserUpdateRequest $request,
        User $user,
        StudentEmailVerificationService $verification
    ): JsonResponse {
        // Garde-fou explicite : aucun changement de rôle via le formulaire d'édition.
        if ($request->filled('role') && $request->input('role') !== $user->role) {
            throw ValidationException::withMessages([
                'role' => 'Le rôle ne peut pas être modifié depuis ce formulaire.',
            ]);
        }

        $data = $request->validated();
        $emailChanged = strtolower($user->email) !== strtolower($data['email']);

        DB::transaction(function () use ($user, $data, $emailChanged, $verification) {
            $user->nom = $data['nom'];
            $user->prenom = $data['prenom'];
            $user->email = strtolower($data['email']);
            $user->telephone = $data['telephone'] ?? null;
            $user->save();

            if ($user->isEtudiant()) {
                $etudiant = $user->etudiant ?? new Etudiant(['id_utilisateur' => $user->id_utilisateur]);
                $etudiant->id_utilisateur = $user->id_utilisateur;
                $etudiant->CNE = $data['CNE'];
                $etudiant->filiere = $data['filiere'] ?? null;
                $etudiant->niveau = $data['niveau'] ?? null;
                $etudiant->departement = $data['departement'] ?? null;
                $etudiant->save();

                if ($emailChanged) {
                    // Toute nouvelle adresse doit être revérifiée par OTP.
                    $verification->enroll($user);
                }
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

        $fresh = $user->fresh(self::RELATIONS);

        if ($fresh->isEtudiant() && $emailChanged) {
            $delivery = $verification->send($fresh);

            return response()->json([
                'message' => $delivery['mail_sent']
                    ? 'Utilisateur mis à jour. Un code de vérification a été envoyé à la nouvelle adresse.'
                    : 'Utilisateur mis à jour, mais l’envoi du code de vérification a échoué.',
                'data' => [
                    'user' => new AdminUserResource($fresh),
                    'verification_required' => true,
                    'mail_sent' => $delivery['mail_sent'],
                ],
            ]);
        }

        return response()->json([
            'message' => 'Les informations de l’utilisateur ont été mises à jour.',
            'data' => ['user' => new AdminUserResource($fresh)],
        ]);
    }

    public function activate(User $user): JsonResponse
    {
        $user = DB::transaction(function () use ($user) {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id_utilisateur);
            if ($locked->statut !== 'actif') {
                $locked->statut = 'actif';
                $locked->save();
            }

            return $locked;
        });

        return response()->json([
            'message' => 'Le compte a été activé. Toutes ses données sont conservées.',
            'data' => ['user' => new AdminUserResource($user->load(self::RELATIONS))],
        ]);
    }

    public function deactivate(Request $request, User $user): JsonResponse
    {
        if ((int) $user->id_utilisateur === (int) $request->user()->id_utilisateur) {
            throw ValidationException::withMessages([
                'user' => 'Vous ne pouvez pas désactiver votre propre compte administrateur.',
            ]);
        }

        $user = DB::transaction(function () use ($user) {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id_utilisateur);

            if ($locked->isAdministrateur() && $locked->statut === 'actif') {
                $activeAdmins = User::query()
                    ->where('role', 'administrateur')
                    ->where('statut', 'actif')
                    ->lockForUpdate()
                    ->count();

                if ($activeAdmins <= 1) {
                    throw ValidationException::withMessages([
                        'user' => 'Le dernier administrateur actif ne peut pas être désactivé.',
                    ]);
                }
            }

            $locked->statut = 'desactive';
            $locked->save();

            return $locked;
        });

        return response()->json([
            'message' => 'Le compte a été désactivé. L’utilisateur ne peut plus se connecter et ses données sont conservées.',
            'data' => ['user' => new AdminUserResource($user->load(self::RELATIONS))],
        ]);
    }

    public function storeOrganizer(StoreOrganizerRequest $request, OrganizerActivationService $service): JsonResponse
    {
        [$user, $delivery] = $service->create($request->validated());

        return response()->json([
            'message' => $delivery['mail_sent']
                ? 'Compte organisateur créé. Un lien d’activation a été envoyé par e-mail.'
                : 'Compte organisateur créé, mais l’envoi du lien d’activation a échoué. Vous pouvez le renvoyer.',
            'data' => [
                'user' => new AdminUserResource($user->load(self::RELATIONS)),
                'mail_sent' => $delivery['mail_sent'],
                'resend_after' => $delivery['resend_after'],
            ],
        ], 201);
    }

    public function resendActivation(User $user, OrganizerActivationService $service): JsonResponse
    {
        if (! $user->isOrganisateur()) {
            throw ValidationException::withMessages([
                'user' => 'Seul un compte organisateur peut recevoir une activation.',
            ]);
        }

        $delivery = $service->resend($user);
        $fresh = $user->fresh(self::RELATIONS);

        if (! $delivery['mail_sent']) {
            return response()->json([
                'message' => 'L’envoi du lien d’activation a échoué. Réessayez dans une minute.',
                'data' => [
                    'user' => new AdminUserResource($fresh),
                    'mail_sent' => false,
                    'resend_after' => $delivery['resend_after'],
                ],
            ], 503);
        }

        return response()->json([
            'message' => 'Un nouveau lien d’activation a été envoyé à l’organisateur.',
            'data' => [
                'user' => new AdminUserResource($fresh),
                'mail_sent' => true,
                'resend_after' => $delivery['resend_after'],
            ],
        ]);
    }
}
