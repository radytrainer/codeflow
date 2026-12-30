import { heartbeat } from "@/features/analytics/service";
import { route } from "@/lib/server/api";
export const POST = route(["STUDENT"], null, ({ user }) => heartbeat(user.id));
