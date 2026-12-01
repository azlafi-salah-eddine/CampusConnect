<?php

namespace App\Http\Requests;

class RegistrationRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isEtudiant() ?? false;
    }

    public function rules(): array
    {
        return ['id_etudiant' => ['prohibited'], 'statut_presence' => ['prohibited'], 'id_confirme_par' => ['prohibited']];
    }
}
