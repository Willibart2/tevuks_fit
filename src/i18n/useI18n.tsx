import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Lang } from '../data/types';
import { formatDate, formatNumber, translate, type DateStyle, type Params } from './index';

interface I18n {
  lang: Lang;
  t: (key: string, params?: Params) => string;
  num: (value: number, maxFractionDigits?: number) => string;
  date: (date: Date, style?: DateStyle) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo<I18n>(
    () => ({
      lang,
      t: (key, params) => translate(lang, key, params),
      num: (v, d) => formatNumber(lang, v, d),
      date: (d, s) => formatDate(lang, d, s),
    }),
    [lang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n outside I18nProvider');
  return ctx;
}
