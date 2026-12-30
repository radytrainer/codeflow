import { z } from "zod";
import { flowchartSchema } from "@/engine/flowchart/types";
export const projectSchema = z.object({ name: z.string().trim().min(1, "Give the project a name").max(100), language: z.enum(["FLOWCHART", "PYTHON", "JAVASCRIPT"]), flowchart: flowchartSchema.nullish(), source: z.string().max(20_000).default("") });
