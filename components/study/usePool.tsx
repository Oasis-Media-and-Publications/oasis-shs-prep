'use client';
import { useEffect, useMemo, useState } from 'react';
import { readSaved, useProgress, useSavedVersion, writeSaved } from '@/lib/store';
import { levels, type Pool } from '@/lib/study';

let cached: Pool | null = null;
/** Loads the question pool. `failed` is true when there is no connection and no saved copy. */
export function usePool() {
  const [pool, setPool] = useState<Pool | null>(cached);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (cached) { setPool(cached); return; }
    let live = true;
    fetch('/pool.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((p: Pool) => { if (!Array.isArray(p?.q)) throw new Error('bad pool'); cached = p; if (live) setPool(p); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  return { pool, failed };
}

export const PoolWait = ({ failed }: { failed: boolean }) => (failed
  ? <p role="alert">The questions could not be loaded. Check your connection, then <button className="btn ghost" onClick={() => window.location.reload()}>try again</button></p>
  : <p className="wait">Loading questions…</p>);

/** The student's history, and how well they know each chapter. */
export function useLevels(pool: Pool | null) {
  const { log } = useProgress();
  const lv = useMemo(() => levels(log, (id) => pool?.of[id]), [log, pool]);
  return { log, lv };
}

/** Which years the student has covered. Shared by the check, the daily ten and the plan. */
const PREF = 'qb-years-v1';
export function useYears() {
  const [years, set] = useState(3);
  const version = useSavedVersion();
  useEffect(() => { const y = Number(readSaved<number>(PREF)); if (y >= 1 && y <= 3) set(y); }, [version]);
  return [years, (y: number) => { set(y); writeSaved(PREF, y); }] as const;
}

export function Choice<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="chips">
        {options.map(([v, t]) => <button key={String(v)} type="button" aria-pressed={v === value} className={v === value ? 'sel' : ''} onClick={() => onChange(v)}>{t}</button>)}
      </div>
    </fieldset>
  );
}
export const YEAR_OPTIONS: [number, string][] = [[1, 'Year 1'], [2, 'Years 1 and 2'], [3, 'All three years']];
