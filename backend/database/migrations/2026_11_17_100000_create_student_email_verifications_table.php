<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('STUDENT_EMAIL_VERIFICATION')) {
            return;
        }

        Schema::create('STUDENT_EMAIL_VERIFICATION', function (Blueprint $table) {
            $table->unsignedBigInteger('id_utilisateur')->primary();
            $table->string('email', 190);
            $table->string('otp_hash')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('verified_at')->nullable();
            $table->foreign('id_utilisateur')->references('id_utilisateur')->on('UTILISATEUR')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        // Intentionally non-destructive: verification history must not be erased by rollback.
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
