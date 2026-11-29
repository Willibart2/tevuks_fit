import { useI18n } from '../i18n/useI18n';
import type { WeightOption } from '../logic/weights';
import { Sheet } from './Sheet';

export function platesText(o: WeightOption, t: (k: string, p?: Record<string, string | number>) => string, num: (v: number) => string) {
  if (o.perSide.length === 0) return t('player.noPlates');
  return t('player.platesPerSide', {
    plates: o.perSide.map((p) => t('player.plateFmt', { n: p.perSide, kg: num(p.kg) })).join(' + '),
  });
}

/** Choose a weight from the home equipment, or type any weight (hotel gym). */
export function WeightPicker({
  options,
  value,
  allowNone,
  onPick,
  onClose,
  title,
}: {
  title?: string;
  options: WeightOption[];
  value: number | undefined;
  allowNone: boolean;
  onPick: (kg: number | undefined) => void;
  onClose: () => void;
}) {
  const { t, num } = useI18n();
  return (
    <Sheet title={title ?? t('player.weightPick')} onClose={onClose}>
      <div className="weight-list">
        {allowNone && (
          <button type="button" className={`choice ${value === undefined ? 'selected' : ''}`} onClick={() => onPick(undefined)}>
            {t('player.bodyweight')}
          </button>
        )}
        {options.map((o) => (
          <button
            key={o.kg}
            type="button"
            className={`choice ${value === o.kg ? 'selected' : ''}`}
            onClick={() => onPick(o.kg)}
          >
            <span className="choice-main">{num(o.kg)} kg</span>
            <span className="choice-sub">{platesText(o, t, num)}</span>
          </button>
        ))}
      </div>
      <label className="field">
        <span>{t('player.otherWeight')}</span>
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          placeholder="kg"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const v = Number((e.target as HTMLInputElement).value.replace(',', '.'));
              if (v > 0) onPick(v);
            }
          }}
          onBlur={(e) => {
            const v = Number(e.target.value.replace(',', '.'));
            if (v > 0) onPick(v);
          }}
        />
      </label>
    </Sheet>
  );
}
