<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('edulink:prepare-test-database {database : Nouvelle base campusconnect_test_*}')]
#[Description('Copie uniquement les structures et triggers dans une nouvelle base de tests vide')]
class PrepareTestDatabase extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $name = (string) $this->argument('database');
        if (! preg_match('/^campusconnect_test_[a-z0-9_]{4,32}$/', $name)) {
            $this->error('Le nom doit commencer par campusconnect_test_ et identifier une nouvelle base.');

            return self::FAILURE;
        }
        $source = DB::connection();
        if ($name === $source->getDatabaseName()
            || $source->selectOne('SELECT COUNT(*) AS n FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [$name])->n > 0) {
            $this->error('La base cible existe déjà : aucune modification effectuée.');

            return self::FAILURE;
        }
        $source->statement('CREATE DATABASE `'.$name.'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        config(['database.connections.edulink_test' => array_merge($source->getConfig(), ['database' => $name, 'url' => null])]);
        $target = DB::connection('edulink_test');
        $target->statement('SET FOREIGN_KEY_CHECKS = 0');
        try {
            $tables = $source->select('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = ?',
                [$source->getDatabaseName(), 'BASE TABLE']);
            foreach ($tables as $table) {
                $ddl = (array) $source->selectOne('SHOW CREATE TABLE `'.str_replace('`', '``', $table->TABLE_NAME).'`');
                $target->unprepared(array_values($ddl)[1]);
            }
        } finally {
            $target->statement('SET FOREIGN_KEY_CHECKS = 1');
        }
        foreach ($source->select('SELECT TRIGGER_NAME, EVENT_MANIPULATION, EVENT_OBJECT_TABLE, ACTION_TIMING, ACTION_STATEMENT FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = ?', [$source->getDatabaseName()]) as $trigger) {
            $identifier = static fn (string $value): string => '`'.str_replace('`', '``', $value).'`';
            $target->unprepared('CREATE TRIGGER '.$identifier($trigger->TRIGGER_NAME).' '.$trigger->ACTION_TIMING.' '.$trigger->EVENT_MANIPULATION
                .' ON '.$identifier($trigger->EVENT_OBJECT_TABLE).' FOR EACH ROW '.$trigger->ACTION_STATEMENT);
        }
        foreach ($source->table('migrations')->get() as $migration) {
            $target->table('migrations')->insert((array) $migration);
        }
        $this->info('Structures et triggers copiés sans données personnelles : '.$name);

        return self::SUCCESS;
    }
}
