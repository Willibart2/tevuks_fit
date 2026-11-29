import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/useI18n';

interface Props {
  value: number;
  onChange: (v: number) => void;
  /** Target value: highlighted in the quick row. */
  target: number;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  /** Show quick choices around the target. */
  quick?: boolean;
}

/**
 * Big value with − / +. Three fast ways to change it (SPEC):
 * a quick-choice row, tapping the number to type it, and holding − / +.
 */
export function NumberInput({ value, onChange, target, min = 0, max = 999, step = 1, label, quick = true }: Props) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const valueRef = useRef(value);
  valueRef.current = value;
  const hold = useRef<{ timeout?: number; interval?: number }>({});

  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const change = (delta: number) => onChange(clamp(valueRef.current + delta));

  const startHold = (delta: number) => {
    change(delta);
    stopHold();
    hold.current.timeout = window.setTimeout(() => {
      hold.current.interval = window.setInterval(() => change(delta), 90);
    }, 450);
  };
  const stopHold = () => {
    window.clearTimeout(hold.current.timeout);
    window.clearInterval(hold.current.interval);
  };
  useEffect(() => stopHold, []);

  const quickValues = quick
    ? [target - 3 * step, target - 2 * step, target - step, target, target + step].filter((v) => v >= min && v <= max)
    : [];

  return (
    <div className="number-input">
      <div className="number-row">
        <button
          type="button"
          className="step-btn"
          aria-label={`${label} −${step}`}
          onPointerDown={() => startHold(-step)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          −
        </button>
        {editing ? (
          <input
            className="number-edit"
            type="number"
            inputMode="numeric"
            autoFocus
            aria-label={label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              const v = Number(draft);
              if (draft !== '' && Number.isFinite(v)) onChange(clamp(Math.round(v)));
              setEditing(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <button
            type="button"
            className="number-value"
            aria-label={`${label}: ${value}. ${t('player.tapToType')}`}
            onClick={() => {
              setDraft(String(value));
              setEditing(true);
            }}
          >
            <span className="number-big">{value}</span>
            <span className="number-label">{label}</span>
          </button>
        )}
        <button
          type="button"
          className="step-btn"
          aria-label={`${label} +${step}`}
          onPointerDown={() => startHold(step)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          +
        </button>
      </div>
      {quickValues.length > 0 && (
        <div className="quick-row" role="group" aria-label={t('player.quickChoice')}>
          {quickValues.map((v) => (
            <button
              key={v}
              type="button"
              className={`chip ${v === value ? 'chip-selected' : ''} ${v === target ? 'chip-target' : ''}`}
              onClick={() => onChange(v)}
            >
              {v}
              {v === target ? ' ✓' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
