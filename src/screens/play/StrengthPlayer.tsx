import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { exerciseCues, exerciseName, getExercise, variantName } from '../../data';
import type { AppSettings } from '../../db/db';
import { lastSetsForExercise, saveActive, saveSet } from '../../db/sessions';
import { db } from '../../db/db';
import { plan } from '../../data';
import { restartWeight } from '../../logic/progression';
import { useI18n } from '../../i18n/useI18n';
import { useTimer } from '../../lib/hooks';
import { signalReminder } from '../../lib/feedback';
import { pause, resume, startTimer, addTime } from '../../logic/timer';
import { nearestOption } from '../../logic/weights';
import { weightOptionsFor, weightOptional } from '../../player/context';
import {
  afterSet,
  currentBlock,
  isLastSetOfWorkout,
  skipBlock,
  suggestedTarget,
  suggestedWeight,
  swapExercise,
  swapOptions,
  type StrengthActive,
} from '../../player/engine';
import { BigTimer } from '../../components/BigTimer';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { VideoButtons } from '../../components/VideoButtons';
import { WeightPicker, platesText } from '../../components/WeightPicker';
import { PlayerTop } from './PlayerTop';

interface Props {
  active: StrengthActive;
  settings: AppSettings;
  now: number;
  onFinish: (a: StrengthActive) => void;
  onEnd: () => void;
}

