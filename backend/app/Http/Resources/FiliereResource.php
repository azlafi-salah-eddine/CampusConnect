<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FiliereResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_filiere' => $this->id_filiere,
            'nom' => $this->nom,
            'active' => $this->active,
            'etudiants_count' => $this->whenCounted('etudiants'),
        ];
    }
}
