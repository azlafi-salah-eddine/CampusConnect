<?php

use App\Http\Controllers\API\ActivityDashboardController;
use App\Http\Controllers\API\EventController;
use App\Http\Controllers\API\EventRegistrationController;
use App\Http\Controllers\API\MessageController;
use App\Http\Controllers\API\NotificationController;
use Illuminate\Support\Facades\Route;

Route::get('/dashboard/operations', ActivityDashboardController::class);
Route::get('/events/managed-clubs', [EventController::class, 'managedClubs']);
Route::apiResource('/events', EventController::class)->parameters(['events' => 'evenement']);
Route::post('/events/{evenement}', [EventController::class, 'update'])->whereNumber('evenement');
Route::get('/events/{evenement}/participants', [EventRegistrationController::class, 'participants']);
Route::get('/events/{evenement}/attendance-history', [EventRegistrationController::class, 'attendanceHistory']);
Route::post('/events/{evenement}/registrations', [EventRegistrationController::class, 'store']);
Route::get('/registrations', [EventRegistrationController::class, 'mine']);
Route::get('/participation-history', [EventRegistrationController::class, 'history']);
Route::post('/registrations/{inscription}/cancel', [EventRegistrationController::class, 'cancel']);
Route::patch('/registrations/{inscription}/attendance', [EventRegistrationController::class, 'attendance']);
Route::get('/notifications', [NotificationController::class, 'index']);
Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
Route::post('/notifications/{notification}/read', [NotificationController::class, 'read'])->whereNumber('notification');
Route::get('/messages/contacts', [MessageController::class, 'contacts']);
Route::get('/messages/unread-count', [MessageController::class, 'unread']);
Route::get('/messages/conversations', [MessageController::class, 'contacts'])->defaults('mine', true);
Route::get('/messages/with/{contact}', [MessageController::class, 'conversation']);
Route::post('/messages/with/{contact}/read', [MessageController::class, 'read']);
Route::post('/messages', [MessageController::class, 'store'])->middleware('throttle:60,1');
