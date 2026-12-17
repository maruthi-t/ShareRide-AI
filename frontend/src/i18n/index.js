// frontend/src/i18n/index.js
// Initializes i18next with all 6 supported languages. Imported once
// in main.jsx before the app renders.

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';
import te from './te.json';
import ta from './ta.json';
import ml from './ml.json';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    kn: { translation: kn },
    hi: { translation: hi },
    te: { translation: te },
    ta: { translation: ta },
    ml: { translation: ml },
  },
  lng: localStorage.getItem('shareride_lang') || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes output
});

export default i18n;