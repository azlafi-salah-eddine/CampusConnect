<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Resources\ActivityResource;
use App\Models\Etudiant;
use App\Services\ActivityHistoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ActivityHistoryController extends Controller
{
    public function index(ListRequest $request, ActivityHistoryService $service): JsonResponse
    {
        $query = $service->query($request->user()->getKey())
            ->when($request->filled('q'), fn ($query) => $query->where('description', 'like', '%'.$request->input('q').'%'))
            ->when($request->filled('statut'), fn ($query) => $query->where('statut', $request->input('statut')));

        return ActivityResource::collection($query->orderByDesc('date_activite')->orderByDesc('id_activite')->paginate($request->pageSize()))->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function sharing(Request $request): JsonResponse
    {
        return $this->sharingResponse(Etudiant::find($request->user()->getKey()));
    }

    public function updateSharing(Request $request): JsonResponse
    {
        $data = $request->validate(['actif' => ['required', 'boolean']]);
        $student = DB::transaction(function () use ($request, $data): Etudiant {
            $student = Etudiant::whereKey($request->user()->getKey())->lockForUpdate()->firstOrFail();
            if ($data['actif'] && ! $student->historique_partage_hash) {
                $token = Str::random(64);
                $student->historique_partage_token = $token;
                $student->historique_partage_hash = hash('sha256', $token);
            } elseif (! $data['actif']) {
                $student->historique_partage_token = null;
                $student->historique_partage_hash = null;
            }
            $student->save();

            return $student;
        });

        return $this->sharingResponse($student);
    }

    public function publicHistory(Request $request, string $token, ActivityHistoryService $service): JsonResponse
    {
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1'], 'per_page' => ['sometimes', 'integer', 'in:10,20,25,50,100']]);
        $student = Etudiant::with('utilisateur')->where('historique_partage_hash', hash('sha256', $token))->firstOrFail();
        $user = $student->utilisateur;
        abort_unless($user?->isActif() && $user->isEtudiant() && ! $user->needsEmailVerification(), 404);
        $activities = $service->query($student->getKey(), true)
            ->orderByDesc('date_activite')->orderByDesc('id_activite')->paginate($filters['per_page'] ?? 20);

        return ActivityResource::collection($activities)->additional(['etudiant' => ['nom_complet' => $user->nom_complet]])->response()
            ->withHeaders(['Cache-Control' => 'private, no-store', 'X-Robots-Tag' => 'noindex, nofollow', 'Referrer-Policy' => 'no-referrer']);
    }

    private function sharingResponse(?Etudiant $student): JsonResponse
    {
        abort_unless($student, 403);
        $token = $student->historique_partage_token;

        return response()->json(['data' => [
            'actif' => $student->historique_partage_hash !== null,
            'url' => $token ? rtrim(config('edulink.frontend_url'), '/').'/historique-partage/'.$token : null,
        ]])->header('Cache-Control', 'private, no-store');
    }
}
