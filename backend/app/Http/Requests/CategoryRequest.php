<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class CategoryRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActif() && $this->user()->isAdministrateur();
    }

    public function rules(): array
    {
        return [
            'nom_categorie' => [
                'required',
                'string',
                'max:150',
                Rule::unique('CATEGORIE', 'nom_categorie')->ignore($this->route('categorie')?->getKey(), 'id_categorie'),
            ],
            'description' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
