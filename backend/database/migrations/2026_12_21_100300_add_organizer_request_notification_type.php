<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Étend l'énumération des notifications pour prévenir l'administrateur
     * d'une nouvelle demande d'inscription organisateur. Aucune valeur existante
     * n'est retirée ni modifiée.
     */
    public function up(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        $column = DB::selectOne(
            "SELECT COLUMN_TYPE FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'NOTIFICATION' AND COLUMN_NAME = 'type_notification'"
        );

        if (! $column) {
            return;
        }

        $type = (array) $column;
        $current = (string) reset($type);

        if (str_contains($current, 'demande_organisateur')) {
            return;
        }

        DB::statement(
            "ALTER TABLE NOTIFICATION MODIFY COLUMN type_notification ENUM(
                'annulation_evenement',
                'confirmation_inscription',
                'rappel_evenement',
                'decision_adhesion',
                'decision_reservation',
                'nouveau_message',
                'nouvelle_publication',
                'demande_organisateur'
            ) NOT NULL"
        );
    }

    public function down(): void
    {
        throw new RuntimeException('Cette migration de sécurité ne se supprime pas automatiquement.');
    }
};
