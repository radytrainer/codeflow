import { use } from "react";
import { getLocale, getTr } from "./server";
/** The same hooks for components that are rendered on the server. package.json picks the right file. */
export const useTr = () => use(getTr());
export const useLocale = () => use(getLocale());
