<?php

namespace Tests\Feature;

use App\Models\Evenement;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Concerns\CreatesEduLinkUsers;
use Tests\TestCase;

class EventImagesTest extends TestCase
{
    use CreatesEduLinkUsers, DatabaseTransactions;

    private function payload(array $extra = []): array
    {
        return array_merge(['titre' => 'Rencontre en images', 'date_debut' => now()->addDays(4)->toDateString(),
            'date_fin' => now()->addDays(4)->toDateString(), 'heure_debut' => '10:00', 'heure_fin' => '12:00',
            'lieu' => 'Campus', 'capacite_maximale' => 30, 'statut' => 'publie'], $extra);
    }

    public function test_uploads_multiple_images_and_serves_them_in_public_and_authenticated_catalogs(): void
    {
        Storage::fake('local');
        $owner = $this->createOrganisateur();
        Sanctum::actingAs($owner);
        $response = $this->post('/api/events', $this->payload(['images' => [
            UploadedFile::fake()->image('photo.jpg'), UploadedFile::fake()->image('affiche.png'),
        ]]), ['Accept' => 'application/json'])->assertCreated()->assertJsonCount(2, 'data.images');
        $event = Evenement::findOrFail($response->json('data.id_evenement'));

        foreach ($event->images as $path) {
            Storage::disk('local')->assertExists($path);
        }
        $this->getJson('/api/events')->assertOk()->assertJsonPath('data.0.images', $response->json('data.images'));
        $this->getJson('/api/events/'.$event->getKey())->assertOk()->assertJsonCount(2, 'data.images');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/public/events/'.$event->getKey())->assertOk()->assertJsonCount(2, 'data.images');
        $this->get($response->json('data.images.0.url'))->assertOk()->assertHeader('Content-Type', 'image/jpeg')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_replaces_and_removes_images_without_changing_the_creator_or_other_images(): void
    {
        Storage::fake('local');
        $event = Evenement::factory()->create();
        $event->images = ['events/old.jpg', 'events/kept.png'];
        $event->save();
        Storage::disk('local')->put('events/old.jpg', 'old');
        Storage::disk('local')->put('events/kept.png', 'kept');
        Sanctum::actingAs($event->createur);

        $response = $this->post('/api/events/'.$event->getKey(), $this->payload([
            'remove_images' => ['old.jpg'], 'images' => [UploadedFile::fake()->image('new.jpg')],
        ]), ['Accept' => 'application/json'])->assertOk()->assertJsonCount(2, 'data.images');

        $paths = $event->fresh()->images;
        $this->assertSame('events/kept.png', $paths[0]);
        Storage::disk('local')->assertMissing('events/old.jpg');
        Storage::disk('local')->assertExists($paths[1]);
        $this->assertSame($event->id_createur, $response->json('data.createur.id_utilisateur'));
        $this->postJson('/api/events/'.$event->getKey(), $this->payload(['remove_images' => array_column($response->json('data.images'), 'id')]))
            ->assertOk()->assertJsonPath('data.images', []);
        $this->assertSame([], Storage::disk('local')->allFiles('events'));
    }

    public function test_keeps_legacy_events_without_images_and_preserves_images_on_json_updates(): void
    {
        $event = Evenement::factory()->create();
        Sanctum::actingAs($event->createur);
        $this->getJson('/api/events/'.$event->getKey())->assertOk()->assertJsonPath('data.images', []);
        $event->images = ['events/kept.jpg'];
        $event->save();
        $this->putJson('/api/events/'.$event->getKey(), $this->payload())->assertOk()->assertJsonCount(1, 'data.images');
        $this->assertSame(['events/kept.jpg'], $event->fresh()->images);
    }

    #[TestWith(['svg'])]
    #[TestWith(['size'])]
    #[TestWith(['dimensions'])]
    #[TestWith(['extension'])]
    #[TestWith(['total'])]
    public function test_returns_422_for_invalid_images_without_persisting_files(string $case): void
    {
        Storage::fake('local');
        Sanctum::actingAs($this->createOrganisateur());
        $files = match ($case) {
            'svg' => [UploadedFile::fake()->createWithContent('vector.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')],
            'size' => [UploadedFile::fake()->image('big.jpg')->size(2049)],
            'dimensions' => [UploadedFile::fake()->image('wide.jpg', 8001, 1)],
            'extension' => [UploadedFile::fake()->image('image.php')],
            'total' => array_map(fn ($i) => UploadedFile::fake()->image('large'.$i.'.jpg')->size(1600), range(1, 4)),
        };

        $this->post('/api/events', $this->payload(['images' => $files]), ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors($case === 'total' ? 'images' : 'images.0');
        $this->assertSame([], Storage::disk('local')->allFiles('events'));
        $this->assertDatabaseCount('EVENEMENT', 0);
    }

    public function test_cleans_up_uploaded_files_if_event_validation_fails_in_the_service(): void
    {
        Storage::fake('local');
        Sanctum::actingAs($this->createOrganisateur());
        $this->post('/api/events', $this->payload(['date_debut' => '2000-01-01', 'date_fin' => '2000-01-01',
            'images' => [UploadedFile::fake()->image('photo.jpg')]]), ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('date_debut');
        $this->assertSame([], Storage::disk('local')->allFiles('events'));
        $this->assertDatabaseCount('EVENEMENT', 0);
    }

    public function test_php_upload_errors_return_422_without_reading_a_missing_temporary_file(): void
    {
        Storage::fake('local');
        Sanctum::actingAs($this->createOrganisateur());
        $file = new UploadedFile('', 'oversized.png', 'image/png', UPLOAD_ERR_INI_SIZE, true);

        $this->post('/api/events', $this->payload(['images' => [$file]]), ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('images.0')
            ->assertJsonFragment(['images.0' => ['Le transfert de l’image a échoué. Vérifiez la limite de 2 Mo par image.']]);
        $this->assertSame([], Storage::disk('local')->allFiles('events'));
        $this->assertDatabaseCount('EVENEMENT', 0);
    }

    public function test_rejects_more_than_six_images_including_existing_ones(): void
    {
        Storage::fake('local');
        $event = Evenement::factory()->create();
        $event->images = array_map(fn ($i) => 'events/image'.$i.'.jpg', range(1, 6));
        $event->save();
        Sanctum::actingAs($event->createur);
        $this->post('/api/events/'.$event->getKey(), $this->payload(['images' => [UploadedFile::fake()->image('extra.jpg')]]), ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('images');
        $this->assertCount(6, $event->fresh()->images);
        $this->assertSame([], Storage::disk('local')->allFiles('events'));
    }

    public function test_rejects_removing_another_events_image_and_forbids_other_organizers(): void
    {
        Storage::fake('local');
        $event = Evenement::factory()->create();
        $event->images = ['events/kept.jpg'];
        $event->save();
        Sanctum::actingAs($event->createur);
        $this->postJson('/api/events/'.$event->getKey(), $this->payload(['remove_images' => ['other.jpg']]))
            ->assertUnprocessable()->assertJsonValidationErrors('remove_images');
        Sanctum::actingAs($this->createOrganisateur());
        $this->post('/api/events/'.$event->getKey(), $this->payload(['images' => [UploadedFile::fake()->image('new.jpg')]]), ['Accept' => 'application/json'])->assertForbidden();
        $this->assertSame(['events/kept.jpg'], $event->fresh()->images);
        $this->assertSame([], Storage::disk('local')->allFiles('events'));
    }

    public function test_draft_images_are_private_and_inaccessible_after_removal(): void
    {
        Storage::fake('local');
        $event = Evenement::factory()->create(['statut' => 'brouillon']);
        Sanctum::actingAs($event->createur);
        $response = $this->post('/api/events/'.$event->getKey(), $this->payload(['statut' => 'brouillon', 'images' => [UploadedFile::fake()->image('draft.png')]]), ['Accept' => 'application/json'])->assertOk();
        $url = $response->json('data.images.0.url');
        $this->get($url)->assertOk();
        Sanctum::actingAs($this->createOrganisateur());
        $this->get($url)->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->get($url)->assertNotFound();
        Sanctum::actingAs($event->createur);
        $this->postJson('/api/events/'.$event->getKey(), $this->payload(['statut' => 'brouillon', 'remove_images' => [$response->json('data.images.0.id')]]))->assertOk();
        $this->get($url)->assertNotFound();
    }

    public function test_returns_401_for_anonymous_uploads_and_403_for_students_without_a_designation(): void
    {
        $this->postJson('/api/events', $this->payload())->assertUnauthorized();
        Sanctum::actingAs($this->createEtudiant());
        $this->postJson('/api/events', $this->payload())->assertForbidden();
    }
}
