import { LANGS, type Lang } from '../data/types';
import { useI18n } from '../i18n/useI18n';

export function LanguagePicker({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const { t } = useI18n();
  return (
    <div className="choice-list" role="radiogroup" aria-label={t('settings.language')}>
      {LANGS.map((l) => (
        <button
          key={l}
          role="radio"
          aria-checked={value === l}
          className={`choice ${value === l ? 'selected' : ''}`}
          onClick={() => onChange(l)}
          lang={l}
        >
          {t(`lang.${l}`)}
        </button>
      ))}
    </div>
  );
}
