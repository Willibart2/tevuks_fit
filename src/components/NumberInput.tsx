import { useEffect, useRef, useState } from 'react';

interface Props {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
}

/**
 * Big number field that can be typed into directly (tap → keypad opens, the
 * value is selected so the new number replaces it), with − / + on the sides.
 * Holding − / + counts fast.
 */
export function NumberInput({ value, onChange, min = 0, max = 999, step = 1, label }: Props) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  const hold = useRef<{ timeout?: number; interval?: number }>({});

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const change = (delta: number) => onChange(clamp(valueRef.current + delta));
  const stopHold = () => {
    window.clearTimeout(hold.current.timeout);
    window.clearInterval(hold.current.interval);
  };
  const startHold = (delta: number) => {
    change(delta);
    stopHold();
    hold.current.timeout = window.setTimeout(() => {
      hold.current.interval = window.setInterval(() => change(delta), 90);
    }, 450);
  };
  useEffect(() => stopHold, []);

  const commit = (text: string) => {
    const v = Number(text);
    if (text !== '' && Number.isFinite(v)) onChange(clamp(Math.round(v)));
    else setDraft(String(valueRef.current));
  };

  const stepProps = (delta: number) => ({
    type: 'button' as const,
    className: 'step-btn',
    'aria-label': `${label} ${delta > 0 ? '+' : '−'}${Math.abs(delta)}`,
    onPointerDown: () => startHold(delta),
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div className="number-input">
      <div className="number-row">
        <button {...stepProps(-step)}>−</button>
        <label className="number-value">
          <input
            className="number-field"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            aria-label={label}
            value={draft}
            onFocus={(e) => {
              setFocused(true);
              e.target.select();
            }}
            onChange={(e) => {
              const text = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
              setDraft(text);
              if (text !== '') onChange(clamp(Number(text)));
            }}
            onBlur={(e) => {
              setFocused(false);
              commit(e.target.value);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
          <span className="number-label">{label}</span>
        </label>
        <button {...stepProps(step)}>+</button>
      </div>
    </div>
  );
}
