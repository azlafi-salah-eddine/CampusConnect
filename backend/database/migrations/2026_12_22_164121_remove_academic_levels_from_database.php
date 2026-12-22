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
        foreach (['PENDING_REGISTRATION', 'ETUDIANT'] as $tableName) {
            if (! Schema::hasTable($tableName)) {
                continue;
            }

            foreach (Schema::getForeignKeys($tableName) as $foreignKey) {
                if (in_array('id_niveau', $foreignKey['columns'], true)) {
                    Schema::table($tableName, function (Blueprint $table) use ($foreignKey): void {
                        $table->dropForeign($foreignKey['name']);
                    });
                }
            }

            $columns = array_values(array_intersect(['id_niveau', 'niveau'], Schema::getColumnListing($tableName)));
            if ($columns !== []) {
                Schema::table($tableName, function (Blueprint $table) use ($columns): void {
                    $table->dropColumn($columns);
                });
            }
        }

        Schema::dropIfExists('NIVEAU');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        throw new RuntimeException('Les niveaux et leurs affectations ont été supprimés. Restaurer la sauvegarde antérieure pour les récupérer.');
    }
};
