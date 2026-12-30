import { gradeGuestMission } from "@/features/guest/service";
import { workSchema } from "@/features/submissions/service";
import { publicRoute } from "@/lib/server/api";
import { limitVisitor } from "@/lib/server/rate-limit";
export const POST = publicRoute(workSchema, ({ req, params, body }) => { limitVisitor(req); return gradeGuestMission(params.id, body); });
