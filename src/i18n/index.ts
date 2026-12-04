import * as i18nextPkg from 'i18next';
import { initReactI18next } from 'react-i18next';
import { translations } from './translations';

const i18n = i18nextPkg.default;

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      fr: { translation: translations.fr },
      en: { translation: translations.en },
    },
    lng: 'fr',
    fallbackLng: 'fr',
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
