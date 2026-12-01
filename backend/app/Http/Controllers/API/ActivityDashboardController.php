<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListRequest;
use App\Services\OperationsDashboardService;
use Illuminate\Http\JsonResponse;

class ActivityDashboardController extends Controller
{
    public function __invoke(ListRequest $request, OperationsDashboardService $service): JsonResponse
    {
        return response()->json(['data' => $service->forUser($request->user())]);
    }
}
