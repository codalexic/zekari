"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { STRINGS, type Lang, type Strings } from "./strings";

type LangContextValue = {
  lang: Lang;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  t: Strings;
};

const LangContext = createContext<LangContextValue>({
  lang: "ka",
  setLang: () => {},
  toggleLang: () => {},
  t: STRINGS.ka,
});

const STORAGE_KEY = "zekari_lang";

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ka");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "ka" || saved === "en") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "ka" ? "en" : "ka");
  }, [lang, setLang]);

  return (
    <LangContext.Provider value={{ lang, setLang, toggleLang, t: STRINGS[lang] }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
