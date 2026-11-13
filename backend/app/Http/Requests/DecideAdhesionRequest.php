<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DecideAdhesionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'statut' => ['required', 'string', Rule::in(['acceptee', 'refusee'])],
        ];
    }

    public function messages(): array
    {
        return [
            'statut.required' => 'La décision est obligatoire.',
            'statut.in' => 'La décision doit être « acceptee » ou « refusee ».',
        ];
    }
}
