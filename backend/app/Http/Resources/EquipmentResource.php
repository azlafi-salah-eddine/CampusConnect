<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EquipmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_materiel' => $this->id_materiel, 'nom' => $this->nom, 'description' => $this->description,
            'etat' => $this->etat, 'quantite_totale' => $this->quantite_totale, 'id_categorie' => $this->id_categorie,
            'categorie' => $this->whenLoaded('categorie', fn () => ['id_categorie' => $this->categorie->id_categorie, 'nom_categorie' => $this->categorie->nom_categorie]),
            'quantite_disponible' => $this->etat === 'disponible' ? max(0, $this->quantite_totale - (int) ($this->quantite_reservee ?? 0) - (int) ($this->quantite_demandee ?? 0)) : 0,
            'permissions' => ['gerer' => $request->user()->can('update', $this->resource), 'reserver' => ! $request->user()->isAdministrateur()],
        ];
    }
}
