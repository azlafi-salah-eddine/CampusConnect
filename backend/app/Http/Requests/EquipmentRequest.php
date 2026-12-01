<?php

namespace App\Http\Requests;

class EquipmentRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdministrateur() ?? false;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:5000'],
            'quantite_totale' => ['required', 'integer', 'min:0', 'max:100000'],
            'etat' => ['required', 'in:disponible,maintenance,hors_service'],
            'id_categorie' => ['required', 'integer', 'exists:CATEGORIE,id_categorie'],
        ];
    }
}
