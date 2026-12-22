<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Demandes d'inscription des organisateurs auto-inscrits.
     * Séparées de UTILISATEUR tant que l'administrateur n'a pas accepté la demande.
     */
    public function up(): void
    {
        if (Schema::hasTable('ORGANIZER_REGISTRATION_REQUEST')) {
            return;
        }

        Schema::create('ORGANIZER_REGISTRATION_REQUEST', function (Blueprint $table) {
            $table->id();
            $table->string('nom', 100);
            $table->string('prenom', 100);
            $table->string('email', 190);
            $table->string('mot_de_passe', 255);
            $table->string('fonction', 150)->nullable();
            $table->string('organisme', 150)->nullable();
            $table->enum('statut', ['pending', 'approved', 'rejected'])->default('pending');
            $table->timestamp('email_verified_at')->nullable();
            $table->unsignedBigInteger('decided_by')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->string('rejection_reason', 500)->nullable();
            $table->timestamps();

            $table->index(['email', 'statut']);
            $table->index('statut');
            $table->foreign('decided_by')->references('id_utilisateur')->on('UTILISATEUR')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
