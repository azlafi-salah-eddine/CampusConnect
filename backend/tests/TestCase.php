<?php

namespace Tests;

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public function createApplication(): Application
    {
        $app = parent::createApplication();
        $database = (string) $app['db']->connection()->getDatabaseName();
        if (! str_starts_with($database, 'campusconnect_test_')) {
            throw new \RuntimeException('Tests refusés : utilisez une base isolée campusconnect_test_*.');
        }

        return $app;
    }
}
