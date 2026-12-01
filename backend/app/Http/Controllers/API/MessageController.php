<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Requests\MessageRequest;
use App\Http\Resources\MessageContactResource;
use App\Http\Resources\MessageResource;
use App\Models\Message;
use App\Models\Organisateur;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class MessageController extends Controller
{
    public function unread(ListRequest $request): JsonResponse
    {
        $this->allowed($request);

        return response()->json(['data' => ['unread_count' => Message::where('id_destinataire', $request->user()->getKey())->where('statut_lecture', false)->count()]]);
    }

    private function allowed(ListRequest $request): void
    {
        abort_if(! $request->user()->isActif() || (! $request->user()->isEtudiant() && ! $request->user()->isOrganisateur()), 403, 'La messagerie est réservée aux étudiants et organisateurs.');
    }

    public function contacts(ListRequest $request): AnonymousResourceCollection
    {
        $this->allowed($request);
        $query = User::select(['id_utilisateur', 'nom', 'prenom', 'role', 'photo_profil'])
            ->addSelect(['fonction' => Organisateur::query()->select('fonction')
                ->whereColumn('ORGANISATEUR.id_utilisateur', 'UTILISATEUR.id_utilisateur')])
            ->messageContactsFor($request->user());
        if ($request->filled('q')) {
            $query->where(fn ($q) => $q->where('nom', 'like', '%'.$request->input('q').'%')->orWhere('prenom', 'like', '%'.$request->input('q').'%'));
        }
        if ($request->boolean('mine') || $request->route('mine') === true) {
            $me = $request->user()->getKey();
            $query->whereExists(fn ($q) => $q->selectRaw('1')->from('MESSAGE')->where(function ($q) use ($me) {
                $q->where(fn ($q) => $q->whereColumn('MESSAGE.id_expediteur', 'UTILISATEUR.id_utilisateur')->where('MESSAGE.id_destinataire', $me))
                    ->orWhere(fn ($q) => $q->whereColumn('MESSAGE.id_destinataire', 'UTILISATEUR.id_utilisateur')->where('MESSAGE.id_expediteur', $me));
            }));
        }
        $query->addSelect(['non_lus' => Message::selectRaw('COUNT(*)')->whereColumn('id_expediteur', 'UTILISATEUR.id_utilisateur')
            ->where('id_destinataire', $request->user()->getKey())->where('statut_lecture', false)]);

        return MessageContactResource::collection($query->orderBy('nom')->orderBy('id_utilisateur')->paginate($request->pageSize()));
    }

    public function conversation(ListRequest $request, User $contact): AnonymousResourceCollection
    {
        Gate::authorize('conversation', [Message::class, $contact]);
        $me = $request->user()->getKey();
        $query = Message::where(fn ($q) => $q->where('id_expediteur', $me)->where('id_destinataire', $contact->getKey()))
            ->orWhere(fn ($q) => $q->where('id_expediteur', $contact->getKey())->where('id_destinataire', $me));

        return MessageResource::collection($query->orderByDesc('id_message')->paginate($request->pageSize()));
    }

    public function store(MessageRequest $request): JsonResponse
    {
        $contact = User::findOrFail($request->integer('id_destinataire'));
        Gate::authorize('conversation', [Message::class, $contact]);
        $message = Message::create(['id_expediteur' => $request->user()->getKey(), 'id_destinataire' => $contact->getKey(), 'contenu' => $request->validated('contenu')])->fresh();

        return response()->json(['message' => 'Message envoyé.', 'data' => new MessageResource($message)], 201);
    }

    public function read(ListRequest $request, User $contact): JsonResponse
    {
        Gate::authorize('conversation', [Message::class, $contact]);
        $count = Message::where('id_expediteur', $contact->getKey())->where('id_destinataire', $request->user()->getKey())->where('statut_lecture', false)->update(['statut_lecture' => true]);

        return response()->json(['data' => ['updated' => $count]]);
    }
}
