<?php

use App\Http\Controllers\API\AdhesionController;
use App\Http\Controllers\API\AuthController;
use App\Http\Controllers\API\ClubController;
use App\Http\Controllers\API\DashboardController;
use App\Http\Controllers\API\DesignationResponsableController;
use App\Http\Controllers\API\ProfileController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API EduLink - Sprint 1
|--------------------------------------------------------------------------
|
| Authentification SPA par cookies de session (Laravel Sanctum).
| Toutes les routes protégées renvoient un JSON 401 sans session valide.
|
*/

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [ProfileController::class, 'show']);
    // PUT pour le JSON, POST pour le téléversement multipart de la photo.
    Route::match(['put', 'post'], '/profile', [ProfileController::class, 'update']);

    Route::get('/dashboard/student', [DashboardController::class, 'student'])->middleware('role:etudiant');
    Route::get('/dashboard/organizer', [DashboardController::class, 'organizer'])->middleware('role:organisateur');
    Route::get('/dashboard/admin', [DashboardController::class, 'admin'])->middleware('role:administrateur');

    Route::get('/clubs', [ClubController::class, 'index']);
    Route::get('/clubs/{club}', [ClubController::class, 'show']);

    Route::middleware('role:administrateur')->group(function () {
        Route::post('/clubs', [ClubController::class, 'store']);
        // PUT pour le JSON, POST pour le formulaire multipart (logo).
        Route::match(['put', 'post'], '/clubs/{club}', [ClubController::class, 'update']);
        Route::post('/clubs/{club}/archive', [ClubController::class, 'archive']);

        Route::get('/clubs/{club}/designation', [DesignationResponsableController::class, 'show']);
        Route::post('/clubs/{club}/designation', [DesignationResponsableController::class, 'store']);
        Route::post('/designations/{designation}/terminate', [DesignationResponsableController::class, 'terminate']);
    });

    Route::middleware('role:etudiant')->group(function () {
        Route::get('/adhesions', [AdhesionController::class, 'mine']);
        Route::get('/adhesions/managed-clubs', [AdhesionController::class, 'managedClubs']);
        Route::post('/clubs/{club}/adhesions', [AdhesionController::class, 'store']);
        Route::post('/adhesions/{adhesion}/leave', [AdhesionController::class, 'leave']);
    });

    // Le responsable actif du club ou l'administrateur (phase initiale) :
    // l'autorisation fine est vérifiée par les policies.
    Route::get('/clubs/{club}/adhesions', [AdhesionController::class, 'clubAdhesions']);
    Route::post('/adhesions/{adhesion}/decision', [AdhesionController::class, 'decide']);
});
