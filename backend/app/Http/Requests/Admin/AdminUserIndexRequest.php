<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AdminUserIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdministrateur() === true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('q'))) {
            $this->merge(['q' => trim($this->input('q'))]);
        }
    }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::in(['etudiant', 'organisateur', 'administrateur'])],
            'statut' => ['nullable', Rule::in(['actif', 'desactive'])],
            'verification' => ['nullable', Rule::in(['verifie', 'en_attente', 'non_requise'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ];
    }

    public function messages(): array
    {
        return [
            'q.max' => 'La recherche ne doit pas dépasser 100 caractères.',
            'role.in' => 'Le rôle sélectionné est invalide.',
            'statut.in' => 'Le statut sélectionné est invalide.',
            'verification.in' => 'Le statut de vérification sélectionné est invalide.',
            'per_page.min' => 'La taille de page minimale est de 5 utilisateurs.',
            'per_page.max' => 'La taille de page maximale est de 50 utilisateurs.',
        ];
    }
}
