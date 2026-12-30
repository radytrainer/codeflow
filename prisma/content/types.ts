export type Section =
  | { kind: "text"; title: string; text: string }
  | { kind: "example"; title: string; python: string; inputs?: string[]; note: string }
  | { kind: "quiz"; question: string; options: string[]; answer: string; explain: string }
  | { kind: "order"; prompt: string; items: string[] };
export interface LessonSpec { title: string; summary: string; minutes: number; sections: Section[] }
export interface TaskSpec { kind: "choice" | "text" | "order"; prompt: string; options?: string[]; answer: string; explanation: string }
export interface MissionSpec {
  title: string;
  problem: string;
  mode: "BUILD" | "CODE" | "PREDICT" | "DEBUG" | "ASSESSMENT";
  kind?: "PRACTICE" | "CHALLENGE" | "ASSESSMENT";
  difficulty?: "EASY" | "MEDIUM" | "HARD";
  concept: string;
  /** Reference solution, or the program to read for Predict missions. */
  python?: string;
  /** Broken program for Debug missions. */
  broken?: string;
  /** Inputs of each test case. Expected output is computed from the solution. */
  tests?: string[][];
  required?: string[];
  hints?: string[];
  explanation: string;
  /** Predict questions whose answers are computed: output, iterations, decisions, var:name. */
  ask?: string[];
  tasks?: TaskSpec[];
}
export interface LevelSpec { title: string; introduction: string; objectives: string[]; topics: string[]; summary: string; lessons: LessonSpec[]; missions: MissionSpec[] }
export const q = (prompt: string, options: string[], answer: string, explanation: string): TaskSpec => ({ kind: "choice", prompt, options, answer, explanation });
