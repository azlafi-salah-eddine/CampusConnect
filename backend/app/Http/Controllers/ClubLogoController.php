<?php

namespace App\Http\Controllers;

use App\Models\Club;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ClubLogoController extends Controller
{
    /**
     * Sert publiquement le logo d'un club depuis storage/app/public/clubs.
     * Cette route évite toute dépendance au lien symbolique public/storage.
     */
    public function show(Club $club): BinaryFileResponse
    {
        abort_unless(
            $club->logo && str_starts_with($club->logo, 'clubs/'),
            404,
            'Ce club n’a pas de logo.'
        );

        $path = Storage::disk('public')->path($club->logo);

        abort_unless(is_file($path), 404, 'Logo introuvable.');

        return response()->file($path, [
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
