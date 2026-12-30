import { revealHint } from "@/features/submissions/service";
import { route } from "@/lib/server/api";
export const POST = route(["STUDENT"], null, ({ user, params }) => revealHint(user.id, params.id));
