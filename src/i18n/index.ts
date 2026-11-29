// Minimal translation layer: three JSON dictionaries, English fallback,
// plural forms via Intl.PluralRules and locale-aware number/date formatting.
import lt from './lt.json';
import en from './en.json';
import de from './de.json';
import type { Lang } from '../data/types';

type Dict = { [key: string]: string | Dict };
export const dictionaries: Record<Lang, Dict> = { lt, en, de };

const LOCALES: Record<Lang, string> = { lt: 'lt-LT', en: 'en-GB', de: 'de-DE' };
export const locale = (lang: Lang) => LOCALES[lang];

function lookup(dict: Dict, key: string): string | undefined {
  let node: string | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export type Params = Record<string, string | number>;

export function translate(lang: Lang, key: string, params?: Params): string {
  let template: string | undefined;
  if (params && typeof params.count === 'number') {
    const form = new Intl.PluralRules(LOCALES[lang]).select(params.count);
    template =
      lookup(dictionaries[lang], `${key}_${form}`) ??
      lookup(dictionaries[lang], `${key}_other`) ??
      lookup(dictionaries.en, `${key}_${new Intl.PluralRules('en').select(params.count)}`) ??
      lookup(dictionaries.en, `${key}_other`);
  }
  template ??= lookup(dictionaries[lang], key) ?? lookup(dictionaries.en, key) ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = params[name];
    if (v === undefined) return m;
    return typeof v === 'number' ? formatNumber(lang, v) : v;
  });
}

export function formatNumber(lang: Lang, value: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat(LOCALES[lang], {
    maximumFractionDigits: maxFractionDigits,
    // Group thousands also for 4-digit numbers (1 200 m / 1.200 m)
    useGrouping: 'always',
  } as Intl.NumberFormatOptions).format(value);
}

export type DateStyle = 'long' | 'short' | 'day' | 'dayMonth';

export function formatDate(lang: Lang, date: Date, style: DateStyle = 'long'): string {
  const opts: Record<DateStyle, Intl.DateTimeFormatOptions> = {
    long: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    short: { day: 'numeric', month: 'numeric', year: 'numeric' },
    day: { weekday: 'short', day: 'numeric', month: 'short' },
    dayMonth: { day: 'numeric', month: 'short' },
  };
  return new Intl.DateTimeFormat(LOCALES[lang], opts[style]).format(date);
}

export function formatTime(lang: Lang, ms: number): string {
  return new Date(ms).toLocaleTimeString(LOCALES[lang], { hour: '2-digit', minute: '2-digit' });
}
