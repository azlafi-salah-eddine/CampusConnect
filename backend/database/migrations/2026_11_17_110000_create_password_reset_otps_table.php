<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Codes OTP dédiés à la récupération de mot de passe étudiant.
     * Table additive : la vérification d'inscription reste totalement séparée.
     */
    public function up(): void
    {
        if (Schema::hasTable('PASSWORD_RESET_OTP')) {
            return;
        }

        Schema::create('PASSWORD_RESET_OTP', function (Blueprint $table) {
            $table->unsignedBigInteger('id_utilisateur')->primary();
            $table->string('email', 190);
            $table->string('otp_hash')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('verified_at')->nullable();
            // Autorisation de réinitialisation à usage unique (seul le hash est stocké).
            $table->string('reset_token_hash', 64)->nullable();
            $table->timestamp('reset_token_expires_at')->nullable();
            $table->timestamp('used_at')->nullable();
            $table->foreign('id_utilisateur')->references('id_utilisateur')->on('UTILISATEUR')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        // Intentionnellement non destructif : les traces de sécurité sont conservées.
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
