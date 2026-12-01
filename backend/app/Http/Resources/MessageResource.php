<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_message' => $this->id_message, 'contenu' => $this->contenu, 'date_envoi' => $this->date_envoi?->toIso8601String(),
            'statut_lecture' => $this->statut_lecture, 'id_expediteur' => $this->id_expediteur, 'id_destinataire' => $this->id_destinataire,
        ];
    }
}