export function StrengthPlayer({ active, settings, now, onFinish, onEnd }: Props) {
  const { t, lang, num } = useI18n();
  const prefs = { sound: settings.sound, vibration: settings.vibration };
  const block = currentBlock(active);
  const ex = getExercise(block.exerciseId)!;
  const unit = ex.reps.unit ?? 'reps';

  // Queries carry the exercise id, so results of the previous exercise are never used.
  const lastQ = useLiveQuery(
    async () => ({ id: block.exerciseId, sets: await lastSetsForExercise(block.exerciseId, active.sessionId) }),
    [block.exerciseId, active.sessionId],
  );
  const thisQ = useLiveQuery(
    async () => ({
      id: block.exerciseId,
      sets: (await lastSetsForExercise(block.exerciseId)).filter((x) => x.sessionId === active.sessionId),
    }),
    [block.exerciseId, active.sessionId, active.doneSets],
  );
  const progQ = useLiveQuery(async () => ({ id: block.exerciseId, rec: await db.progress.get(`ex:${block.exerciseId}`) }), [block.exerciseId]);
  const last = lastQ?.id === block.exerciseId ? lastQ.sets : undefined;
  const thisSession = thisQ?.id === block.exerciseId ? thisQ.sets : undefined;
  const accepted = progQ?.id === block.exerciseId ? progQ.rec : undefined;

  const weightOpts = useMemo(() => weightOptionsFor(ex, settings.equipment), [ex, settings.equipment]);

  /**
   * Starting weight: used earlier in this session, else an accepted
   * suggestion newer than the last session, else last time's weight
   * (90 % after a break of 10+ days). First time: none until he picks one.
   */
  const initialKg = useMemo(() => {
    if (!last || !thisSession || weightOpts.length === 0) return undefined;
    const here = thisSession.find((x) => x.weightKg !== undefined)?.weightKg;
    if (here !== undefined) return here;
    const lastKg = suggestedWeight(last);
    const lastDate = last[0]?.date ?? '';
    let kg = accepted?.weightKg !== undefined && accepted.since >= lastDate ? accepted.weightKg : lastKg;
    if (kg !== undefined && active.restart && kg === lastKg) kg = restartWeight(plan, weightOpts, kg);
    return kg === undefined ? undefined : (nearestOption(weightOpts, kg)?.kg ?? kg);
  }, [last, thisSession, accepted, weightOpts, active.restart]);

  const target = last ? suggestedTarget(ex, active.setIdx, last, weightOpts.length ? initialKg : undefined, block.variantId) : ex.reps.min;

  // Draft values for the current set: reset when the set changes; the weight is
  // kept while the exercise stays the same.
  const setKey = `${active.blockIdx}-${active.setIdx}-${block.exerciseId}-${block.variantId ?? ''}`;
  const exKey = `${active.blockIdx}-${block.exerciseId}`;
  const loaded = last !== undefined && thisSession !== undefined && progQ?.id === block.exerciseId;
  const [value, setValue] = useState(target);
  const [weight, setWeight] = useState<number | undefined>(undefined);
  const [clean, setClean] = useState(true);
  const [picker, setPicker] = useState<'weight' | 'swap' | null>(null);
  /** "Satz fertig" was tapped but the weight was still missing. */
  const [pendingLog, setPendingLog] = useState(false);
  // Reminder if "Set done" was not tapped for a while (SPEC feedback).
  const setShownAt = useRef({ key: '', at: Date.now(), reminded: false });
  if (setShownAt.current.key !== setKey) setShownAt.current = { key: setKey, at: Date.now(), reminded: false };
  const remindAfterMs = 4 * 60_000;
  const showReminder = active.stage === 'set' && now - setShownAt.current.at > remindAfterMs;
  useEffect(() => {
    if (showReminder && !setShownAt.current.reminded) {
      setShownAt.current.reminded = true;
      signalReminder(prefs);
    }
  });

  useEffect(() => {
    if (!loaded) return;
    setValue(active.heldSeconds ?? target);
    setClean(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setKey, loaded]);

  useEffect(() => {
    if (!loaded) return;
    setWeight(initialKg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exKey, loaded]);

  // Held seconds arrive after the hold timer: prefill.
  useEffect(() => {
    if (active.heldSeconds !== undefined) setValue(active.heldSeconds);
  }, [active.heldSeconds]);

  const snap = useTimer(active.timer, now, prefs, (s) => {
    if (!s.finished) return;
    if (active.stage === 'rest' || active.stage === 'warmup') {
      void saveActive<StrengthActive>({ ...active, stage: 'set', timer: null });
    } else if (active.stage === 'hold') {
      const total = active.timer!.steps.filter((st) => st.kind === 'hold').reduce((a, st) => a + st.durationMs, 0);
      void saveActive<StrengthActive>({ ...active, stage: 'set', timer: null, heldSeconds: Math.round(total / 1000 / (ex.perSide ? 2 : 1)) });
    }
  });

  const save = (a: StrengthActive) => saveActive(a);

  const needsWeight = weightOpts.length > 0 && !weightOptional(ex);
  const logSet = async (kg: number | undefined = weight) => {
    if (needsWeight && kg === undefined) {
      setPendingLog(true);
      setPicker('weight');
      return;
    }
    await saveSet({
      sessionId: active.sessionId,
      date: active.date,
      exerciseId: block.exerciseId,
      variantId: block.variantId,
      setIndex: active.setIdx,
      reps: unit === 'reps' ? value : undefined,
      seconds: unit === 'seconds' ? value : undefined,
      meters: unit === 'meters' ? value : undefined,
      weightKg: weightOpts.length ? kg : undefined,
      clean,
    });
    const next = afterSet(active, Date.now());
    if (!next) onFinish({ ...active, doneSets: active.doneSets + 1 });
    else await save(next);
  };

  const startHold = async () => {
    const ms = value * 1000;
    const steps = ex.perSide
      ? [
          { kind: 'hold', durationMs: ms, data: { side: 1 } },
          { kind: 'switch', durationMs: 5000 },
          { kind: 'hold', durationMs: ms, data: { side: 2 } },
        ]
      : [{ kind: 'hold', durationMs: ms }];
    await save({ ...active, stage: 'hold', timer: startTimer(steps, Date.now()) });
  };

  const paused = active.timer?.pausedAt != null;
  const togglePause = () => {
    if (!active.timer) return;
    const tNow = Date.now();
    void save({ ...active, timer: paused ? resume(active.timer, tNow) : pause(active.timer, tNow) });
  };

  const name = exerciseName(ex, lang);
  const vName = block.variantId ? variantName(ex, block.variantId, lang) : undefined;
  const progress = active.plan.blocks.map((_, i) =>
    i < active.blockIdx ? 'done' : i === active.blockIdx ? 'current' : active.skippedBlocks.includes(i) ? 'skipped' : 'todo',
  );
  const lastText =
    last && last.length > 0
      ? last
          .map((s) => `${s.reps ?? s.seconds ?? s.meters}${s.weightKg !== undefined ? ` × ${num(s.weightKg)} kg` : ''}`)
          .join(' · ')
      : null;
  const weightOpt = weight !== undefined ? weightOpts.find((o) => o.kg === weight) : undefined;
  const unitLabel = t(`player.unit.${unit}`);
  const step = unit === 'meters' ? 5 : unit === 'seconds' ? 5 : 1;

  // ------------------------------------------------ warm-up / rest / hold screens
  if ((active.stage === 'warmup' || active.stage === 'rest' || active.stage === 'hold') && snap) {
    const isRest = active.stage === 'rest';
    const isHold = active.stage === 'hold';
    const nextBlock = currentBlock(active);
    const nextEx = getExercise(nextBlock.exerciseId)!;
    const label = isHold
      ? snap.step?.kind === 'switch'
        ? t('player.switchSides')
        : ex.perSide
          ? t('player.holdSide', { n: Number(snap.step?.data?.side ?? 1) })
          : t('player.hold')
      : isRest
        ? t('player.rest')
        : t('player.warmup');
    return (
      <div className="player">
        <PlayerTop
          title={`${t('player.exerciseOf', { i: active.blockIdx + 1, n: active.plan.blocks.length })}`}
          progress={progress}
          paused={paused}
          onPause={togglePause}
          onEnd={onEnd}
        />
        <div className="player-center">
          {active.stage === 'warmup' && <p className="lead center">{t('player.warmupHint', { min: active.plan.warmupMin })}</p>}
          <BigTimer remainingMs={snap.remainingMs} totalMs={snap.step?.durationMs ?? 1} label={label} />
          {isRest && (
            <p className="next-up">
              {t('player.nextUp')}{' '}
              <strong>
                {exerciseName(nextEx, lang)} · {t('player.setOf', { i: active.setIdx + 1, n: nextBlock.sets })}
              </strong>
            </p>
          )}
        </div>
        <div className="player-bottom">
          {paused && <p className="paused-note">{t('player.paused')}</p>}
          <div className="btn-row">
            {!isHold && (
              <button type="button" className="btn btn-secondary" onClick={() => void save({ ...active, timer: addTime(active.timer!, 30_000, Date.now()) })}>
                {t('player.addTime')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (isHold) {
                  const elapsed = Math.round(
                    active.timer!.steps.slice(0, snap.index).filter((s) => s.kind === 'hold').reduce((a, s) => a + s.durationMs, 0) / 1000 +
                      (snap.step?.kind === 'hold' ? snap.elapsedMs / 1000 : 0),
                  );
                  void save({ ...active, stage: 'set', timer: null, heldSeconds: Math.round(elapsed / (ex.perSide ? 2 : 1)) });
                } else void save({ ...active, stage: 'set', timer: null });
              }}
            >
              {isHold ? t('player.stopHold') : isRest ? t('player.skipRest') : t('player.warmupDone')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------ set screen
  return (
    <div className="player">
      <PlayerTop
        title={t('player.exerciseOf', { i: active.blockIdx + 1, n: active.plan.blocks.length })}
        progress={progress}
        paused={false}
        onEnd={onEnd}
      />
      <div className="player-info">
        <div className="exercise-head">
          <div>
            <h1 className="exercise-title">{name}</h1>
            {vName && <p className="exercise-variant">{vName}</p>}
            {settings.showCues && <p className="exercise-cue">{exerciseCues(ex, lang).slice(0, 2).join(' · ')}</p>}
          </div>
        </div>
        {settings.showVideos && <VideoButtons videos={ex.videos} compact />}
        <div className="tiles">
          <span className="tile">
            <span className="tile-label">{t('player.set')}</span>
            <span className="tile-value">
              {active.setIdx + 1}
              <small>/{block.sets}</small>
            </span>
          </span>
          <span className="tile">
            <span className="tile-label">{t('player.target')}</span>
            <span className="tile-value">
              {target}
              <small> {unit === 'reps' ? '' : unitLabel}</small>
            </span>
          </span>
          {weightOpts.length > 0 ? (
            <button type="button" className="tile tile-button" onClick={() => setPicker('weight')}>
              <span className="tile-label">{t('player.weight')} ✎</span>
              <span className="tile-value">
                {weight !== undefined ? num(weight) : '–'}
                <small> kg</small>
              </span>
            </button>
          ) : (
            <span className="tile">
              <span className="tile-label">{t('player.weight')}</span>
              <span className="tile-value tile-value-small">{t('player.bodyweightShort')}</span>
            </span>
          )}
        </div>
        <div className="info-lines">
          {ex.perSide && <span>{t('player.perSideNote')}</span>}
          {weightOpt && <span>{platesText(weightOpt, t, num)}</span>}
          {settings.showLastTime && lastText && <span>{t('player.lastTime', { values: lastText })}</span>}
        </div>
      </div>

      <div className="player-sheet">
        {showReminder && <p className="reminder">{t('player.setReminder')}</p>}
        <NumberInput
          value={value}
          onChange={setValue}
          min={0}
          max={unit === 'meters' ? 200 : unit === 'seconds' ? 180 : 60}
          step={step}
          label={unitLabel}
        />
        {unit === 'seconds' && (
          <button type="button" className="btn btn-secondary" onClick={() => void startHold()}>
            {t('player.startHold', { sec: value })}
          </button>
        )}
        <div className="segmented-2" role="radiogroup" aria-label={t('player.cleanQuestion')}>
          <button type="button" role="radio" aria-checked={clean} className={clean ? 'on' : ''} onClick={() => setClean(true)}>
            ✓ {t('player.clean')}
          </button>
          <button type="button" role="radio" aria-checked={!clean} className={!clean ? 'on' : ''} onClick={() => setClean(false)}>
            {t('player.notClean')}
          </button>
        </div>
        <button type="button" className="btn btn-primary btn-xl btn-stack" onClick={() => void logSet()}>
          <span>{isLastSetOfWorkout(active) ? t('player.finishWorkout') : t('player.setDone')}</span>
          {!isLastSetOfWorkout(active) && <small>{t('player.thenRest', { sec: block.restSec })}</small>}
        </button>
        <div className="link-row">
          <button type="button" className="link-btn" onClick={() => setPicker('swap')}>
            {t('player.swap')}
          </button>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              const next = skipBlock(active);
              if (!next) onFinish(active);
              else void save(next);
            }}
          >
            {t('player.skip')}
          </button>
        </div>
      </div>

      {picker === 'weight' && (
        <WeightPicker
          options={weightOpts}
          value={weight}
          allowNone={weightOptional(ex)}
          title={pendingLog ? t('player.weightFirst') : undefined}
          onPick={(kg) => {
            setWeight(kg);
            setPicker(null);
            if (pendingLog) {
              setPendingLog(false);
              void logSet(kg);
            }
          }}
          onClose={() => {
            setPendingLog(false);
            setPicker(null);
          }}
        />
      )}
      {picker === 'swap' && (
        <Sheet title={t('player.swap')} onClose={() => setPicker(null)}>
          <div className="choice-list">
            {swapOptions(active).map((o) => {
              const e = getExercise(o.exerciseId)!;
              return (
                <button
                  key={`${o.exerciseId}-${o.variantId ?? ''}`}
                  type="button"
                  className="choice"
                  onClick={() => {
                    setPicker(null);
                    void save(swapExercise(active, o.exerciseId, o.variantId));
                  }}
                >
                  <span className="choice-main">{exerciseName(e, lang)}</span>
                  {o.variantId && <span className="choice-sub">{variantName(e, o.variantId, lang)}</span>}
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </div>
  );
}
