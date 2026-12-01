<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $url = match (true) {
            $this->id_evenement !== null => '/evenements/'.$this->id_evenement,
            $this->id_reservation !== null => '/reservations',
            $this->type_notification === 'decision_reservation' => '/reservations',
            $this->id_adhesion !== null => '/adhesions',
            $this->id_message !== null => '/messages?contact='.($this->message?->id_expediteur ?? ''),
            default => null,
        };

        return [
            'id_notification' => $this->id_notification, 'titre' => $this->titre, 'contenu' => $this->contenu,
            'type_notification' => $this->type_notification, 'statut_lecture' => $this->statut_lecture,
            'date_creation' => $this->date_creation?->toIso8601String(), 'url' => $url,
        ];
    }
}
