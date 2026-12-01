<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('EVENEMENT', function (Blueprint $table) {
            $table->unsignedBigInteger('id_categorie')->nullable();
            $table->dateTime('date_limite_inscription')->nullable();
            $table->foreign('id_categorie', 'fk_evenement_categorie')->references('id_categorie')->on('CATEGORIE')->restrictOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        throw new RuntimeException('Migration additive : retour arrière manuel requis pour préserver les données.');
    }
};
