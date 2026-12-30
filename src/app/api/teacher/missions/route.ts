import { missionInput, saveMission } from "@/features/missions/service";
import { route, STAFF } from "@/lib/server/api";
export const POST = route(STAFF, missionInput, ({ user, body }) => saveMission(user.id, null, body));
