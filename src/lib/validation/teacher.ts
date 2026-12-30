import { z } from "zod";
const text = (max: number) => z.string().trim().max(max);
export const classSchema = z.object({ name: text(100).min(2), description: text(500).default(""), courseId: z.string().nullable().default(null) });
export const levelSchema = z.object({ courseId: z.string(), title: text(120).min(2), introduction: text(2000).min(5), objectives: z.array(text(200).min(1)).max(10), topics: z.array(text(80).min(1)).max(15), summary: text(1000), published: z.boolean() });
export const assignmentSchema = z.object({ classId: z.string(), studentId: z.string().nullable(), missionId: z.string(), instructions: text(1000), dueAt: z.coerce.date().nullable() });
export const courseSchema = z.object({ title: text(120).min(2), description: text(1000), published: z.boolean() });
