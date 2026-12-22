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
        ];

        if ($target->isEtudiant()) {
            $rules['email'][] = 'regex:/^[^@]+@usms\.ac\.ma$/i';
            $rules['id_filiere'] = ['sometimes', 'required', 'integer', Rule::exists('FILIERE', 'id_filiere')->where(fn ($query) => $query->where('active', true)->orWhere('id_filiere', $target->etudiant?->id_filiere))];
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
        ];
    }

    public function attributes(): array
    {
        return [
        ];
    }
}
