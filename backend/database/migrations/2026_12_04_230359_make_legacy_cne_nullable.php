<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ETUDIANT', function (Blueprint $table) {
            $table->string('CNE', 30)->nullable()->change();
        });
    }

    public function down(): void
    {
        throw new RuntimeException('Le CNE historique reste nullable pour préserver les comptes créés sans ce champ.');
    }
};
