<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FiliereRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdministrateur() === true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('nom'))) {
            $this->merge(['nom' => trim($this->input('nom'))]);
        }
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:150', Rule::unique('FILIERE', 'nom')->ignore($this->route('filiere')?->getKey(), 'id_filiere')],
            'active' => ['required', 'boolean'],
        ];
    }
}
