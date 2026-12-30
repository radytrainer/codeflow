/** CodeFlow shared Intermediate Representation (IR). Everything converts to or from this. */
export type BinOp = "+" | "-" | "*" | "/" | "//" | "%" | "**";
export type CmpOp = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in";

export type Expr =
  | { k: "num"; v: number; float?: boolean }
  | { k: "str"; v: string }
  | { k: "bool"; v: boolean }
  | { k: "null" }
  | { k: "var"; name: string }
  | { k: "list"; items: Expr[] }
  | { k: "index"; obj: Expr; index: Expr }
  | { k: "bin"; op: BinOp; l: Expr; r: Expr }
  | { k: "cmp"; op: CmpOp; l: Expr; r: Expr }
  | { k: "logic"; op: "and" | "or"; l: Expr; r: Expr }
  | { k: "not"; e: Expr }
  | { k: "neg"; e: Expr }
  | { k: "call"; name: string; args: Expr[] }
  | { k: "tpl"; parts: (string | Expr)[] };

export type InputType = "text" | "number" | "integer";
export type ArrayOpName = "append" | "insert" | "remove" | "pop" | "sort" | "reverse";

interface Base {
  id: string;
  /** 1-based source line when the program came from code. */
  line?: number;
}
export type AssignStmt = Base & { type: "assignment"; variable: string; indices?: Expr[]; value: Expr };
export type InputStmt = Base & { type: "input"; variable: string; inputType: InputType; prompt?: Expr };
export type OutputStmt = Base & { type: "output"; values: Expr[] };
export type IfStmt = Base & { type: "if"; condition: Expr; then: Stmt[]; else: Stmt[] };
export type WhileStmt = Base & { type: "while"; condition: Expr; body: Stmt[] };
export type ForStmt = Base & {
  type: "for"; variable: string; start: Expr; stop: Expr; step: Expr; inclusive: boolean; body: Stmt[];
};
export type ForEachStmt = Base & { type: "forEach"; variable: string; iterable: Expr; body: Stmt[] };
export type CallStmt = Base & { type: "call"; name: string; args: Expr[]; assignTo?: string };
export type ReturnStmt = Base & { type: "return"; value?: Expr };
export type ArrayStmt = Base & {
  type: "arrayOp"; op: ArrayOpName; array: string; index?: Expr; value?: Expr; assignTo?: string;
};
export type JumpStmt = Base & { type: "break" | "continue" };
export type Stmt =
  | AssignStmt | InputStmt | OutputStmt | IfStmt | WhileStmt | ForStmt | ForEachStmt
  | CallStmt | ReturnStmt | ArrayStmt | JumpStmt;

export type FunctionDef = Base & { name: string; params: string[]; body: Stmt[] };

export interface Program {
  version: 1;
  startId: string;
  endId: string;
  functions: FunctionDef[];
  body: Stmt[];
}

export interface Issue {
  severity: "error" | "warning";
  message: string;
  nodeId?: string;
  line?: number;
  column?: number;
}
export const hasErrors = (issues: Issue[]) => issues.some((i) => i.severity === "error");
