<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Activation des comptes organisateurs créés par un administrateur.
     * Distincte du statut du compte et de la vérification e-mail étudiante.
     */
    public function up(): void
    {
        if (Schema::hasTable('ORGANIZER_ACTIVATION')) {
            return;
        }

        Schema::create('ORGANIZER_ACTIVATION', function (Blueprint $table) {
            $table->unsignedBigInteger('id_utilisateur')->primary();
            $table->string('token_hash', 64);
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('activated_at')->nullable();
            $table->foreign('id_utilisateur')->references('id_utilisateur')->on('UTILISATEUR')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
