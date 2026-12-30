import { saveDraft, workSchema } from "@/features/submissions/service";
import { route } from "@/lib/server/api";
export const PUT = route(["STUDENT"], workSchema, ({ user, params, body }) => saveDraft(user.id, params.id, body));
