<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Http\Resources\NotificationResource;
use App\Models\Notification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class NotificationController extends Controller
{
    private function owned(ListRequest $request): Builder
    {
        return Notification::inMvp()->where('id_destinataire', $request->user()->getKey())->where('canal_envoi', 'in_app');
    }

    public function index(ListRequest $request): AnonymousResourceCollection
    {
        $query = $this->owned($request);
        if ($request->boolean('unread')) {
            $query->where('statut_lecture', false);
        }
        if ($request->filled('q')) {
            $query->where('titre', 'like', '%'.$request->input('q').'%');
        }

        return NotificationResource::collection($query->with('message')->orderByDesc('id_notification')->paginate($request->pageSize()))
            ->additional(['unread_count' => $this->owned($request)->where('statut_lecture', false)->count()]);
    }

    public function read(ListRequest $request, int $notification): NotificationResource
    {
        $item = $this->owned($request)->findOrFail($notification);
        $this->authorize('update', $item);
        $item->update(['statut_lecture' => true]);

        return new NotificationResource($item->load('message'));
    }

    public function readAll(ListRequest $request): JsonResponse
    {
        $count = $this->owned($request)->where('statut_lecture', false)->update(['statut_lecture' => true]);

        return response()->json(['message' => 'Notifications marquées comme lues.', 'data' => ['updated' => $count]]);
    }
}
