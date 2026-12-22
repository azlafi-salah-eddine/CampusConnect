<?php

use App\Http\Controllers\API\ActivityHistoryController;
use App\Http\Controllers\API\AdhesionController;
use App\Http\Controllers\API\AdminUserController;
use App\Http\Controllers\API\AuthController;
use App\Http\Controllers\API\ClubController;
use App\Http\Controllers\API\DashboardController;
use App\Http\Controllers\API\DesignationResponsableController;
use App\Http\Controllers\API\EmailVerificationController;
use App\Http\Controllers\API\FiliereController;
use App\Http\Controllers\API\OrganizerActivationController;
use App\Http\Controllers\API\OrganizerRegistrationController;
use App\Http\Controllers\API\PasswordResetController;
use App\Http\Controllers\API\ProfileController;
use App\Http\Controllers\API\PublicCampusController;
use App\Http\Controllers\API\StudentInterestController;
use App\Http\Controllers\EventImageController;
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

Route::get('/events/{evenement}/images/{image}', [EventImageController::class, 'show'])
    ->whereNumber('evenement')->where('image', '[a-zA-Z0-9]+\.(jpg|jpeg|png|webp)')->name('events.images.show')->middleware('throttle:120,1');
Route::get('/public/activity-history/{token}', [ActivityHistoryController::class, 'publicHistory'])
    ->where('token', '[a-zA-Z0-9]{64}')->middleware('throttle:30,1');

Route::prefix('public')->name('public.')->middleware('throttle:120,1')
    ->controller(PublicCampusController::class)->group(function () {
        Route::get('/statistics', 'statistics')->name('statistics');
        Route::get('/clubs', 'clubs')->name('clubs.index');
        Route::get('/clubs/{club}', 'club')->whereNumber('club')->name('clubs.show');
        Route::get('/events', 'events')->name('events.index');
        Route::get('/events/{event}', 'event')->whereNumber('event')->name('events.show');
    });

Route::get('/public/filieres', [FiliereController::class, 'available'])->middleware('throttle:120,1');

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:registration');
    Route::post('/register-organizer', [OrganizerRegistrationController::class, 'register'])
        ->middleware('throttle:registration');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/verify-email', [EmailVerificationController::class, 'verify'])
        ->name('auth.verify-email')->middleware('throttle:otp-verify');
    Route::post('/resend-otp', [EmailVerificationController::class, 'resend'])
        ->middleware('throttle:otp-resend');

    // Récupération de mot de passe étudiant (mécanisme OTP distinct).
    Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])
        ->middleware('throttle:password-reset');
    Route::post('/verify-reset-otp', [PasswordResetController::class, 'verify'])
        ->middleware('throttle:password-reset-verify');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])
        ->middleware('throttle:password-reset-submit');

    // Activation d'un compte organisateur via le lien reçu par e-mail.
    Route::post('/organizer-activation/check', [OrganizerActivationController::class, 'check'])
        ->middleware('throttle:organizer-activation');
    Route::post('/activate-organizer', [OrganizerActivationController::class, 'activate'])
        ->middleware('throttle:organizer-activation');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me'])
            ->middleware(['student.verified', 'organizer.activated']);
    });
});

Route::middleware(['auth:sanctum', 'role', 'student.verified', 'organizer.activated'])->group(function () {
    require __DIR__.'/sprint2.php';
    Route::get('/profile', [ProfileController::class, 'show']);
    // PUT pour le JSON, POST pour le téléversement multipart de la photo.
    Route::match(['put', 'post'], '/profile', [ProfileController::class, 'update']);

    Route::get('/dashboard/student', [DashboardController::class, 'student'])->middleware('role:etudiant');
    Route::get('/dashboard/organizer', [DashboardController::class, 'organizer'])->middleware('role:organisateur');
    Route::get('/dashboard/admin', [DashboardController::class, 'admin'])->middleware('role:administrateur');

    Route::get('/clubs', [ClubController::class, 'index']);
    Route::get('/clubs/{club}', [ClubController::class, 'show']);

    Route::middleware('role:administrateur')->group(function () {
        Route::apiResource('/admin/filieres', FiliereController::class)->except('show');

        // Gestion des utilisateurs — réservée aux administrateurs.
        Route::get('/admin/users', [AdminUserController::class, 'index']);
        Route::post('/admin/users/organisateurs', [AdminUserController::class, 'storeOrganizer']);
        Route::get('/admin/users/{user}', [AdminUserController::class, 'show'])->whereNumber('user');
        Route::match(['put', 'patch'], '/admin/users/{user}', [AdminUserController::class, 'update'])->whereNumber('user');
        Route::post('/admin/users/{user}/activate', [AdminUserController::class, 'activate'])->whereNumber('user');
        Route::post('/admin/users/{user}/deactivate', [AdminUserController::class, 'deactivate'])->whereNumber('user');
        Route::post('/admin/users/{user}/activation-email', [AdminUserController::class, 'resendActivation'])->whereNumber('user');

        // Demandes d'inscription organisateur (auto-inscription) — validation administrateur.
        Route::get('/admin/organizer-requests', [OrganizerRegistrationController::class, 'index']);
        Route::get('/admin/organizer-requests/{organizerRequest}', [OrganizerRegistrationController::class, 'show'])->whereNumber('organizerRequest');
        Route::post('/admin/organizer-requests/{organizerRequest}/approve', [OrganizerRegistrationController::class, 'approve'])->whereNumber('organizerRequest');
        Route::post('/admin/organizer-requests/{organizerRequest}/reject', [OrganizerRegistrationController::class, 'reject'])->whereNumber('organizerRequest');

        Route::post('/clubs', [ClubController::class, 'store']);
        // PUT pour le JSON, POST pour le formulaire multipart (logo).
        Route::match(['put', 'post'], '/clubs/{club}', [ClubController::class, 'update']);
        Route::post('/clubs/{club}/archive', [ClubController::class, 'archive']);

        Route::get('/clubs/{club}/designation', [DesignationResponsableController::class, 'show']);
        Route::post('/clubs/{club}/designation', [DesignationResponsableController::class, 'store']);
        Route::post('/designations/{designation}/terminate', [DesignationResponsableController::class, 'terminate']);
    });

    Route::middleware('role:etudiant')->group(function () {
        // Centres d'intérêt : onboarding unique après vérification et mise à jour depuis le profil.
        Route::get('/student/interests', [StudentInterestController::class, 'index']);
        Route::put('/student/interests', [StudentInterestController::class, 'update']);
        Route::post('/student/interests/skip', [StudentInterestController::class, 'skip']);

        Route::get('/activity-history', [ActivityHistoryController::class, 'index']);
        Route::get('/activity-history/share', [ActivityHistoryController::class, 'sharing']);
        Route::put('/activity-history/share', [ActivityHistoryController::class, 'updateSharing']);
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
