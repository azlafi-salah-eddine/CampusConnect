<?php

use App\Http\Controllers\ClubLogoController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/clubs/{club}/logo', [ClubLogoController::class, 'show'])->name('clubs.logo');
