import React, { createContext, useContext } from "react";
import { ptBR } from "./pt-BR";
import { en } from "./en";
import { ptBR_settings } from "./pt-BR.settings";
import { en_settings } from "./en.settings";
import { ptBR_pages } from "./pt-BR.pages";
import { en_pages } from "./en.pages";
import { ptBR_controls } from "./pt-BR.controls";
import { en_controls } from "./en.controls";

export type UiLang = "pt-BR" | "en";

const dict: Record<UiLang, Record<string, string>> = {
  "pt-BR": { ...ptBR, ...ptBR_settings, ...ptBR_pages, ...ptBR_controls },
  en: { ...en, ...en_settings, ...en_pages, ...en_controls },
};

interface I18nCtx {
  lang: UiLang;
  setLang: (lang: UiLang) => void;
  t: (key: string) => string;
}

const Context = createContext<I18nCtx>({
  lang: "pt-BR",
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: UiLang;
  setLang: (lang: UiLang) => void;
  children: React.ReactNode;
}) {
  const t = (key: string) => dict[lang]?.[key] ?? dict["pt-BR"][key] ?? key;
  return <Context.Provider value={{ lang, setLang, t }}>{children}</Context.Provider>;
}

export function useI18n() {
  return useContext(Context);
}
