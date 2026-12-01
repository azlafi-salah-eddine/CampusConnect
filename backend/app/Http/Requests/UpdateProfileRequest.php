<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
    }

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $user = $this->user();

        $rules = [
            'nom' => ['required', 'string', 'max:100'],
            'prenom' => ['required', 'string', 'max:100'],
            'email' => [
                'required', 'string', 'email', 'max:190',
                Rule::unique('UTILISATEUR', 'email')->ignore($user->id_utilisateur, 'id_utilisateur'),
            ],
            'telephone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+().\s-]{6,30}$/'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_photo' => ['sometimes', 'boolean'],
            'current_password' => ['nullable', 'required_with:password', 'string'],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ];

        if ($user->isEtudiant()) {
            if ($this->input('email') !== strtolower($user->email)) {
                $rules['email'][] = 'regex:/^[^@]+@usms\.ac\.ma$/i';
                $rules['current_password'] = ['required', 'string'];
            }
            $rules['CNE'] = [
                'required', 'string', 'max:30',
                Rule::unique('ETUDIANT', 'CNE')->ignore($user->id_utilisateur, 'id_utilisateur'),
            ];
            $rules['filiere'] = ['nullable', 'string', 'max:150'];
            $rules['niveau'] = ['nullable', 'string', 'max:100'];
            $rules['departement'] = ['nullable', 'string', 'max:150'];
        }

        if ($user->isOrganisateur()) {
            $rules['fonction'] = ['nullable', 'string', 'max:150'];
            $rules['organisme'] = ['nullable', 'string', 'max:150'];
        }

        if ($user->isAdministrateur()) {
            $rules['niveau_acces'] = ['nullable', 'string', 'max:100'];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'nom.required' => 'Le nom est obligatoire.',
            'prenom.required' => 'Le prénom est obligatoire.',
            'email.required' => "L'adresse email est obligatoire.",
            'email.email' => "L'adresse email n'est pas valide.",
            'email.unique' => 'Un autre compte utilise déjà cette adresse email.',
            'email.regex' => 'Veuillez utiliser votre adresse e-mail universitaire se terminant par @usms.ac.ma.',
            'current_password.required' => 'Le mot de passe actuel est obligatoire pour changer votre adresse universitaire.',
            'telephone.regex' => 'Le numéro de téléphone ne respecte pas le format attendu.',
            'photo.image' => 'La photo doit être une image valide.',
            'photo.mimes' => 'La photo doit être au format JPG, PNG ou WEBP.',
            'photo.max' => 'La photo ne doit pas dépasser 2 Mo.',
            'CNE.required' => 'Le CNE est obligatoire.',
            'CNE.unique' => 'Ce CNE est déjà associé à un autre compte étudiant.',
            'current_password.required_with' => 'Le mot de passe actuel est obligatoire pour changer de mot de passe.',
            'password.min' => 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
            'password.confirmed' => 'La confirmation du nouveau mot de passe ne correspond pas.',
        ];
    }

    public function attributes(): array
    {
        return [
            'CNE' => 'CNE',
            'password' => 'nouveau mot de passe',
            'current_password' => 'mot de passe actuel',
        ];
    }
}
