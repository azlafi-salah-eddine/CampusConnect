<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreDesignationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdministrateur() ?? false;
    }

    public function rules(): array
    {
        return [
            'id_etudiant' => ['required', 'integer', 'exists:ETUDIANT,id_utilisateur'],
        ];
    }

    public function messages(): array
    {
        return [
            'id_etudiant.required' => "L'étudiant à désigner est obligatoire.",
            'id_etudiant.exists' => "L'étudiant sélectionné est introuvable.",
        ];
    }
}
