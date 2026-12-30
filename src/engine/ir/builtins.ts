/** Built-in functions available in every language: name -> [min args, max args]. */
export const BUILTINS: Record<string, [number, number]> = {
  len: [1, 1], int: [1, 1], float: [1, 1], str: [1, 1], abs: [1, 1], round: [1, 2],
  min: [1, 20], max: [1, 20], sum: [1, 1], sqrt: [1, 1], floor: [1, 1], ceil: [1, 1],
  upper: [1, 1], lower: [1, 1], trim: [1, 1],
};
export const isBuiltin = (name: string) => Object.hasOwn(BUILTINS, name);

const words = (s: string) => new Set(s.split(" "));
export const RESERVED = words(
  "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield " +
  "case catch const debugger default delete do enum export extends false function implements instanceof interface let new null package private protected public static super switch this throw true typeof var void undefined NaN Infinity arguments eval",
);
/** Names the generated code itself relies on. */
export const HELPER_NAMES = words("int float str len input print range math console prompt Math Number String");
