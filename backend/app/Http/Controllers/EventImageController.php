<?php

namespace App\Http\Controllers;

use App\Models\Evenement;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class EventImageController extends Controller
{
    public function show(Evenement $evenement, string $image): BinaryFileResponse
    {
        $user = Auth::guard('sanctum')->user();
        $public = $evenement->statut === 'publie' && ($evenement->id_club === null || $evenement->club?->isActif());
        abort_unless($public || ($user && ! $user->needsEmailVerification() && ! $user->needsOrganizerActivation() && $user->can('view', $evenement)), 404);
        $path = collect($evenement->images ?? [])->first(fn (string $path): bool => basename($path) === $image);
        abort_unless($path && preg_match('~^events/[a-zA-Z0-9]+\.(jpg|jpeg|png|webp)$~', $path), 404);
        $absolute = Storage::disk('local')->path($path);
        abort_unless(is_file($absolute), 404);

        return response()->file($absolute, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'",
        ]);
    }
}
