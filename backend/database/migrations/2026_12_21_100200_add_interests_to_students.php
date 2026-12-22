<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Centres d'intérêt des étudiants (onboarding après vérification e-mail).
     * Migration strictement additive : aucune donnée existante n'est modifiée.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('ETUDIANT', 'interests_completed_at')) {
            Schema::table('ETUDIANT', function (Blueprint $table) {
                $table->timestamp('interests_completed_at')->nullable();
            });
        }

        if (! Schema::hasTable('STUDENT_INTEREST')) {
            Schema::create('STUDENT_INTEREST', function (Blueprint $table) {
                $table->unsignedBigInteger('id_utilisateur');
                $table->string('interest', 60);
                $table->primary(['id_utilisateur', 'interest']);
                $table->foreign('id_utilisateur')->references('id_utilisateur')->on('ETUDIANT')->cascadeOnDelete();
            });
        }
    }

    public function down(): void
    {
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
