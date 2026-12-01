<?php

use App\Http\Middleware\EnsureOrganizerActivated;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\EnsureStudentEmailVerified;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Authentification SPA par cookies de session (Laravel Sanctum).
        $middleware->statefulApi();

        $middleware->alias([
            'role' => EnsureRole::class,
            'student.verified' => EnsureStudentEmailVerified::class,
            'organizer.activated' => EnsureOrganizerActivated::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Traduction des erreurs de contraintes et de triggers MySQL en messages JSON lisibles.
        $exceptions->render(function (QueryException $e, Request $request) {
            if (! $request->is('api/*') && ! $request->expectsJson()) {
                return null;
            }

            $sqlState = $e->errorInfo[0] ?? null;
            $driverMessage = $e->errorInfo[2] ?? null;

            if ($sqlState === '45000') {
                return response()->json([
                    'message' => $driverMessage ?: 'Cette opération est refusée par les règles métier.',
                ], 422);
            }

            if ($sqlState === '23000') {
                return response()->json([
                    'message' => 'Cette opération entre en conflit avec des données existantes.',
                ], 409);
            }

            return null;
        });
    })->create();
