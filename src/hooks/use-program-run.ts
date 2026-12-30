"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type ExecEvent, type InputRequest, interpret } from "@/engine/interpreters/interpreter";
import type { Program } from "@/engine/ir/types";
import { narrate, statementsById } from "@/engine/learning/narrate";

export type RunStatus = "idle" | "running" | "paused" | "waiting" | "done" | "error";
type State = { status: RunStatus; events: ExecEvent[]; cursor: number; request: InputRequest | null };
const IDLE: State = { status: "idle", events: [], cursor: -1, request: null };
/** Every step is stored for replay, so the visual debugger stops earlier than the grader. */
const VISUAL_STEPS = 3000;
export const SPEEDS = [{ label: "Slow", ms: 3500 }, { label: "Normal", ms: 1800 }, { label: "Fast", ms: 400 }, { label: "Instant", ms: 0 }];

/** Visual debugger state: plays interpreter events forwards, one step at a time or backwards. */
export function useProgramRun(program: Program | null) {
  const [state, setState] = useState<State>(IDLE);
  const [speed, setSpeed] = useState(1800), [explain, setExplain] = useState(true);
  const [prepared, setPrepared] = useState("");
  const gen = useRef<ReturnType<typeof interpret> | null>(null);
  const live = useRef<State>(IDLE), queue = useRef<string[]>([]);
  const set = useCallback((s: State) => { live.current = s; setState(s); }, []);
  const reset = useCallback(() => { gen.current = null; set(IDLE); }, [set]);
  // A changed program makes the recorded run meaningless.
  useEffect(() => { gen.current = null; live.current = IDLE; setState(IDLE); }, [program]);

  const begin = useCallback(() => {
    if (!program) return false;
    gen.current = interpret(program, { maxSteps: VISUAL_STEPS });
    queue.current = prepared.split("\n").map((s) => s.trim()).filter(Boolean);
    live.current = { ...IDLE, status: "paused" };
    return true;
  }, [program, prepared]);

  /** Moves one event ahead and returns the new state without rendering. */
  const step = useCallback((s: State, answer?: string): State => {
    if (s.cursor < s.events.length - 1) {
      const cursor = s.cursor + 1, k = s.events[cursor].kind;
      return { ...s, cursor, status: k === "end" ? "done" : k === "error" ? "error" : s.status, request: null };
    }
    if (!gen.current) return s;
    let r = answer === undefined ? gen.current.next() : gen.current.next(answer);
    while (!r.done && r.value.kind === "need-input") {
      if (!queue.current.length) return { ...s, status: "waiting", request: r.value };
      r = gen.current.next(queue.current.shift()!);
    }
    if (r.done) return s;
    const e = r.value as ExecEvent;
    s.events.push(e);
    return { ...s, cursor: s.events.length - 1, request: null, status: e.kind === "end" ? "done" : e.kind === "error" ? "error" : s.status };
  }, []);
  const instant = useCallback((s: State) => { let c = s; while (c.status === "running") c = step(c); return c; }, [step]);

  useEffect(() => {
    if (state.status !== "running") return;
    const t = setTimeout(() => set(speed === 0 ? instant(live.current) : step(live.current)), speed);
    return () => clearTimeout(t);
  }, [state, speed, step, set, instant]);

  const statements = useMemo(() => (program ? statementsById(program) : null), [program]);
  const story = useMemo(() => (statements ? narrate(statements, state.events, state.cursor, state.request) : null), [statements, state]);
  const answered = useRef<RunStatus>("running");
  return {
    ...state, story, explain, setExplain,
    /** The block to highlight: the one that waits for input, or the one that just ran. */
    focus: state.request?.nodeId ?? state.events[state.cursor]?.nodeId ?? null,
    speed, setSpeed, prepared, setPrepared, reset,
    current: state.events[state.cursor] ?? null,
    history: state.events.slice(0, state.cursor + 1),
    run: () => { if (begin()) { answered.current = "running"; set({ ...live.current, status: "running" }); } },
    pause: () => live.current.status === "running" && set({ ...live.current, status: "paused" }),
    resume: () => { if (live.current.status === "paused") { answered.current = "running"; set({ ...live.current, status: "running" }); } },
    next: () => {
      answered.current = "paused";
      if (live.current.status === "idle" && !begin()) return;
      if (live.current.status === "waiting") return;
      set(step({ ...live.current, status: live.current.status === "running" ? "paused" : live.current.status }));
    },
    previous: () => { const s = live.current; if (s.cursor > 0 && s.status !== "waiting") set({ ...s, cursor: s.cursor - 1, status: "paused", request: null }); },
    answer: (v: string) => { if (live.current.status === "waiting") set(step({ ...live.current, status: answered.current }, v)); },
  };
}
export type ProgramRun = ReturnType<typeof useProgramRun>;
/** On a phone the flowchart and the console are separate views. This opens the console while the program waits for an answer. */
export function useConsoleForInput(run: ProgramRun, view: string, setView: (v: string) => void) {
  const waiting = !!run.request, now = useRef({ view, setView }), back = useRef(false);
  useEffect(() => { now.current = { view, setView }; });
  useEffect(() => {
    if (waiting && now.current.view === "flow") { back.current = true; now.current.setView("console"); }
    if (!waiting && back.current) { back.current = false; if (now.current.view === "console") now.current.setView("flow"); }
  }, [waiting]);
}
