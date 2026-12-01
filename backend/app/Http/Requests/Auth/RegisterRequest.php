<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:100'],
            'prenom' => ['required', 'string', 'max:100'],
            'email' => ['bail', 'required', 'string', 'email', 'max:190', 'regex:/^[^@]+@usms\.ac\.ma$/i', Rule::unique('UTILISATEUR', 'email')],
            'CNE' => ['required', 'string', 'max:30', Rule::unique('ETUDIANT', 'CNE')],
            'telephone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+().\s-]{6,30}$/'],
            'filiere' => ['required', 'string', 'max:150'],
            'niveau' => ['required', 'string', 'max:100'],
            'departement' => ['required', 'string', 'max:150'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function messages(): array
    {
        return [
            'nom.required' => 'Le nom est obligatoire.',
            'prenom.required' => 'Le prénom est obligatoire.',
            'email.required' => "L'adresse email est obligatoire.",
            'email.email' => "L'adresse email n'est pas valide.",
            'email.regex' => 'Veuillez utiliser votre adresse e-mail universitaire se terminant par @usms.ac.ma.',
            'email.unique' => 'Un compte utilise déjà cette adresse email.',
            'CNE.required' => 'Le CNE est obligatoire.',
            'CNE.unique' => 'Ce CNE est déjà associé à un compte étudiant.',
            'telephone.regex' => 'Le numéro de téléphone ne respecte pas le format attendu.',
            'filiere.required' => 'La filière est obligatoire.',
            'niveau.required' => 'Le niveau est obligatoire.',
            'departement.required' => 'Le département est obligatoire.',
            'password.required' => 'Le mot de passe est obligatoire.',
            'password.min' => 'Le mot de passe doit contenir au moins 8 caractères.',
            'password.confirmed' => 'La confirmation du mot de passe ne correspond pas.',
        ];
    }

    public function attributes(): array
    {
        return [
            'CNE' => 'CNE',
            'password' => 'mot de passe',
        ];
    }
}
