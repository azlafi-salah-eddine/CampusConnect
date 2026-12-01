<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicClubResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id_club' => $this->id_club,
            'nom' => $this->nom,
            'description' => $this->description,
            'logo_url' => $this->logo_url,
            'date_creation' => $this->date_creation?->toDateString(),
            'membres_count' => (int) $this->membres_count,
        ];
    }
}
