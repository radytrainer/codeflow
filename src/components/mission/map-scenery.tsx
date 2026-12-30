import type { CSSProperties } from "react";
type Kind = "tree" | "pine" | "wave" | "boat" | "cactus" | "mesa" | "crystal" | "palm" | "peak" | "cloud" | "tower" | "bush";
const hills = {
  soft: ["M0 38C18 24 34 46 54 36S86 24 100 34V100H0Z", "M0 72C20 60 42 80 62 68S90 62 100 70V100H0Z"],
  water: ["M0 40Q6 37 12 40T25 40T38 40T50 40T62 40T75 40T88 40T100 40V100H0Z", "M0 72Q6 69 12 72T25 72T38 72T50 72T62 72T75 72T88 72T100 72V100H0Z"],
  steps: ["M0 34H14L18 44H36L40 30H60L64 42H82L86 34H100V100H0Z", "M0 74H22L26 66H46L50 76H72L76 68H100V100H0Z"],
  peaks: ["M0 44L12 26L22 40L36 18L50 42L64 24L78 42L90 28L100 40V100H0Z", "M0 76L16 64L30 76L48 62L66 76L82 66L100 76V100H0Z"],
};
/** One landscape per level. Extra levels start again from the first. White text on every colour passes 4.5:1. */
export const WORLDS: { color: string; hills: string[]; props: Kind[] }[] = [
  { color: "#15803d", hills: hills.soft, props: ["tree", "bush", "tree"] },
  { color: "#1d66c9", hills: hills.water, props: ["boat", "wave", "wave"] },
  { color: "#a16207", hills: hills.soft, props: ["cactus", "bush", "cactus"] },
  { color: "#c2410c", hills: hills.steps, props: ["mesa", "cactus", "mesa"] },
  { color: "#7c3aed", hills: hills.peaks, props: ["crystal", "crystal", "bush"] },
  { color: "#0f766e", hills: hills.water, props: ["palm", "wave", "palm"] },
  { color: "#475f8a", hills: hills.peaks, props: ["pine", "peak", "pine"] },
  { color: "#be185d", hills: hills.steps, props: ["tower", "cloud", "tower"] },
];
const A = "var(--prop-1)", B = "var(--prop-2)";
const ART: Record<Kind, React.ReactNode> = {
  tree: <><path d="M29 42h6v20h-6z" fill={B} /><circle cx="32" cy="28" r="18" fill={A} /><circle cx="22" cy="36" r="10" fill={A} /><circle cx="38" cy="22" r="6" fill={B} opacity=".45" /></>,
  bush: <><circle cx="22" cy="52" r="10" fill={A} /><circle cx="36" cy="48" r="13" fill={A} /><circle cx="48" cy="54" r="8" fill={B} /></>,
  pine: <><path d="M29 50h6v12h-6z" fill={B} /><path d="M32 6L46 28H18ZM32 20L50 44H14ZM32 32L54 54H10Z" fill={A} /></>,
  wave: <path d="M6 40q8-9 16 0t16 0t16 0M14 52q8-9 16 0t16 0" fill="none" stroke={A} strokeWidth="4" strokeLinecap="round" />,
  boat: <><path d="M10 46H54L46 58H18Z" fill={B} /><path d="M33 8V42H54ZM29 16V42H14Z" fill={A} /></>,
  cactus: <path d="M32 62V14M32 44H18V28M32 38H46V24" fill="none" stroke={A} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />,
  mesa: <><path d="M10 62L18 26H44L54 62Z" fill={A} /><path d="M18 26H44L46 34H16ZM13 48H50L52 54H12Z" fill={B} /></>,
  crystal: <><path d="M32 6L44 24L36 62H28L20 24Z" fill={A} /><path d="M32 6L44 24L36 62L32 24Z" fill={B} /><path d="M12 38L18 32L24 62H16ZM52 34L58 42L50 62H42Z" fill={A} /></>,
  palm: <><path d="M30 62C28 46 30 34 34 24" fill="none" stroke={B} strokeWidth="5" strokeLinecap="round" /><path d="M34 24C24 12 14 16 10 26C20 20 28 22 34 24C32 10 44 4 54 12C44 12 38 18 34 24C46 18 56 24 56 36C50 28 42 26 34 24Z" fill={A} /></>,
  peak: <><path d="M4 62L28 16L42 40L48 32L62 62Z" fill={A} /><path d="M28 16L36 30L30 28L26 34L20 31Z" fill="var(--card)" /></>,
  cloud: <><circle cx="22" cy="40" r="11" fill={A} /><circle cx="36" cy="34" r="14" fill={A} /><rect x="12" y="38" width="44" height="13" rx="6.5" fill={A} /></>,
  tower: <><path d="M18 62V24H14V12H22V18H28V12H36V18H42V12H50V24H46V62Z" fill={A} /><path d="M28 62V50a4 4 0 0 1 8 0V62ZM28 30h8v8h-8z" fill={B} /></>,
};
export const Prop = ({ kind, style }: { kind: Kind; style: CSSProperties }) => <svg viewBox="0 0 64 64" className="absolute size-16 -translate-x-1/2" style={style}>{ART[kind]}</svg>;
