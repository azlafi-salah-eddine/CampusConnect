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
        Schema::table('ETUDIANT', function (Blueprint $table) {
            $table->text('historique_partage_token')->nullable();
            $table->char('historique_partage_hash', 64)->nullable()->unique();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        throw new RuntimeException('Migration additive : conserver les réglages existants et utiliser une migration corrective.');
    }
};
