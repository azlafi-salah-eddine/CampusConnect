<?php

namespace App\Http\Resources;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ActivityResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id_activite' => $this->id_activite,
            'type_activite' => $this->type_activite,
            'description' => $this->description,
            'date_activite' => Carbon::parse($this->date_activite, 'UTC')->toIso8601String(),
            'statut' => $this->statut,
        ];
    }
}
