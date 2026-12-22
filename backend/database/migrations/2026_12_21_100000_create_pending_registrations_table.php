<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Inscriptions en attente de vérification OTP.
     * Aucune ligne n'est créée dans UTILISATEUR avant la validation du code.
     */
    public function up(): void
    {
        if (Schema::hasTable('PENDING_REGISTRATION')) {
            return;
        }

        Schema::create('PENDING_REGISTRATION', function (Blueprint $table) {
            $table->id();
            $table->string('role', 20);
            $table->string('nom', 100);
            $table->string('prenom', 100);
            $table->string('email', 190)->unique();
            $table->string('mot_de_passe', 255);
            $table->unsignedBigInteger('id_filiere')->nullable();
            $table->unsignedBigInteger('id_niveau')->nullable();
            $table->string('fonction', 150)->nullable();
            $table->string('organisme', 150)->nullable();
            $table->string('otp_hash', 255)->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->unsignedTinyInteger('resend_count')->default(0);
            $table->timestamp('verified_at')->nullable();
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();

            $table->foreign('id_filiere')->references('id_filiere')->on('FILIERE')->restrictOnDelete();
            $table->foreign('id_niveau')->references('id_niveau')->on('NIVEAU')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
