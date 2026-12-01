<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('DEMANDE_RESERVATION', function (Blueprint $table): void {
            $table->bigIncrements('id_demande_reservation');
            $table->dateTime('date_demande')->useCurrent();
            $table->dateTime('date_debut');
            $table->dateTime('date_fin');
            $table->unsignedInteger('quantite');
            $table->enum('statut', ['en_attente', 'acceptee', 'refusee', 'annulee'])->default('en_attente');
            $table->dateTime('date_decision')->nullable();
            $table->unsignedBigInteger('id_utilisateur');
            $table->unsignedBigInteger('id_materiel');
            $table->unsignedBigInteger('id_administrateur_decision')->nullable();
            $table->unsignedBigInteger('id_reservation')->nullable();

            $table->unique('id_reservation', 'uq_demande_reservation_reservation');
            $table->index(['id_materiel', 'statut', 'date_debut', 'date_fin'], 'idx_demande_reservation_materiel_dates');
            $table->index(['id_utilisateur', 'id_demande_reservation'], 'idx_demande_reservation_utilisateur');

            $table->foreign('id_utilisateur', 'fk_demande_reservation_utilisateur')
                ->references('id_utilisateur')->on('UTILISATEUR')->restrictOnDelete();
            $table->foreign('id_materiel', 'fk_demande_reservation_materiel')
                ->references('id_materiel')->on('MATERIEL')->restrictOnDelete();
            $table->foreign('id_administrateur_decision', 'fk_demande_reservation_administrateur')
                ->references('id_utilisateur')->on('ADMINISTRATEUR')->restrictOnDelete();
            $table->foreign('id_reservation', 'fk_demande_reservation_reservation')
                ->references('id_reservation')->on('RESERVATION')->restrictOnDelete();

        });

        DB::statement('ALTER TABLE DEMANDE_RESERVATION ADD CONSTRAINT chk_demande_reservation_dates CHECK (date_fin > date_debut)');
        DB::statement('ALTER TABLE DEMANDE_RESERVATION ADD CONSTRAINT chk_demande_reservation_quantite CHECK (quantite > 0)');
        DB::statement("ALTER TABLE DEMANDE_RESERVATION ADD CONSTRAINT chk_demande_reservation_decision CHECK ((statut = 'en_attente' AND date_decision IS NULL AND id_administrateur_decision IS NULL) OR (statut = 'annulee' AND date_decision IS NOT NULL AND id_administrateur_decision IS NULL) OR (statut IN ('acceptee', 'refusee') AND date_decision IS NOT NULL AND id_administrateur_decision IS NOT NULL))");
    }

    public function down(): void
    {
        throw new RuntimeException('Migration additive : retour arrière manuel requis pour préserver les données.');
    }
};
