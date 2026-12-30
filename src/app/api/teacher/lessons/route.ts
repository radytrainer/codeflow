import { lessonInput, saveLesson } from "@/features/missions/service";
import { route, STAFF } from "@/lib/server/api";
export const POST = route(STAFF, lessonInput, ({ user, body }) => saveLesson(user.id, null, body));
