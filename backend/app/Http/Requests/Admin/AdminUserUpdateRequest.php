<?php

namespace App\Http\Requests\Admin;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AdminUserUpdateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdministrateur() === true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
    }

    public function rules(): array
    {
        /** @var User|null $target */
        $target = $this->route('user');

        if (! $target instanceof User) {
            return [];
        }

        $rules = [
            'nom' => ['required', 'string', 'max:100'],
            'prenom' => ['required', 'string', 'max:100'],
            'email' => [
                'bail', 'required', 'string', 'email', 'max:190',
                Rule::unique('UTILISATEUR', 'email')->ignore($target->id_utilisateur, 'id_utilisateur'),
            ],
            'telephone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+().\s-]{6,30}$/'],
        ];

        if ($target->isEtudiant()) {
            $rules['email'][] = 'regex:/^[^@]+@usms\.ac\.ma$/i';
            $rules['CNE'] = [
                'required', 'string', 'max:30',
                Rule::unique('ETUDIANT', 'CNE')->ignore($target->id_utilisateur, 'id_utilisateur'),
            ];
            $rules['filiere'] = ['nullable', 'string', 'max:150'];
            $rules['niveau'] = ['nullable', 'string', 'max:100'];
            $rules['departement'] = ['nullable', 'string', 'max:150'];
        }

        if ($target->isOrganisateur()) {
            $rules['fonction'] = ['nullable', 'string', 'max:150'];
            $rules['organisme'] = ['nullable', 'string', 'max:150'];
        }

        if ($target->isAdministrateur()) {
            $rules['niveau_acces'] = ['nullable', 'string', 'max:100'];
        }

        // Le rôle, le statut et le mot de passe ne sont jamais modifiables ici.
        return $rules;
    }

    public function messages(): array
    {
        return [
            'nom.required' => 'Le nom est obligatoire.',
            'prenom.required' => 'Le prénom est obligatoire.',
            'email.required' => 'L’adresse e-mail est obligatoire.',
            'email.email' => 'L’adresse e-mail n’est pas valide.',
            'email.unique' => 'Un autre compte utilise déjà cette adresse e-mail.',
            'email.regex' => 'Un étudiant doit conserver une adresse universitaire en @usms.ac.ma.',
            'telephone.regex' => 'Le numéro de téléphone ne respecte pas le format attendu.',
            'CNE.required' => 'Le CNE est obligatoire pour un étudiant.',
            'CNE.unique' => 'Ce CNE est déjà associé à un autre compte étudiant.',
        ];
    }

    public function attributes(): array
    {
        return [
            'CNE' => 'CNE',
        ];
    }
}
