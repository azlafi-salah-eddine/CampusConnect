<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\FiliereRequest;
use App\Http\Requests\ListRequest;
use App\Http\Resources\FiliereResource;
use App\Models\Filiere;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class FiliereController extends Controller
{
    public function available(): AnonymousResourceCollection
    {
        return FiliereResource::collection(Filiere::where('active', true)->orderBy('nom')->get());
    }

    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $query = Filiere::withCount('etudiants')->orderBy('nom');
        if ($request->filled('q')) {
            $query->where('nom', 'like', '%'.$request->input('q').'%');
        }

        return FiliereResource::collection($query->paginate($request->pageSize()));
    }

    public function store(FiliereRequest $request): FiliereResource
    {
        return new FiliereResource(Filiere::create($request->validated())->loadCount('etudiants'));
    }

    public function update(FiliereRequest $request, Filiere $filiere): FiliereResource
    {
        $item = DB::transaction(function () use ($request, $filiere) {
            $item = Filiere::query()->lockForUpdate()->findOrFail($filiere->getKey());
            $item->update($request->validated());

            return $item;
        });

        return new FiliereResource($item->loadCount('etudiants'));
    }

    public function destroy(Filiere $filiere): JsonResponse
    {
        DB::transaction(function () use ($filiere) {
            Filiere::query()->lockForUpdate()->findOrFail($filiere->getKey())->update(['active' => false]);
        });

        return response()->json(['message' => 'Filière désactivée. Les étudiants associés et leurs données sont conservés.']);
    }
}
