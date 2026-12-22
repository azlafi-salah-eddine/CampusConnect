<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\StudentInterestRequest;
use App\Http\Resources\UserResource;
use App\Models\Etudiant;
use App\Models\StudentInterest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StudentInterestController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $etudiant = $this->student($request->user());

        return response()->json([
            'data' => [
                'available' => $this->options(),
                'selected' => $this->selected($etudiant),
                'completed' => $etudiant->interests_completed_at !== null,
            ],
        ]);
    }

    public function update(StudentInterestRequest $request): JsonResponse
    {
        $user = $request->user();
        $values = array_values(array_unique($request->validated('interests', [])));

        DB::transaction(function () use ($user, $values) {
            $etudiant = Etudiant::query()->lockForUpdate()->findOrFail($user->id_utilisateur);

            StudentInterest::query()->where('id_utilisateur', $etudiant->id_utilisateur)->delete();
            foreach ($values as $value) {
                StudentInterest::query()->create([
                    'id_utilisateur' => $etudiant->id_utilisateur,
                    'interest' => $value,
                ]);
            }

            if ($etudiant->interests_completed_at === null) {
                $etudiant->interests_completed_at = now();
                $etudiant->save();
            }
        });

        return response()->json([
            'message' => 'Vos centres d’intérêt ont été enregistrés.',
            'data' => $this->payload($user, $values),
        ]);
    }

    public function skip(Request $request): JsonResponse
    {
        $user = $request->user();

        DB::transaction(function () use ($user) {
            $etudiant = Etudiant::query()->lockForUpdate()->findOrFail($user->id_utilisateur);

            if ($etudiant->interests_completed_at === null) {
                $etudiant->interests_completed_at = now();
                $etudiant->save();
            }
        });

        return response()->json([
            'message' => 'Vous pourrez renseigner vos centres d’intérêt plus tard depuis votre profil.',
            'data' => $this->payload($user, $this->selected($this->student($user))),
        ]);
    }

    private function student(User $user): Etudiant
    {
        $etudiant = Etudiant::query()->find($user->id_utilisateur);

        if (! $etudiant) {
            throw ValidationException::withMessages([
                'interests' => 'Profil étudiant introuvable.',
            ]);
        }

        return $etudiant;
    }

    /** @return list<string> */
    private function selected(Etudiant $etudiant): array
    {
        return $etudiant->interests()->pluck('interest')->values()->all();
    }

    /** @return list<array{value: string, label: string}> */
    private function options(): array
    {
        return collect(config('edulink.interests', []))
            ->map(fn (string $label, string $value) => ['value' => $value, 'label' => $label])
            ->values()
            ->all();
    }

    private function payload(User $user, array $values): array
    {
        $fresh = $user->fresh()->load(['etudiant.interests', 'organisateur', 'administrateur']);

        return [
            'user' => new UserResource($fresh),
            'available' => $this->options(),
            'selected' => array_values($values),
            'completed' => true,
        ];
    }
}
