import { describe, expect, test } from 'vitest';
import { dictionaries, formatNumber, translate } from './index';
import { LANGS } from '../data/types';

type Dict = { [k: string]: string | Dict };
function flatten(d: Dict, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(d)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}
const baseKey = (k: string) => k.replace(/_(zero|one|two|few|many|other)$/, '');
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  const flat = Object.fromEntries(LANGS.map((l) => [l, flatten(dictionaries[l])])) as Record<string, Record<string, string>>;

  test.each(LANGS)('%s has every key that English has (and no extra keys)', (lang) => {
    const en = new Set(Object.keys(flat.en).map(baseKey));
    const other = new Set(Object.keys(flat[lang]).map(baseKey));
    expect([...en].filter((k) => !other.has(k))).toEqual([]);
    expect([...other].filter((k) => !en.has(k))).toEqual([]);
  });

  test.each(LANGS)('%s uses the same placeholders', (lang) => {
    for (const [key, value] of Object.entries(flat[lang])) {
      const enValue = flat.en[key] ?? flat.en[`${baseKey(key)}_other`];
      expect(placeholders(value), `${lang}:${key}`).toEqual(placeholders(enValue));
    }
  });

  test.each(LANGS)('%s has no empty strings', (lang) => {
    for (const [key, value] of Object.entries(flat[lang])) expect(value.trim(), key).not.toBe('');
  });

  test('missing keys fall back to English, then to the key', () => {
    expect(translate('lt', 'nav.today')).toBe('Šiandien');
    expect(translate('lt', 'does.not.exist')).toBe('does.not.exist');
  });

  test('Lithuanian plural forms', () => {
    expect(translate('lt', 'today.startsIn', { count: 1 })).toContain('1 dienos');
    expect(translate('lt', 'today.startsIn', { count: 3 })).toContain('3 dienų');
    expect(translate('lt', 'today.startsIn', { count: 11 })).toContain('11 dienų');
    expect(translate('lt', 'today.startsIn', { count: 21 })).toContain('21 dienos');
    expect(translate('de', 'today.startsIn', { count: 1 })).toContain('1 Tag.');
    expect(translate('de', 'today.startsIn', { count: 2 })).toContain('2 Tagen');
  });
});

describe('number formatting', () => {
  test('thousands follow the language (SPEC: 1.200 m de, 1 200 m lt)', () => {
    expect(formatNumber('de', 1200)).toBe('1.200');
    expect(formatNumber('lt', 1200).replace(/\s/g, ' ')).toBe('1 200');
    expect(formatNumber('en', 1200)).toBe('1,200');
  });
  test('decimals', () => {
    expect(formatNumber('de', 2.5)).toBe('2,5');
    expect(formatNumber('lt', 2.5)).toBe('2,5');
    expect(formatNumber('en', 2.5)).toBe('2.5');
  });
});
