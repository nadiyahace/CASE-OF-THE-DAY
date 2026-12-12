import { getLocalDateKey } from '../data/cases.ts';

export type VerdictOutcome = 'confessed' | 'snitch' | 'attacked' | 'snapped';
export type TurnRating = 'BAD' | 'GOOD' | 'GREAT' | 'GOTTHEM';

export const TURN_RATING_POINTS: Record<TurnRating, number> = {
  BAD: 0,
  GOOD: 150,
  GREAT: 350,
  GOTTHEM: 750,
};

export interface ScoreBreakdown {
  counts: Record<TurnRating, number>;
  turnPoints: number;
  speedBonus: number;
  efficiencyBonus: number;
  stressBonus: number;
  totalScore: number;
}

export function calculateScoreBreakdown(params: {
  outcome: VerdictOutcome;
  succeeded: boolean;
  timeSeconds: number;
  turnsUsed: number;
  finalStress: number;
  turnRatings?: TurnRating[];
}): ScoreBreakdown {
  const ratings = params.turnRatings ?? [];
  const counts: Record<TurnRating, number> = {
    BAD: 0,
    GOOD: 0,
    GREAT: 0,
    GOTTHEM: 0,
  };

  for (const r of ratings) {
    if (r in counts) {
      counts[r] += 1;
    }
  }

  const turnPoints =
    counts.GOOD * TURN_RATING_POINTS.GOOD +
    counts.GREAT * TURN_RATING_POINTS.GREAT +
    counts.GOTTHEM * TURN_RATING_POINTS.GOTTHEM;

  if (!params.succeeded) {
    return {
      counts,
      turnPoints,
      speedBonus: 0,
      efficiencyBonus: 0,
      stressBonus: 0,
      totalScore: Math.round(turnPoints * 0.5),
    };
  }

  const speedBonus = Math.max(0, 1000 - params.timeSeconds * 2);
  const efficiencyBonus = Math.max(0, 10 - params.turnsUsed) * 150;
  const stressBonus =
    params.finalStress >= 65 && params.finalStress <= 85
      ? 500
      : params.outcome === 'snitch'
        ? 250
        : 0;

  return {
    counts,
    turnPoints,
    speedBonus,
    efficiencyBonus,
    stressBonus,
    totalScore: turnPoints + speedBonus + efficiencyBonus + stressBonus,
  };
}

export interface DailyCaseResult {
  dateKey: string;
  caseId: string;
  outcome: VerdictOutcome;
  succeeded: boolean;
  timeSeconds: number;
  turnsUsed: number;
  finalStress: number;
  turnStressHistory: number[];
  turnRatings?: TurnRating[];
  totalScore?: number;
}

export interface StreakData {
  currentStreak: number;
  bestStreak: number;
  lastWinDateKey: string | null;
}

const DAILY_RESULTS_KEY = 'case_of_the_day_daily_results_v1';
const STREAK_KEY = 'case_of_the_day_streak_v1';
const ARCHIVE_RESULTS_KEY = 'case_of_the_day_archive_results_v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTodayResult(dateKey: string = getLocalDateKey()): DailyCaseResult | null {
  const all = readJson<Record<string, DailyCaseResult>>(DAILY_RESULTS_KEY, {});
  return all[dateKey] ?? null;
}

export function getStreak(): StreakData {
  return readJson<StreakData>(STREAK_KEY, {
    currentStreak: 0,
    bestStreak: 0,
    lastWinDateKey: null,
  });
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function saveDailyResult(result: DailyCaseResult): StreakData {
  const all = readJson<Record<string, DailyCaseResult>>(DAILY_RESULTS_KEY, {});
  if (!all[result.dateKey]) {
    all[result.dateKey] = result;
    writeJson(DAILY_RESULTS_KEY, all);

    const streak = getStreak();
    if (result.succeeded) {
      const yesterday = getPreviousDateKey(result.dateKey);
      const nextCurrent =
        streak.lastWinDateKey === result.dateKey
          ? streak.currentStreak
          : streak.lastWinDateKey === yesterday
            ? streak.currentStreak + 1
            : 1;
      const nextStreak: StreakData = {
        currentStreak: nextCurrent,
        bestStreak: Math.max(streak.bestStreak, nextCurrent),
        lastWinDateKey: result.dateKey,
      };
      writeJson(STREAK_KEY, nextStreak);
      return nextStreak;
    } else {
      const nextStreak: StreakData = {
        currentStreak: 0,
        bestStreak: streak.bestStreak,
        lastWinDateKey: streak.lastWinDateKey,
      };
      writeJson(STREAK_KEY, nextStreak);
      return nextStreak;
    }
  }
  return getStreak();
}

export function saveArchiveResult(caseId: string, result: DailyCaseResult): void {
  const archive = readJson<Record<string, DailyCaseResult>>(ARCHIVE_RESULTS_KEY, {});
  const existing = archive[caseId];
  const newScore = result.totalScore ?? 0;
  const oldScore = existing?.totalScore ?? 0;
  if (
    !existing ||
    (result.succeeded && !existing.succeeded) ||
    (result.succeeded === existing.succeeded && newScore > oldScore) ||
    (result.succeeded === existing.succeeded && newScore === oldScore && result.turnsUsed < existing.turnsUsed)
  ) {
    archive[caseId] = result;
    writeJson(ARCHIVE_RESULTS_KEY, archive);
  }
}

export function getArchiveResults(): Record<string, DailyCaseResult> {
  return readJson<Record<string, DailyCaseResult>>(ARCHIVE_RESULTS_KEY, {});
}
