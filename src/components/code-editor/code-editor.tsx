"use client";
import Editor, { loader, type Monaco, type OnMount } from "@monaco-editor/react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { CodeLanguage } from "@/features/execution/code-runner";
import { addPythonSuggestions } from "./python-suggestions";
import { useTr } from "#tr";
// The address must be complete: Monaco's JavaScript worker cannot load its files from a relative one.
if (typeof window !== "undefined") loader.config({ paths: { vs: `${window.location.origin}/monaco/vs` } });

const FONT = "'JetBrains Mono Variable'";
function prepare(m: Monaco) {
  m.editor.defineTheme("codeflow-light", { base: "vs", inherit: true, rules: [], colors: { "editor.background": "#ffffff", "editorLineNumber.foreground": "#7d8c84" } });
  m.editor.defineTheme("codeflow-dark", { base: "vs-dark", inherit: true, rules: [], colors: { "editor.background": "#161e1a", "editorLineNumber.foreground": "#70837a" } });
  // CodeFlow reports its own problems, so Monaco's JavaScript project checks are not needed.
  m.languages.typescript.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
  addPythonSuggestions(m);
  // Monaco measures letters once. If the web font arrives later, the cursor would stand beside the text.
  void document.fonts.load(`14px ${FONT}`).then(() => m.editor.remeasureFonts()).catch(() => {});
}
type Instance = Parameters<OnMount>[0];
export interface Problem { line?: number; column?: number; message: string; severity: string }
const NONE: Problem[] = [], lf = (s: string) => s.replace(/\r\n?/g, "\n");
export interface CodeEditorProps { value: string; language: CodeLanguage; onChange?: (v: string) => void; onRun?: () => void; activeLine?: number | null; problems?: Problem[]; label: string; status?: boolean }
export function CodeEditor({ value, language, onChange, onRun, activeLine, problems = NONE, label, status }: CodeEditorProps) {
  const tr = useTr();
  const { resolvedTheme } = useTheme(), editable = !!onChange;
  const ref = useRef<{ editor: Instance; monaco: Monaco; marks: ReturnType<Instance["createDecorationsCollection"]> } | null>(null);
  const latest = useRef({ value, onChange, onRun }), place = useRef<HTMLSpanElement>(null), trRef = useRef(tr);
  useEffect(() => { trRef.current = tr; }, [tr]);
  useEffect(() => { latest.current = { value, onChange, onRun }; });

  // The editor owns its text. `sent` holds what it reported and the page has not returned yet, so that a slow page
  // never puts older text back while someone is typing. Any other value is a change from outside.
  const sent = useRef<string[]>([]), quiet = useRef(false), shownLanguage = useRef(language);
  const apply = useCallback((text: string, fresh: boolean) => {
    const editor = ref.current?.editor, model = editor?.getModel();
    if (!editor || !model || lf(model.getValue()) === lf(text)) return;
    quiet.current = true;
    if (fresh || editor.getOption(ref.current!.monaco.editor.EditorOption.readOnly)) model.setValue(lf(text));
    else { editor.pushUndoStop(); editor.executeEdits("codeflow", [{ range: model.getFullModelRange(), text: lf(text), forceMoveMarkers: true }]); editor.pushUndoStop(); }
    quiet.current = false;
  }, []);
  useEffect(() => {
    const fresh = shownLanguage.current !== language, i = sent.current.indexOf(value);
    shownLanguage.current = language;
    if (i >= 0 && !fresh) { sent.current.splice(0, i); return; }
    sent.current = [];
    apply(value, fresh);
  }, [value, language, apply]);
  const changed = useCallback((v?: string) => { if (quiet.current) return; const text = lf(v ?? ""); sent.current.push(text); latest.current.onChange?.(text); }, []);

  const paint = useCallback(() => {
    const r = ref.current, model = r?.editor.getModel();
    if (!r || !model) return;
    const max = model.getLineCount(), line = activeLine && activeLine <= max ? activeLine : null;
    r.marks.set(line ? [{ range: new r.monaco.Range(line, 1, line, 1), options: { isWholeLine: true, className: "line-active" } }] : []);
    if (line) r.editor.revealLineInCenterIfOutsideViewport(line);
    r.monaco.editor.setModelMarkers(model, "codeflow", problems.filter((p) => p.line && p.line <= max).map((p) => ({
      startLineNumber: p.line!, endLineNumber: p.line!, startColumn: p.column ?? 1, endColumn: model.getLineMaxColumn(p.line!), message: p.message, severity: p.severity === "error" ? r.monaco.MarkerSeverity.Error : r.monaco.MarkerSeverity.Warning,
    })));
  }, [activeLine, problems]);
  const painter = useRef(paint);
  useEffect(() => { painter.current = paint; paint(); }, [paint]);

  const mount = useCallback<OnMount>((editor, monaco) => {
    ref.current = { editor, monaco, marks: editor.createDecorationsCollection() };
    quiet.current = true; editor.getModel()?.setEOL(monaco.editor.EndOfLineSequence.LF); quiet.current = false;
    apply(latest.current.value, true);
    if (latest.current.onRun) editor.addAction({ id: "codeflow.run", label: trRef.current("Run code"), keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter], run: () => latest.current.onRun?.() });
    // Monaco skips the indent after a colon when Enter comes before it has coloured the line, for example on a slow computer.
    editor.onDidChangeModelContent((e) => {
      const model = editor.getModel(), c = e.changes[0];
      if (e.isUndoing || e.isRedoing || e.isFlush || quiet.current || e.changes.length > 1 || !/^\r?\n[ \t]*$/.test(c.text) || model?.getLanguageId() !== "python") return;
      queueMicrotask(() => {
        const at = editor.getPosition(), line = at && at.lineNumber > 1 ? model.getLineContent(at.lineNumber - 1) : "", indent = /^\s*/.exec(line)![0];
        if (!at || at.lineNumber !== c.range.startLineNumber + 1 || !/^\s*(def|class|for|if|elif|else|while|try|with|finally|except|match|case)\b.*:\s*$/.test(line) || model.getLineContent(at.lineNumber).slice(0, at.column - 1) !== indent) return;
        editor.executeEdits("codeflow", [{ range: new monaco.Range(at.lineNumber, at.column, at.lineNumber, at.column), text: "    ", forceMoveMarkers: true }], [new monaco.Selection(at.lineNumber, at.column + 4, at.lineNumber, at.column + 4)]);
      });
    });
    // Written directly, because moving the cursor must not render the page.
    const where = () => { const p = editor.getPosition(); if (place.current && p) place.current.textContent = trRef.current("Line {line}, column {column}", { line: p.lineNumber, column: p.column }); };
    editor.onDidChangeCursorPosition(where); where();
    painter.current();
  }, [apply]);
  const options = useMemo(() => ({
    readOnly: !editable, domReadOnly: !editable, ariaLabel: label, minimap: { enabled: false }, fontSize: 14, fontFamily: `${FONT}, monospace`, lineNumbersMinChars: 3, scrollBeyondLastLine: false, automaticLayout: true,
    tabSize: language === "python" ? 4 : 2, insertSpaces: true, detectIndentation: false, wordWrap: "on" as const, padding: { top: 12, bottom: 12 }, renderLineHighlight: editable ? ("line" as const) : ("none" as const), autoIndent: "full" as const, fixedOverflowWidgets: true,
    smoothScrolling: true, cursorBlinking: "smooth" as const, bracketPairColorization: { enabled: true }, guides: { indentation: true }, stickyScroll: { enabled: false }, showDeprecated: false,
    // Enter always starts a new line. Tab accepts a suggestion.
    acceptSuggestionOnEnter: "off" as const, tabCompletion: "on" as const, placeholder: editable ? tr("Write your code here") : undefined,
  }), [editable, label, language, tr]);
  const editor = <Editor height="100%" language={language} defaultValue={value} theme={resolvedTheme === "dark" ? "codeflow-dark" : "codeflow-light"} beforeMount={prepare} onChange={changed} onMount={mount} loading={<p className="p-4 text-sm text-muted-foreground">{tr("Loading editor...")}</p>} options={options} />;
  if (!status) return editor;
  return <div className="flex h-full flex-col"><div className="min-h-0 flex-1">{editor}</div><p className="flex shrink-0 items-center justify-between gap-3 border-t px-3 py-1 text-xs text-muted-foreground"><span ref={place}>{tr("Line {line}, column {column}", { line: 1, column: 1 })}</span>{onRun && <span className="hidden sm:block">{tr("Ctrl + Enter runs the code")}</span>}</p></div>;
}
