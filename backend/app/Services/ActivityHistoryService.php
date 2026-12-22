<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class ActivityHistoryService
{
    public function query(int $studentId, bool $public = false): Builder
    {
        $memberships = DB::table('ADHESION as a')->join('CLUB as c', 'c.id_club', '=', 'a.id_club')
            ->where('a.id_etudiant', $studentId);
        $registrations = DB::table('INSCRIPTION as i')->join('EVENEMENT as e', 'e.id_evenement', '=', 'i.id_evenement')
            ->where('i.id_etudiant', $studentId);

        if ($public) {
            $joined = $this->activity((clone $memberships)->where('c.statut', 'actif')
                ->whereIn('a.statut', ['acceptee', 'quitte'])->whereNotNull('a.date_decision'),
                'a.id_adhesion', 'adhesion_acceptee', "CONCAT('Club rejoint : ', c.nom)", 'a.date_decision', "'acceptee'");
            $present = $this->activity((clone $registrations)->where('i.statut_inscription', 'confirmee')
                ->where('i.statut_presence', 'present')->whereNotNull('i.date_confirmation_presence')
                ->whereIn('e.statut', ['publie', 'termine'])
                ->whereRaw("(e.id_club IS NULL OR EXISTS (SELECT 1 FROM CLUB c WHERE c.id_club = e.id_club AND c.statut = 'actif'))"),
                'i.id_inscription', 'presence_evenement', "CONCAT('Participation : ', e.titre)", 'i.date_confirmation_presence', "'present'");

            return DB::query()->fromSub($joined->unionAll($present), 'activites');
        }

        $queries = [
            $this->activity(clone $memberships, 'a.id_adhesion', 'demande_adhesion', "CONCAT('Demande d’adhésion : ', c.nom)", 'a.date_demande', "'en_attente'"),
            $this->activity((clone $memberships)->whereNotNull('a.date_decision'), 'a.id_adhesion', 'decision_adhesion',
                "CONCAT('Décision d’adhésion : ', c.nom)", 'a.date_decision', "CASE WHEN a.statut = 'quitte' THEN 'acceptee' ELSE a.statut END"),
            $this->activity((clone $memberships)->whereNotNull('a.date_depart'), 'a.id_adhesion', 'depart_club', "CONCAT('Départ du club : ', c.nom)", 'a.date_depart', "'quitte'"),
            $this->activity(clone $registrations, 'i.id_inscription', 'inscription_evenement', "CONCAT('Inscription : ', e.titre)", 'i.date_inscription', 'i.statut_inscription'),
            $this->activity((clone $registrations)->whereNotNull('i.date_desinscription'), 'i.id_inscription', 'desinscription_evenement', "CONCAT('Désinscription : ', e.titre)", 'i.date_desinscription', "'desinscrite'"),
        ];

        $historyRegistration = "JSON_UNQUOTE(JSON_EXTRACT(CASE WHEN JSON_VALID(h.details) THEN h.details ELSE '{}' END, '$.id_inscription'))";
        $presenceHistory = DB::table('HISTORIQUE_ACTIVITE as h')
            ->join('INSCRIPTION as i', fn ($join) => $join->whereRaw('i.id_inscription = '.$historyRegistration)->on('i.id_etudiant', '=', 'h.id_etudiant'))
            ->join('EVENEMENT as e', 'e.id_evenement', '=', 'i.id_evenement')
            ->where('h.id_etudiant', $studentId)->where('h.type_activite', 'presence_evenement');
        $queries[] = $this->activity($presenceHistory, 'h.id_historique', 'correction_presence', "CONCAT('Présence : ', e.titre)", 'h.date_activite', 'h.statut');
        $queries[] = $this->activity((clone $registrations)->whereNotNull('i.date_confirmation_presence')
            ->whereNotExists(fn (Builder $query) => $query->selectRaw('1')->from('HISTORIQUE_ACTIVITE as h')
                ->whereColumn('h.id_etudiant', 'i.id_etudiant')->where('h.type_activite', 'presence_evenement')
                ->whereRaw('i.id_inscription = '.$historyRegistration)),
            'i.id_inscription', 'presence_evenement', "CONCAT('Présence : ', e.titre)", 'i.date_confirmation_presence', 'i.statut_presence');

        $union = array_shift($queries);
        foreach ($queries as $query) {
            $union->unionAll($query);
        }

        return DB::query()->fromSub($union, 'activites');
    }

    private function activity(Builder $query, string $id, string $type, string $description, string $date, string $status): Builder
    {
        return $query->selectRaw("CONCAT(?, {$id}) AS id_activite, ? AS type_activite, {$description} AS description, {$date} AS date_activite, {$status} AS statut", [$type.'-', $type]);
    }
}
