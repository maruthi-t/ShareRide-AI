// frontend/src/components/LanguageSwitcher.jsx

import { useLanguage } from '../context/LanguageContext.jsx';

export default function LanguageSwitcher() {
  const { language, setLanguage, SUPPORTED_LANGUAGES } = useLanguage();

  return (
    <select
      value={language}
      onChange={(e) => setLanguage(e.target.value)}
      style={{ width: 'auto', padding: '6px 10px', fontSize: '12px' }}
      aria-label="Select language"
    >
      {SUPPORTED_LANGUAGES.map((lang) => (
        <option key={lang.code} value={lang.code}>{lang.label}</option>
      ))}
    </select>
  );
}