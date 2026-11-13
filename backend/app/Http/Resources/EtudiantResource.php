<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EtudiantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'CNE' => $this->CNE,
            'filiere' => $this->filiere,
            'niveau' => $this->niveau,
            'departement' => $this->departement,
        ];
    }
}
