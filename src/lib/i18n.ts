import { Platform } from 'react-native';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@shared/i18n/en.json';
import fr from '@shared/i18n/fr.json';
import nl from '@shared/i18n/nl.json';

const LANGUAGE_KEY = 'language';

const resources = {
  en: { translation: en },
  fr: { translation: fr },
  nl: { translation: nl },
};

function getSavedLanguage(): string | null {
  try {
    return Platform.OS === 'web'
      ? localStorage.getItem(LANGUAGE_KEY)
      : SecureStore.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
}

/** The language chosen in the app, else the first one of the phone that we have. */
export function getInitialLanguage(): string {
  const wanted = [getSavedLanguage(), ...getLocales().map((locale) => locale.languageCode)];
  return wanted.find((lng) => lng && lng in resources) ?? 'en';
}

// eslint-disable-next-line import/no-named-as-default-member -- i18next's own API
void i18n.use(initReactI18next).init({
  resources,
  lng: getInitialLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setLanguage(lng: string) {
  void i18n.changeLanguage(lng);
  if (Platform.OS === 'web') {
    localStorage.setItem(LANGUAGE_KEY, lng);
  } else {
    SecureStore.setItem(LANGUAGE_KEY, lng);
  }
}

export default i18n;
