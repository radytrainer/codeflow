import { importGuestProgress, importSchema } from "@/features/guest/service";
import { route } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";
export const POST = route(["STUDENT"], importSchema, ({ user, body }) => { rateLimit(`import:${user.id}`, 5, 60_000); return importGuestProgress(user.id, body); });
