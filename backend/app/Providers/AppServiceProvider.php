<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('registration', fn (Request $r) => Limit::perMinute(5)->by($r->ip()));
        RateLimiter::for('login', fn (Request $r) => Limit::perMinute(10)->by($r->ip()));
        foreach (['otp-verify' => 10, 'otp-resend' => 5] as $name => $limit) {
            RateLimiter::for($name, fn (Request $r) => [
                Limit::perMinute($limit)->by('ip:'.$r->ip()),
                Limit::perMinute($limit)->by('email:'.hash('sha256', strtolower(trim(
                    is_string($r->input('email')) ? $r->input('email') : ''
                )))),
            ]);
        }

        // Récupération de mot de passe : limite par IP et par adresse demandée.
        foreach ([
            'password-reset' => 5,
            'password-reset-verify' => 10,
            'password-reset-submit' => 5,
            'organizer-activation' => 10,
        ] as $name => $limit) {
            RateLimiter::for($name, fn (Request $r) => [
                Limit::perMinute($limit)->by('ip:'.$r->ip()),
                Limit::perMinute($limit)->by('email:'.hash('sha256', strtolower(trim(
                    is_string($r->input('email')) ? $r->input('email') : ''
                )))),
            ]);
        }
    }
}
