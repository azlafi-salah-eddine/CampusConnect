<?php

namespace App\Http\Requests;

use App\Models\Evenement;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Validator;

class EventRequest extends ModuleRequest
{
    public function authorize(): bool
    {
        $event = $this->route('evenement');

        return $event ? $this->user()->can('update', $event) : $this->user()->can('create', Evenement::class);
    }

    public function rules(): array
    {
        return [
            'titre' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:15000'],
            'date_debut' => ['required', 'date_format:Y-m-d'],
            'date_fin' => ['required', 'date_format:Y-m-d', 'after_or_equal:date_debut'],
            'heure_debut' => ['required', 'date_format:H:i'],
            'heure_fin' => ['required', 'date_format:H:i'],
            'lieu' => ['required', 'string', 'max:255'],
            'capacite_maximale' => ['required', 'integer', 'min:1', 'max:100000'],
            'statut' => ['required', 'in:brouillon,publie,annule,termine'],
            'id_club' => ['nullable', 'integer', 'exists:CLUB,id_club'],
            'id_categorie' => ['prohibited'],
            'date_limite_inscription' => ['nullable', 'date'],
            'id_createur' => ['prohibited'],
            'images' => ['sometimes', 'array', 'max:6'],
            'images.*' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=8000,max_height=8000'],
            'remove_images' => ['sometimes', 'array', 'max:6'],
            'remove_images.*' => ['required', 'string', 'distinct', 'regex:/^[a-zA-Z0-9]+\.(jpg|jpeg|png|webp)$/'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            $files = $this->file('images', []);
            if (is_array($files) && collect($files)->sum(fn ($file) => $file instanceof UploadedFile && $file->isValid() ? $file->getSize() : 0) > 6 * 1024 * 1024) {
                $validator->errors()->add('images', 'La taille totale des images envoyées ne doit pas dépasser 6 Mo.');
            }
        }];
    }

    public function messages(): array
    {
        return array_merge(parent::messages(), [
            'images.max' => 'Un envoi peut contenir au maximum 6 images.',
            'images.*.image' => 'Le fichier doit être une image valide.',
            'images.*.mimes' => 'Seuls les formats JPG, PNG et WEBP sont autorisés.',
            'images.*.extensions' => 'L’extension du fichier doit être JPG, JPEG, PNG ou WEBP.',
            'images.*.max' => 'Chaque image doit peser au maximum 2 Mo.',
            'images.*.dimensions' => 'Les dimensions d’une image ne doivent pas dépasser 8 000 × 8 000 pixels.',
            'images.*.uploaded' => 'Le transfert de l’image a échoué. Vérifiez la limite de 2 Mo par image.',
        ]);
    }
}
