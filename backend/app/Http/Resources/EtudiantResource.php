<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EtudiantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $interests = $this->interests->pluck('interest')->values()->all();

        return [
            'filiere' => $this->filiere,
            'id_filiere' => $this->id_filiere,
            'filiere_active' => $this->filiereUniversitaire?->active,
            'interests' => $interests,
            'interests_completed' => $this->interests_completed_at !== null,
            'needs_interests_prompt' => $this->interests_completed_at === null,
        ];
    }
}
