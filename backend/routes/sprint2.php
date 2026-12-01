<?php

use App\Http\Controllers\API\ActivityDashboardController;
use App\Http\Controllers\API\EquipmentController;
use App\Http\Controllers\API\EventController;
use App\Http\Controllers\API\EventRegistrationController;
use App\Http\Controllers\API\MessageController;
use App\Http\Controllers\API\NotificationController;
use App\Http\Controllers\API\ReservationController;
use App\Http\Controllers\API\ReservationRequestController;
use Illuminate\Support\Facades\Route;

Route::get('/dashboard/operations', ActivityDashboardController::class);
Route::get('/categories', [EquipmentController::class, 'categories']);
Route::post('/categories', [EquipmentController::class, 'storeCategory'])->middleware('role:administrateur');
Route::match(['put', 'patch'], '/categories/{categorie}', [EquipmentController::class, 'updateCategory'])
    ->middleware('role:administrateur');
Route::get('/events/managed-clubs', [EventController::class, 'managedClubs']);
Route::apiResource('/events', EventController::class)->parameters(['events' => 'evenement']);
Route::get('/events/{evenement}/participants', [EventRegistrationController::class, 'participants']);
Route::get('/events/{evenement}/attendance-history', [EventRegistrationController::class, 'attendanceHistory']);
Route::post('/events/{evenement}/registrations', [EventRegistrationController::class, 'store']);
Route::get('/registrations', [EventRegistrationController::class, 'mine']);
Route::get('/participation-history', [EventRegistrationController::class, 'history']);
Route::post('/registrations/{inscription}/cancel', [EventRegistrationController::class, 'cancel']);
Route::patch('/registrations/{inscription}/attendance', [EventRegistrationController::class, 'attendance']);
Route::apiResource('/equipment', EquipmentController::class)->parameters(['equipment' => 'materiel'])->except('destroy');
Route::get('/reservations', [ReservationController::class, 'index']);
Route::post('/reservations', [ReservationController::class, 'store']);
Route::post('/reservations/{reservation}/cancel', [ReservationController::class, 'cancel']);
Route::get('/reservation-requests', [ReservationRequestController::class, 'index']);
Route::post('/reservation-requests/{demande}/cancel', [ReservationRequestController::class, 'cancel']);
Route::post('/reservation-requests/{demande}/decision', [ReservationRequestController::class, 'decide']);
Route::get('/notifications', [NotificationController::class, 'index']);
Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
Route::post('/notifications/{notification}/read', [NotificationController::class, 'read'])->whereNumber('notification');
Route::get('/messages/contacts', [MessageController::class, 'contacts']);
Route::get('/messages/unread-count', [MessageController::class, 'unread']);
Route::get('/messages/conversations', [MessageController::class, 'contacts'])->defaults('mine', true);
Route::get('/messages/with/{contact}', [MessageController::class, 'conversation']);
Route::post('/messages/with/{contact}/read', [MessageController::class, 'read']);
Route::post('/messages', [MessageController::class, 'store'])->middleware('throttle:60,1');
