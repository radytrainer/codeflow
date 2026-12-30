import type { Monaco } from "@monaco-editor/react";
/** Monaco knows Python's colours but not its words. These are the ones used in the course. */
const SNIPPETS: [string, string, string][] = [
  ["if", "if ${1:condition}:\n\t$0", "Decision"], ["if else", "if ${1:condition}:\n\t$2\nelse:\n\t$0", "Decision with two paths"], ["elif", "elif ${1:condition}:\n\t$0", "Another condition"], ["else", "else:\n\t$0", "Otherwise"],
  ["for", "for ${1:i} in range(${2:10}):\n\t$0", "Counting loop"], ["while", "while ${1:condition}:\n\t$0", "Loop with a condition"], ["def", "def ${1:name}(${2}):\n\t$0", "Function"],
];
const FUNCTIONS: [string, string][] = [
  ["print", "Show text or values"], ["input", "Ask the user for text"], ["int", "Convert to a whole number"], ["float", "Convert to a decimal number"], ["str", "Convert to text"], ["len", "Number of items or letters"],
  ["range", "Series of numbers"], ["round", "Round a number"], ["abs", "Distance from zero"], ["min", "Smallest value"], ["max", "Largest value"], ["sum", "Add all items"], ["sorted", "Sorted copy of a list"],
];
const WORDS = ["True", "False", "None", "and", "or", "not", "in", "return", "break", "continue", "pass"];
let added = false;
export function addPythonSuggestions(m: Monaco) {
  if (added) return;
  added = true;
  const K = m.languages.CompletionItemKind, asSnippet = m.languages.CompletionItemInsertTextRule.InsertAsSnippet;
  m.languages.registerCompletionItemProvider("python", {
    provideCompletionItems(model, at) {
      const w = model.getWordUntilPosition(at), before = model.getLineContent(at.lineNumber).slice(0, w.startColumn - 1);
      // Nothing useful can be suggested after a dot or inside a comment.
      if (/\.$|#/.test(before)) return { suggestions: [] };
      const range = new m.Range(at.lineNumber, w.startColumn, at.lineNumber, w.endColumn);
      return { suggestions: [
        ...(before.trim() ? [] : SNIPPETS.map(([label, insertText, detail]) => ({ label, insertText, detail, range, kind: K.Snippet, insertTextRules: asSnippet }))),
        ...FUNCTIONS.map(([label, detail]) => ({ label, detail, range, kind: K.Function, insertText: `${label}($0)`, insertTextRules: asSnippet })),
        ...WORDS.map((label) => ({ label, range, kind: K.Keyword, insertText: label })),
      ] };
    },
  });
}
