import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { exerciseName, getExercise, plan, variantName } from '../data';
import type { AppSettings, SessionRecord, SetRecord } from '../db/db';
import { setProgress } from '../db/days';
import { exerciseHistory } from '../db/sessions';
import { useI18n } from '../i18n/useI18n';
import { toISODate } from '../logic/dates';
import { circuitLevelUp, ladderStepOf, suggestFor, type PastCircuit, type Suggestion } from '../logic/progression';
import { weightOptionsFor } from '../player/context';
import { useTraining } from '../player/training';

type Decision = 'accepted' | 'declined';

/** Progression suggestions after a session ("Steigerungsvorschlag", SPEC). */
export function ProgressSuggestions({
  session,
  sets,
  effort,
  settings,
}: {
  session: SessionRecord;
  sets: SetRecord[];
  effort?: number;
  settings: AppSettings;
}) {
  const { t, lang, num } = useI18n();
  const training = useTraining(settings);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [safety, setSafety] = useState<string | null>(null);
  const exerciseIds = [...new Set(sets.map((s) => s.exerciseId))];

  const suggestions = useLiveQuery(async () => {
    if (session.ampel === 'red' || session.workoutId === 'circuit') return [];
    const out: Suggestion[] = [];
    for (const id of exerciseIds) {
      const ex = getExercise(id);
      if (!ex) continue;
      const hist = await exerciseHistory(id, 3);
      if (hist[0]?.sessionId !== session.id) continue;
      const s = suggestFor(plan, ex, hist, weightOptionsFor(ex, settings.equipment));
      if (s) out.push(s);
    }
    return out;
  }, [session.id, exerciseIds.join(','), sets.length]);

  if (!training || !suggestions) return null;

  // Circuit: level up after two complete circuits with effort ≤ 7.
  let circuitUp: number | null = null;
  if (session.workoutId === 'circuit' && session.circuit) {
    const current: PastCircuit = { level: session.circuit.level, status: session.status, effort };
    const others: PastCircuit[] = training.sessions
      .filter((x) => x.workoutId === 'circuit' && x.circuit && x.id !== session.id && x.ampel !== 'red')
      .map((x) => ({ level: x.circuit!.level, status: x.status, effort: x.effort }));
    circuitUp = circuitLevelUp(plan, [current, ...others]);
  }

  if (suggestions.length === 0 && circuitUp === null) return null;
  const today = toISODate(new Date());
  const decide = (key: string, d: Decision) => setDecisions({ ...decisions, [key]: d });

  const message = (s: Suggestion): string => {
    const name = exerciseName(getExercise(s.exerciseId)!, lang);
    switch (s.kind) {
      case 'increase':
        return t('progress.increase', { name, sets: s.sets, reps: s.reps, to: num(s.toKg), from: num(s.fromKg) });
      case 'decrease':
        return t(s.reason === 'unclean' ? 'progress.decreaseUnclean' : 'progress.decreaseBelow', {
          name,
          to: num(s.toKg),
          min: getExercise(s.exerciseId)!.reps.min,
        });
      case 'atMax':
        return t('progress.atMax', { name, reps: s.reps, kg: num(s.kg) });
      case 'ladder': {
        const next = getExercise(s.toExerciseId)!;
        const nextName = s.toVariantId ? variantName(next, s.toVariantId, lang) : exerciseName(next, lang);
        return t('progress.ladder', { name, reps: s.reps, next: nextName ?? '' });
      }
      case 'timeVariant':
        return t('progress.timeVariant', { name, sec: s.seconds, restart: s.restartSec });
    }
  };

  const accept = async (s: Suggestion, fallback?: boolean) => {
    switch (s.kind) {
      case 'increase':
      case 'decrease':
        await setProgress(`ex:${s.exerciseId}`, { weightKg: s.toKg, since: today });
        break;
      case 'ladder':
        await setProgress(`ladder:${s.ladderId}`, { step: s.step, fallback: !!fallback, since: today });
        break;
      case 'timeVariant': {
        const l = ladderStepOf(plan, s.exerciseId, s.toVariantId);
        if (l) await setProgress(`ladder:${l.ladderId}`, { step: l.step, since: today });
        break;
      }
      default:
        break;
    }
    decide(s.exerciseId, 'accepted');
  };

  return (
    <section className="card card-accent progress-card">
      <h2>{t('progress.title')}</h2>
      {suggestions.map((s) => {
        const d = decisions[s.exerciseId];
        return (
          <div key={s.exerciseId} className="progress-item">
            <p>{message(s)}</p>
            {s.kind === 'atMax' ? null : d ? (
              <p className="progress-decision">{d === 'accepted' ? t('progress.accepted') : t('progress.declined')}</p>
            ) : safety === s.exerciseId && s.kind === 'ladder' ? (
              <div className="choice-list">
                <p>
                  <strong>{t('progress.safetyQuestion')}</strong>
                </p>
                <button type="button" className="btn btn-primary" onClick={() => void accept(s, false)}>
                  {t('progress.safetyYes')}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => void accept(s, true)}>
                  {t('progress.safetyNo')}
                </button>
              </div>
            ) : (
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => (s.kind === 'ladder' && s.safetyCheck ? setSafety(s.exerciseId) : void accept(s))}
                >
                  {t('progress.accept')}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => decide(s.exerciseId, 'declined')}>
                  {t('progress.decline')}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {circuitUp !== null && (
        <div className="progress-item">
          <p>{t('progress.circuit', { n: circuitUp })}</p>
          {decisions.circuit ? (
            <p className="progress-decision">{decisions.circuit === 'accepted' ? t('progress.accepted') : t('progress.declined')}</p>
          ) : (
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  await setProgress('circuit', { level: circuitUp!, since: today });
                  decide('circuit', 'accepted');
                }}
              >
                {t('progress.accept')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => decide('circuit', 'declined')}>
                {t('progress.decline')}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
