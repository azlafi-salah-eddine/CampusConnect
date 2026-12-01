<?php

namespace App\Http\Requests;

use App\Models\Evenement;

class EventRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        $event = $this->route('evenement');

        return $event ? $this->user()->can('update', $event) : $this->user()->can('create', Evenement::class);
    }

    public function rules(): array
    {
        return [
            'titre' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:15000'],
            'date_debut' => ['required', 'date_format:Y-m-d'],
            'date_fin' => ['required', 'date_format:Y-m-d', 'after_or_equal:date_debut'],
            'heure_debut' => ['required', 'date_format:H:i'],
            'heure_fin' => ['required', 'date_format:H:i'],
            'lieu' => ['required', 'string', 'max:255'],
            'capacite_maximale' => ['required', 'integer', 'min:1', 'max:100000'],
            'statut' => ['required', 'in:brouillon,publie,annule,termine'],
            'id_club' => ['nullable', 'integer', 'exists:CLUB,id_club'],
            'id_categorie' => ['prohibited'],
            'date_limite_inscription' => ['nullable', 'date'],
            'id_createur' => ['prohibited'],
        ];
    }
}
