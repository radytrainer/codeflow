import { Badge } from "@/components/ui";
import { useTr } from "#tr";
export const MODE_NAMES: Record<string, string> = { BUILD: "Build flowchart", CODE: "Write code", PREDICT: "Predict output", DEBUG: "Debug the logic", ASSESSMENT: "Assessment" };
export const DIFFICULTY: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
export const LANGUAGE_NAMES: Record<string, string> = { FLOWCHART: "Flowchart", PYTHON: "Python", JAVASCRIPT: "JavaScript" };
export const STATUS_NAMES: Record<string, string> = { DRAFT: "In progress", FAILED: "Not passed yet", PASSED: "Passed", NEEDS_REVISION: "Needs revision", SUBMITTED: "Submitted" };
export const StatusBadge = ({ status }: { status: string | null }) => { const tr = useTr(); return <Badge tone={status === "PASSED" ? "good" : status === "NEEDS_REVISION" || status === "FAILED" ? "warn" : "neutral"}>{tr(status ? STATUS_NAMES[status] : "Not started")}</Badge>; };
export const date = (d: Date | string | null | undefined, time = false) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "");
