import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BriefingModal } from './components/BriefingModal.tsx';
import { ColdCasesDrawer } from './components/ColdCasesDrawer.tsx';
import { EntrySequence } from './components/EntrySequence.tsx';
import { InterrogationScreen } from './components/InterrogationScreen.tsx';
import { ScoreScreen } from './components/ScoreScreen.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import { CASES, getDailyCase, getLocalDateKey, type PublicCaseFile } from './data/cases.ts';
import { useAuthAndUnlock } from './hooks/useAuthAndUnlock.ts';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import { setAudioMuted } from './utils/audio.ts';
import {
  calculateScoreBreakdown,
  getArchiveResults,
  getStreak,
  getTodayResult,
  saveArchiveResult,
  saveDailyResult,
  type DailyCaseResult,
  type StreakData,
  type TurnRating,
  type VerdictOutcome,
} from './utils/storage.ts';

type ScreenState = 'title' | 'entry' | 'interrogation' | 'score';

export default function App() {
  const [dateKey, setDateKey] = useState<string>(() => getLocalDateKey());
  const [dailyCase, setDailyCase] = useState<PublicCaseFile>(() => getDailyCase());
  const [coldCases, setColdCases] = useState<PublicCaseFile[]>(() => {
    const todayDefault = getDailyCase();
    return [...CASES].reverse().filter((c) => c.id !== todayDefault.id);
  });

  const {
    user,
    authReady,
    authBusy,
    authError,
    coldCasesUnlocked,
    verifyingCheckout,
    justUnlocked,
    clearAuthError,
    clearVerifyingCheckout,
    signInWithGoogle,
    signOutUser,
    getIdToken,
  } = useAuthAndUnlock();

  const [screen, setScreen] = useState<ScreenState>('title');
  const screenRef = useRef<ScreenState>(screen);
  screenRef.current = screen;
  const [activeCase, setActiveCase] = useState<PublicCaseFile>(() => getDailyCase());
  const [isReplayMode, setIsReplayMode] = useState<boolean>(false);
  const [showBriefing, setShowBriefing] = useState<boolean>(false);
  const [showColdCases, setShowColdCases] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('checkout') === 'success';
  });
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [todayResult, setTodayResult] = useState<DailyCaseResult | null>(() =>
    getTodayResult(dateKey)
  );
  const [streak, setStreak] = useState<StreakData>(() => getStreak());
  const [archiveResults, setArchiveResults] = useState<Record<string, DailyCaseResult>>(() =>
    getArchiveResults()
  );
  const [activeScoreResult, setActiveScoreResult] = useState<DailyCaseResult | null>(null);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    let cancelled = false;

    const loadDailyCase = async () => {
      try {
        const res = await fetch('/api/daily-case', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as {
          dateKey?: string;
          dailyCase?: PublicCaseFile;
          coldCases?: PublicCaseFile[];
        } | null;

        if (cancelled || !data || !data.dailyCase) return;

        const nextDateKey = typeof data.dateKey === 'string' ? data.dateKey : getLocalDateKey();
        setDateKey(nextDateKey);
        setDailyCase(data.dailyCase);
        setTodayResult(getTodayResult(nextDateKey));

        if (Array.isArray(data.coldCases)) {
          setColdCases(data.coldCases);
        }

        setActiveCase((prev) => (screenRef.current === 'title' ? data.dailyCase! : prev));
      } catch {
        // Keep deterministic local fallback if offline or API unavailable
      }
    };

    void loadDailyCase();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (verifyingCheckout) {
      setShowColdCases(true);
    }
  }, [verifyingCheckout]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      setAudioMuted(next);
      return next;
    });
  }, []);

  // Clicking START pauses on the pre-interrogation briefing & disclaimer modal
  const handleStartDaily = () => {
    const existingToday = getTodayResult(dateKey);
    setActiveCase(dailyCase);
    setIsReplayMode(Boolean(existingToday));
    setShowBriefing(true);
  };

  const handleConfirmBriefing = () => {
    setShowBriefing(false);
    setScreen('entry');
  };

  const handleSelectColdCase = (caseFile: PublicCaseFile) => {
    if (!coldCasesUnlocked) return;
    setShowColdCases(false);
    setActiveCase(caseFile);
    setIsReplayMode(true);
    setScreen('entry');
  };

  const handleEntryComplete = useCallback(() => {
    setScreen('interrogation');
  }, []);

  const handleFinishGame = (summary: {
    outcome: VerdictOutcome;
    timeSeconds: number;
    turnsUsed: number;
    finalStress: number;
    turnStressHistory: number[];
    turnRatings: TurnRating[];
  }) => {
    const succeeded = summary.outcome === 'confessed' || summary.outcome === 'snitch';
    const breakdown = calculateScoreBreakdown({
      outcome: summary.outcome,
      succeeded,
      timeSeconds: summary.timeSeconds,
      turnsUsed: summary.turnsUsed,
      finalStress: summary.finalStress,
      turnRatings: summary.turnRatings,
    });

    const result: DailyCaseResult = {
      dateKey,
      caseId: activeCase.id,
      outcome: summary.outcome,
      succeeded,
      timeSeconds: summary.timeSeconds,
      turnsUsed: summary.turnsUsed,
      finalStress: summary.finalStress,
      turnStressHistory: summary.turnStressHistory,
      turnRatings: summary.turnRatings,
      totalScore: breakdown.totalScore,
    };

    if (!isReplayMode) {
      const nextStreak = saveDailyResult(result);
      setStreak(nextStreak);
      setTodayResult(result);
    }

    saveArchiveResult(activeCase.id, result);
    setArchiveResults(getArchiveResults());
    setActiveScoreResult(result);
    setScreen('score');
  };

  const handleViewTodayScore = () => {
    if (!todayResult) return;
    setActiveScoreResult(todayResult);
    setIsReplayMode(false);
    setScreen('score');
  };

  return (
    <main className="min-h-screen w-full bg-black flex items-center justify-center p-0 sm:p-2">
      {/* Fixed 16:9 Stage Container */}
      <div className="stage-container aspect-video w-full max-w-[1280px] mx-auto relative overflow-hidden bg-black shadow-[0_0_60px_rgba(0,0,0,0.95)]">
        <AnimatePresence mode="wait">
          {screen === 'title' && (
            <motion.div
              key="title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="w-full h-full"
            >
              <TitleScreen
                dailyCase={dailyCase}
                todayResult={todayResult}
                streak={streak}
                user={user}
                authReady={authReady}
                authBusy={authBusy}
                authError={authError}
                coldCasesUnlocked={coldCasesUnlocked}
                onSignIn={() => void signInWithGoogle()}
                onSignOut={() => void signOutUser()}
                onDismissAuthError={clearAuthError}
                onStart={handleStartDaily}
                onOpenColdCases={() => setShowColdCases(true)}
                onViewTodayScore={handleViewTodayScore}
              />
            </motion.div>
          )}

          {screen === 'entry' && (
            <motion.div
              key="entry"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="w-full h-full"
            >
              <EntrySequence onComplete={handleEntryComplete} />
            </motion.div>
          )}

          {screen === 'interrogation' && (
            <motion.div
              key={`interrogation-${activeCase.id}-${isReplayMode ? 'replay' : 'daily'}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="w-full h-full"
            >
              <InterrogationScreen
                activeCase={activeCase}
                isReplayMode={isReplayMode}
                isMuted={isMuted}
                onToggleMute={handleToggleMute}
                onExitHome={() => setScreen('title')}
                onFinishGame={handleFinishGame}
              />
            </motion.div>
          )}

          {screen === 'score' && activeScoreResult && (
            <motion.div
              key="score"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="w-full h-full"
            >
              <ScoreScreen
                result={activeScoreResult}
                streak={streak}
                isReplayMode={isReplayMode}
                onGoHome={() => setScreen('title')}
                onOpenColdCases={() => setShowColdCases(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pre-Interrogation Briefing & Disclaimer Modal */}
        <AnimatePresence>
          {showBriefing && (
            <BriefingModal
              caseFile={activeCase}
              onConfirm={handleConfirmBriefing}
              onGoBack={() => setShowBriefing(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showColdCases && (
            <motion.div
              key="cold-cases"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 z-50"
            >
              <ColdCasesDrawer
                dailyCaseId={dailyCase.id}
                cases={coldCases}
                archiveResults={archiveResults}
                user={user}
                authBusy={authBusy}
                authError={authError}
                coldCasesUnlocked={coldCasesUnlocked}
                verifyingCheckout={verifyingCheckout}
                justUnlocked={justUnlocked}
                onSignIn={signInWithGoogle}
                onGetIdToken={getIdToken}
                onDismissVerify={clearVerifyingCheckout}
                onSelectCase={handleSelectColdCase}
                onClose={() => setShowColdCases(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle non-interactive dark film-grain & vignette overlay across stage */}
        <div
          className="absolute inset-0 pointer-events-none z-40"
          aria-hidden="true"
        >
          <svg className="w-full h-full opacity-[0.04] mix-blend-screen">
            <filter id="stageFilmGrain">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.82"
                numOctaves="2"
                stitchTiles="stitch"
              />
            </filter>
            <rect width="100%" height="100%" filter="url(#stageFilmGrain)" />
          </svg>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 80% 78% at 50% 50%, transparent 58%, rgba(0,0,0,0.38) 100%)',
            }}
          />
        </div>

        {!isOnline && (
          <div className="absolute bottom-[2%] left-[2%] z-50 flex items-center gap-2 rounded-md bg-amber-600/95 px-3 py-1 text-xs font-semibold text-white shadow-lg">
            Offline Mode: Interrogation requires network access.
          </div>
        )}
      </div>
    </main>
  );
}
