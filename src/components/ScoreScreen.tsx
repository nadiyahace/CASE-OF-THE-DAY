import React, { useEffect, useMemo, useState } from 'react';
import { Archive, ArrowLeft, Check } from 'lucide-react';
import { getStressEmoji } from '../data/sprites.ts';
import {
  calculateScoreBreakdown,
  type DailyCaseResult,
  type StreakData,
} from '../utils/storage.ts';
import { InterrogationBackdrop } from './InterrogationBackdrop.tsx';

interface ScoreScreenProps {
  result: DailyCaseResult;
  streak: StreakData;
  isReplayMode: boolean;
  onGoHome: () => void;
  onOpenColdCases: () => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getCountdownToMidnight(): string {
  const klOffsetMs = 8 * 60 * 60 * 1000;
  const nowUtcMs = Date.now();
  const klNow = new Date(nowUtcMs + klOffsetMs);
  const nextKlMidnightUtcMs =
    Date.UTC(klNow.getUTCFullYear(), klNow.getUTCMonth(), klNow.getUTCDate() + 1, 0, 0, 0, 0) -
    klOffsetMs;
  const diffSec = Math.max(0, Math.floor((nextKlMidnightUtcMs - nowUtcMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ScoreScreen: React.FC<ScoreScreenProps> = ({
  result,
  streak,
  isReplayMode,
  onGoHome,
  onOpenColdCases,
}) => {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(getCountdownToMidnight);

  const breakdown = useMemo(() => calculateScoreBreakdown(result), [result]);
  const targetTotalScore = result.totalScore ?? breakdown.totalScore;

  const [displayedScore, setDisplayedScore] = useState(0);

  // Fast Krillion-style numeric score counting roll-up
  useEffect(() => {
    if (targetTotalScore <= 0) {
      setDisplayedScore(0);
      return;
    }

    let frameId = 0;
    const duration = 900;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedScore(Math.round(targetTotalScore * eased));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [targetTotalScore]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getCountdownToMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const statusLabel =
    result.outcome === 'confessed'
      ? 'SUCCEEDED (CONFESSED)'
      : result.outcome === 'snitch'
        ? 'SUCCEEDED (SNITCHED)'
        : result.outcome === 'snapped'
          ? 'FAILED (SUSPECT SNAPPED)'
          : 'FAILED';

  const emojiBar =
    result.turnStressHistory.length > 0
      ? result.turnStressHistory.map(getStressEmoji).join('')
      : getStressEmoji(result.finalStress);

  const handleCopyScore = async () => {
    const shareText = [
      `CASE OF THE DAY - ${result.caseId}`,
      `STATUS: ${statusLabel}`,
      `SCORE: ${targetTotalScore.toLocaleString()}`,
      `TIME: ${formatDuration(result.timeSeconds)} | LINES: ${result.turnsUsed}/10 | STRESS: ${result.finalStress}%`,
      emojiBar,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <InterrogationBackdrop showSuspect={false}>
      {/* Top navigation controls */}
      <div className="absolute top-[3.2%] left-[3.2%] z-30">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-[0.45cqw] px-[1cqw] py-[0.45cqw] rounded-md bg-white/10 hover:bg-white/20 text-white font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-[1.15cqw] h-[1.15cqw]" />
          HOME
        </button>
      </div>

      <div className="absolute top-[3.2%] right-[3.2%] z-30 flex items-center gap-[1cqw]">
        {!isReplayMode && (
          <span className="font-display font-bold uppercase tracking-[0.06em] text-[1.3cqw] text-[#FAD3B1] font-mono-tabular">
            STREAK: {streak.currentStreak}
          </span>
        )}
        <button
          type="button"
          onClick={onOpenColdCases}
          className="flex items-center gap-[0.45cqw] px-[1cqw] py-[0.45cqw] rounded-md bg-[#1C1E26] hover:bg-[#2A2D38] border border-white/15 text-white font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer"
        >
          <Archive className="w-[1.15cqw] h-[1.15cqw]" />
          COLD CASES
        </button>
      </div>

      {/* TODAYS SCORE Header matching 10.png */}
      <div className="absolute top-[6%] inset-x-0 z-30 flex justify-center pointer-events-none">
        <h2 className="font-display font-extrabold uppercase text-white text-[7.2cqw] leading-none tracking-[0.02em] banner-echo">
          {isReplayMode ? 'CASE SCORE' : 'TODAYS SCORE'}
        </h2>
      </div>

      {/* Upper-Left STATUS */}
      <div className="absolute top-[22%] left-[5%] z-30 pointer-events-none">
        <div className="font-display font-bold uppercase text-white text-[2.9cqw] leading-none tracking-[0.02em] banner-echo">
          STATUS:{' '}
          <span className={result.succeeded ? 'text-[#6EE787]' : 'text-[#FF6B7E]'}>
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Upper-Right Krillion-Style TOTAL SCORE & Breakdown */}
      <div className="absolute top-[19%] right-[5%] z-30 flex flex-col items-end text-right pointer-events-none">
        <div className="font-display font-bold uppercase tracking-[0.08em] text-[1.45cqw] text-white/75 leading-none">
          TOTAL SCORE
        </div>
        <div className="font-display font-extrabold uppercase text-[#FAD3B1] text-[5.8cqw] leading-[0.95] tracking-[0.02em] banner-echo font-mono-tabular">
          {displayedScore.toLocaleString()}
        </div>

        {/* Turn Rating Tally */}
        <div className="mt-[0.65cqw] flex items-center gap-[0.9cqw] font-display font-bold uppercase text-[1.35cqw] tracking-[0.04em] font-mono-tabular">
          <span className="text-[#FDE047]">GOTTHEM {breakdown.counts.GOTTHEM}</span>
          <span className="text-[#6EE787]">GREAT {breakdown.counts.GREAT}</span>
          <span className="text-[#27C2EE]">GOOD {breakdown.counts.GOOD}</span>
          <span className="text-[#FCA5A5]">BAD {breakdown.counts.BAD}</span>
        </div>

        {/* Bonus summary */}
        <div className="mt-[0.35cqw] text-[1.15cqw] font-display font-bold uppercase tracking-[0.04em] text-white/70 font-mono-tabular">
          {result.succeeded ? (
            <>
              TURNS +{breakdown.turnPoints} · SPEED +{breakdown.speedBonus} · LINES +
              {breakdown.efficiencyBonus} · STRESS +{breakdown.stressBonus}
            </>
          ) : (
            <>TURNS {breakdown.turnPoints} × 0.5 PENALTY (0 COMPLETION BONUS)</>
          )}
        </div>
      </div>

      {/* Large Case Identifier centered above empty chair matching 10.png */}
      <div className="absolute top-[36.5%] inset-x-0 z-30 flex justify-center pointer-events-none">
        <div className="font-display font-extrabold uppercase text-white text-[7.2cqw] leading-none tracking-[0.02em] banner-echo">
          {result.caseId}
        </div>
      </div>

      {/* Left-aligned stats + Wordle emoji bar + midnight countdown */}
      <div className="absolute bottom-[5.2%] left-[5%] z-30 flex flex-col gap-[0.65cqw]">
        <div className="font-display font-bold uppercase text-white text-[3.3cqw] leading-[1.06] tracking-[0.02em] banner-echo font-mono-tabular">
          TIME: {formatDuration(result.timeSeconds)}
        </div>
        <div className="font-display font-bold uppercase text-white text-[3.3cqw] leading-[1.06] tracking-[0.02em] banner-echo font-mono-tabular">
          YOUR LINES: {result.turnsUsed}/10
        </div>
        <div className="font-display font-bold uppercase text-white text-[3.3cqw] leading-[1.06] tracking-[0.02em] banner-echo font-mono-tabular">
          SUSPECT STRESS LEVEL: {result.finalStress}%
        </div>

        <div className="mt-[0.45cqw] flex flex-col gap-[0.35cqw]">
          <div
            className="text-[2.1cqw] leading-none tracking-[0.18em]"
            aria-label="Turn stress summary"
          >
            {emojiBar}
          </div>
          <div className="font-display font-bold uppercase text-white/75 text-[1.45cqw] tracking-[0.06em] font-mono-tabular">
            NEXT CASE IN {countdown}
          </div>
        </div>
      </div>

      {/* Bottom-right Share / Copy Icon Button matching 10.png */}
      <div className="absolute bottom-[5.2%] right-[5.2%] z-30 flex flex-col items-center">
        {copied && (
          <div className="mb-[0.8cqw] flex items-center gap-[0.35cqw] px-[1cqw] py-[0.35cqw] rounded-md bg-[#2E7D32] text-white font-display font-bold uppercase tracking-[0.06em] text-[1.35cqw] shadow-lg">
            <Check className="w-[1.2cqw] h-[1.2cqw]" />
            COPIED!
          </div>
        )}

        <button
          type="button"
          onClick={handleCopyScore}
          className="flex flex-col items-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-xl p-[0.6cqw]"
        >
          <svg
            viewBox="0 0 64 64"
            className="w-[6.5cqw] h-[6.5cqw] text-white group-hover:text-[#FAD3B1] group-active:scale-95 transition-all"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            aria-hidden="true"
          >
            <rect x="20" y="10" width="32" height="34" rx="7" />
            <path d="M40 44v5a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7V25a7 7 0 0 1 7-7h3" />
          </svg>
          <span className="mt-[0.6cqw] font-display font-bold uppercase text-white group-hover:text-[#FAD3B1] text-[1.4cqw] leading-[1.15] text-center tracking-[0.03em] transition-colors">
            TELL YOUR INVESTIGATOR
            <br />
            FRIENDS YOUR SCORE TODAY
          </span>
        </button>
      </div>
    </InterrogationBackdrop>
  );
};
