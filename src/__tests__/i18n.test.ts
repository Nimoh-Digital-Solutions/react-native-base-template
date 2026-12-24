import fs from 'fs';
import path from 'path';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import i18n, { getInitialLanguage } from '@/lib/i18n';
import en from '@shared/i18n/en.json';
import fr from '@shared/i18n/fr.json';
import nl from '@shared/i18n/nl.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>(
    (all, [key, value]) =>
      typeof value === 'string'
        ? { ...all, [prefix + key]: value }
        : { ...all, ...flatten(value, `${prefix}${key}.`) },
    {},
  );
}

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(file);
    return /\.tsx?$/.test(entry.name) ? [fs.readFileSync(file, 'utf-8')] : [];
  });
}

/** Everything in the code that looks like a key, for example 'auth.login.title'. */
function usedKeys(): string[] {
  const shared = path.dirname(require.resolve('@shared/index'));
  const code = [...sources(path.join(__dirname, '..')), ...sources(shared)].join('\n');
  const sections = Object.keys(en).join('|');
  const keys = code.match(new RegExp(`(?<=')(${sections})(\\.[A-Za-z]+)+(?=')`, 'g')) ?? [];
  // 'auth.ok' is a message of the WebSocket
  return [...new Set(keys)].filter((key) => key !== 'auth.ok').sort();
}

const languages: [string, Record<string, string>][] = [
  ['en', flatten(en)],
  ['fr', flatten(fr)],
  ['nl', flatten(nl)],
];

it.each(languages)('has a translation in %s for every key in the code', (_, texts) => {
  const missing = usedKeys().filter((key) => !(key in texts) && !(`${key}_other` in texts));
  expect(missing).toEqual([]);
});

it('has no translations that nothing uses', () => {
  const used = new Set(usedKeys());
  const unused = Object.keys(flatten(en)).filter((key) => !used.has(key.replace(/_(one|other)$/, '')));
  expect(unused).toEqual([]);
});

it.each(languages)('uses the same values in %s as in English', (_, texts) => {
  const values = (all: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(all).map(([key, text]) => [key, (text.match(/{{\w+}}/g) ?? []).sort().join()]),
    );
  expect(values(texts)).toEqual(values(flatten(en)));
});

describe('language at the first start', () => {
  const phone = (...codes: string[]) =>
    jest.mocked(getLocales).mockReturnValueOnce(codes.map((languageCode) => ({ languageCode })) as never);

  it('follows the phone', () => {
    phone('de', 'nl');
    expect(getInitialLanguage()).toBe('nl');
  });

  it('is English when we do not have the language of the phone', () => {
    phone('de');
    expect(getInitialLanguage()).toBe('en');
  });

  it('is the one the user chose', () => {
    phone('nl');
    jest.mocked(SecureStore.getItem).mockReturnValueOnce('fr');
    expect(getInitialLanguage()).toBe('fr');
  });
});

it('shows texts instead of keys', () => {
  expect(i18n.t('auth.login.title')).toBe('Sign in');
});
