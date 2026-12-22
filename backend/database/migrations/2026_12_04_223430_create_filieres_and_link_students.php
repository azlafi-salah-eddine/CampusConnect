<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('FILIERE')) {
            Schema::create('FILIERE', function (Blueprint $table) {
                $table->bigIncrements('id_filiere');
                $table->string('nom', 150)->unique();
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }
        if (! Schema::hasColumn('ETUDIANT', 'id_filiere')) {
            Schema::table('ETUDIANT', function (Blueprint $table) {
                $table->unsignedBigInteger('id_filiere')->nullable();
                $table->foreign('id_filiere')->references('id_filiere')->on('FILIERE')->restrictOnDelete();
            });
        }

        DB::table('ETUDIANT')->whereNull('id_filiere')->whereNotNull('filiere')
            ->chunkById(200, function ($students) {
                foreach ($students as $student) {
                    $name = trim($student->filiere);
                    if ($name === '') {
                        continue;
                    }
                    DB::table('FILIERE')->insertOrIgnore(['nom' => $name, 'active' => true, 'created_at' => now(), 'updated_at' => now()]);
                    $id = DB::table('FILIERE')->where('nom', $name)->value('id_filiere');
                    DB::table('ETUDIANT')->where('id_utilisateur', $student->id_utilisateur)->whereNull('id_filiere')->update(['id_filiere' => $id]);
                }
            }, 'id_utilisateur');
    }

    public function down(): void
    {
        throw new RuntimeException('Migration conservatrice : utiliser une migration corrective pour préserver les filières et leurs relations.');
    }
};
