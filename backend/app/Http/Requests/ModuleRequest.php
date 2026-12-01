<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class ModuleRequest extends FormRequest
{
    protected function failedValidation(Validator $validator): never
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Certaines informations sont invalides.',
            'errors' => $validator->errors(),
        ], 422));
    }

    public function authorize(): bool
    {
        return $this->user()?->isActif() ?? false;
    }

    public function messages(): array
    {
        return [
            'required' => 'Le champ :attribute est obligatoire.',
            'required_with' => 'Le champ :attribute doit être renseigné avec :values.',
            'string' => 'Le champ :attribute doit être un texte.',
            'integer' => 'Le champ :attribute doit être un entier.',
            'boolean' => 'Le champ :attribute doit être vrai ou faux.',
            'max' => 'Le champ :attribute dépasse la limite autorisée (:max).',
            'min' => 'Le champ :attribute doit être supérieur ou égal à :min.',
            'date' => 'Le champ :attribute doit être une date valide.',
            'date_format' => 'Le champ :attribute doit respecter le format :format.',
            'after' => 'Le champ :attribute doit être postérieur à :date.',
            'after_or_equal' => 'Le champ :attribute doit être postérieur ou égal à :date.',
            'before_or_equal' => 'Le champ :attribute doit être antérieur ou égal à :date.',
            'exists' => 'La valeur sélectionnée pour :attribute est introuvable.',
            'in' => 'La valeur sélectionnée pour :attribute est invalide.',
            'prohibited' => 'Le champ :attribute ne peut pas être modifié.',
            'file' => 'Le fichier transmis est invalide.',
            'mimes' => 'Le type du fichier :attribute n’est pas autorisé.',
        ];
    }
}
