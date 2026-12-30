"use client";
import { CodeEditor } from "@/components/code-editor/code-editor";
import type { CodeLanguage } from "@/features/execution/code-runner";
export const SourceView = ({ source, language }: { source: string; language: CodeLanguage }) => <div className="h-96 overflow-hidden rounded-lg border" data-testid="submitted-code"><CodeEditor value={source} language={language} label="Submitted code" /></div>;
