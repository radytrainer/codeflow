import type { ReactNode } from "react";
/** Each new page slides in softly. */
export default function Template({ children }: { children: ReactNode }) { return <div className="page-in">{children}</div>; }
