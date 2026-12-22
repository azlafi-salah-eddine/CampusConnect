<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('NIVEAU')) {
            Schema::create('NIVEAU', function (Blueprint $table) {
                $table->bigIncrements('id_niveau');
                $table->string('nom', 100)->unique();
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }
        if (! Schema::hasColumn('ETUDIANT', 'id_niveau')) {
            Schema::table('ETUDIANT', function (Blueprint $table) {
                $table->unsignedBigInteger('id_niveau')->nullable();
                $table->foreign('id_niveau')->references('id_niveau')->on('NIVEAU')->restrictOnDelete();
            });
        }

        DB::table('ETUDIANT')->whereNull('id_niveau')->whereNotNull('niveau')
            ->chunkById(200, function ($students) {
                foreach ($students as $student) {
                    $name = trim($student->niveau);
                    if ($name === '') {
                        continue;
                    }
                    DB::table('NIVEAU')->insertOrIgnore(['nom' => $name, 'active' => true, 'created_at' => now(), 'updated_at' => now()]);
                    $id = DB::table('NIVEAU')->where('nom', $name)->value('id_niveau');
                    DB::table('ETUDIANT')->where('id_utilisateur', $student->id_utilisateur)->whereNull('id_niveau')->update(['id_niveau' => $id]);
                }
            }, 'id_utilisateur');
    }

    public function down(): void
    {
        throw new RuntimeException('Migration conservatrice : utiliser une migration corrective pour préserver les niveaux et leurs relations.');
    }
};
