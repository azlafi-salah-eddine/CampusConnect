<?php

namespace App\Http\Requests;

class ReservationRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActif() && ! $this->user()->isAdministrateur();
    }

    public function rules(): array
    {
        return [
            'id_materiel' => ['required', 'integer', 'exists:MATERIEL,id_materiel'],
            'date_debut' => ['required', 'date', 'after:now'],
            'date_fin' => ['required', 'date', 'after:date_debut'],
            'quantite' => ['required', 'integer', 'min:1', 'max:100000'],
            'id_utilisateur' => ['prohibited'], 'statut' => ['prohibited'],
        ];
    }
}
