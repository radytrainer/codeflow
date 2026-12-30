"use client";
import { useContext } from "react";
import { LanguageContext } from "./provider";
export const useTr = () => useContext(LanguageContext).tr;
export const useLocale = () => useContext(LanguageContext).locale;
