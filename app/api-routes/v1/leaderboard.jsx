import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getLeaderboard } from "app/controller/api/leaderboard";

const handler = createApiHandler({
    endpoint: "/api/v1/leaderboard",
    scope: SCOPES.LEADERBOARD_READ,
    run: getLeaderboard,
});

export const loader = handler;
export const action = handler;
