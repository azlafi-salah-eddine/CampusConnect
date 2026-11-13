<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Ajoute uniquement la colonne logo à la table CLUB existante.
     * Aucune autre table n'est modifiée ou supprimée.
     */
    public function up(): void
    {
        if (Schema::hasColumn('CLUB', 'logo')) {
            return;
        }

        Schema::table('CLUB', function (Blueprint $table) {
            $table->string('logo', 500)->nullable()->after('description');
        });
    }

    public function down(): void
    {
        if (! Schema::hasColumn('CLUB', 'logo')) {
            return;
        }

        Schema::table('CLUB', function (Blueprint $table) {
            $table->dropColumn('logo');
        });
    }
};
