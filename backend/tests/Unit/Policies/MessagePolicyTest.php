<?php

namespace Tests\Unit\Policies;

use App\Models\User;
use App\Policies\MessagePolicy;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class MessagePolicyTest extends TestCase
{
    public static function conversationPermissions(): array
    {
        return [
            'student may contact an organizer' => ['etudiant', 'actif', 'organisateur', 'actif', 1, 2, true],
            'student may not contact another student' => ['etudiant', 'actif', 'etudiant', 'actif', 1, 2, false],
            'student may not contact an administrator' => ['etudiant', 'actif', 'administrateur', 'actif', 1, 2, false],
            'organizer may contact a student' => ['organisateur', 'actif', 'etudiant', 'actif', 1, 2, true],
            'organizer may contact another organizer' => ['organisateur', 'actif', 'organisateur', 'actif', 1, 2, true],
            'administrator may not start a conversation' => ['administrateur', 'actif', 'organisateur', 'actif', 1, 2, false],
            'unknown role may not start a conversation' => ['inconnu', 'actif', 'organisateur', 'actif', 1, 2, false],
            'inactive student may not start a conversation' => ['etudiant', 'desactive', 'organisateur', 'actif', 1, 2, false],
            'inactive contact may not be contacted' => ['etudiant', 'actif', 'organisateur', 'desactive', 1, 2, false],
            'user may not open a conversation with themselves' => ['organisateur', 'actif', 'organisateur', 'actif', 1, 1, false],
        ];
    }

    #[DataProvider('conversationPermissions')]
    public function test_conversation_permissions_follow_the_platform_roles(
        string $userRole,
        string $userStatus,
        string $contactRole,
        string $contactStatus,
        int $userId,
        int $contactId,
        bool $expected,
    ): void {
        $user = $this->makeUser($userId, $userRole, $userStatus);
        $contact = $this->makeUser($contactId, $contactRole, $contactStatus);

        $this->assertSame($expected, (new MessagePolicy)->conversation($user, $contact));
    }

    private function makeUser(int $id, string $role, string $status = 'actif'): User
    {
        $user = new User(['role' => $role, 'statut' => $status]);
        $user->setAttribute('id_utilisateur', $id);

        return $user;
    }
}
