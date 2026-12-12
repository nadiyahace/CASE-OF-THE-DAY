import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { PublicCaseFile } from '../data/cases.ts';
import { getStressZone } from '../data/sprites.ts';
import {
  playDialogueTick,
  playPaperSlide,
  playSpotlightBuzz,
  playStressSpikeThud,
  playTurnRatingCue,
  playVerdictImpact,
} from '../utils/audio.ts';
import {
  TURN_RATING_POINTS,
  type TurnRating,
  type VerdictOutcome,
} from '../utils/storage.ts';
import { DossierOverlay } from './DossierOverlay.tsx';
import { InterrogationBackdrop } from './InterrogationBackdrop.tsx';

export interface DialogueMessage {
  role: 'you' | 'suspect';
  text: string;
}

interface TurnCalloutState {
  id: number;
  rating: TurnRating;
  points: number;
}

interface InterrogationScreenProps {
  activeCase: PublicCaseFile;
  isReplayMode: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onExitHome: () => void;
  onFinishGame: (summary: {
    outcome: VerdictOutcome;
    timeSeconds: number;
    turnsUsed: number;
    finalStress: number;
    turnStressHistory: number[];
    turnRatings: TurnRating[];
  }) => void;
}

const MAX_TURNS = 10;

export const InterrogationScreen: React.FC<InterrogationScreenProps> = ({
  activeCase,
  isReplayMode,
  isMuted,
  onToggleMute,
  onExitHome,
  onFinishGame,
}) => {
  const [messages, setMessages] = useState<DialogueMessage[]>([]);
  const [typingTarget, setTypingTarget] = useState<{ index: number; fullText: string } | null>(
    null
  );
  const [typedChars, setTypedChars] = useState<number>(0);

  const [input, setInput] = useState('');
  const [stress, setStress] = useState<number>(activeCase.initialStress);
  const [trust, setTrust] = useState<number>(activeCase.initialTrust);
  const [flinchTrigger, setFlinchTrigger] = useState<number>(0);
  const [turnNumber, setTurnNumber] = useState<number>(0);
  const [matchedClues, setMatchedClues] = useState<string[]>([]);
  const [turnStressHistory, setTurnStressHistory] = useState<number[]>([]);
  const [turnRatings, setTurnRatings] = useState<TurnRating[]>([]);
  const [activeCallout, setActiveCallout] = useState<TurnCalloutState | null>(null);
  const [gotthemShake, setGotthemShake] = useState<boolean>(false);

  const [outcome, setOutcome] = useState<'ongoing' | VerdictOutcome>('ongoing');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDossier, setShowDossier] = useState<boolean>(false);
  const [impactFlash, setImpactFlash] = useState<'crimson' | 'spotlight' | null>(null);
  const [verdictShake, setVerdictShake] = useState<boolean>(false);

  const startTimeRef = useRef<number>(Date.now());
  const finishTimeRef = useRef<number | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  // Overhead fluorescent flicker sequence before suspect speaks opening line
  useEffect(() => {
    playSpotlightBuzz();
    startTimeRef.current = Date.now();

    const openingTimer = window.setTimeout(() => {
      setMessages([{ role: 'suspect', text: activeCase.openingLine }]);
      setTypingTarget({ index: 0, fullText: activeCase.openingLine });
      setTypedChars(0);
    }, 850);

    return () => {
      window.clearTimeout(openingTimer);
      if (calloutTimerRef.current) {
        window.clearTimeout(calloutTimerRef.current);
      }
    };
  }, [activeCase.id, activeCase.openingLine]);

  // Crisp fast typewriter text reveal for SUSPECT lines
  useEffect(() => {
    if (!typingTarget) return;

    const timer = window.setInterval(() => {
      setTypedChars((prev) => {
        const next = prev + 1;
        if (next >= typingTarget.fullText.length) {
          window.clearInterval(timer);
          setTypingTarget(null);
          return typingTarget.fullText.length;
        }
        const ch = typingTarget.fullText[next - 1];
        if (ch && ch !== ' ' && next % 3 === 1) {
          playDialogueTick();
        }
        return next;
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [typingTarget]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({
      behavior: typingTarget ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages, typedChars, isSubmitting, typingTarget]);

  const skipTypewriter = () => {
    if (typingTarget) {
      setTypedChars(typingTarget.fullText.length);
      setTypingTarget(null);
    }
  };

  const triggerCallout = (rating: TurnRating, turnIdx: number) => {
    const points = TURN_RATING_POINTS[rating];
    setActiveCallout({ id: turnIdx, rating, points });
    playTurnRatingCue(rating);

    if (rating === 'GOTTHEM') {
      setGotthemShake(true);
      window.setTimeout(() => setGotthemShake(false), 320);
    }

    if (calloutTimerRef.current) {
      window.clearTimeout(calloutTimerRef.current);
    }
    calloutTimerRef.current = window.setTimeout(() => {
      setActiveCallout(null);
    }, 1900);
  };

  const triggerVerdictImpact = (verdict: VerdictOutcome) => {
    window.setTimeout(() => {
      setVerdictShake(true);
      if (verdict === 'attacked' || verdict === 'snapped') {
        playVerdictImpact('fail');
        setImpactFlash('crimson');
      } else {
        playVerdictImpact('win');
        setImpactFlash('spotlight');
      }
      window.setTimeout(() => setImpactFlash(null), 420);
    }, 115);
  };

  const zone = getStressZone(stress);
  const gaugeColor =
    zone === 'danger' ? '#C2273C' : zone === 'sweet' ? '#2E7D32' : '#096194';

  const zoneLabel =
    zone === 'danger'
      ? 'DANGER'
      : zone === 'sweet'
        ? 'SWEET SPOT'
        : zone === 'defensive'
          ? 'DEFENSIVE'
          : 'CALM';

  const handleOpenDossier = () => {
    playPaperSlide();
    setShowDossier(true);
  };

  const handleCloseDossier = () => {
    playPaperSlide();
    setShowDossier(false);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (outcome !== 'ongoing' || isSubmitting) return;

    const trimmed = input.trim();
    if (!trimmed) return;
    if (trimmed.length > 250) {
      setErrorMsg('Keep your interrogation line under 250 characters.');
      return;
    }

    skipTypewriter();

    const baseMessages =
      messages.length > 0
        ? messages
        : [{ role: 'suspect' as const, text: activeCase.openingLine }];

    const nextTurn = turnNumber + 1;
    const optimisticHistory: DialogueMessage[] = [
      ...baseMessages,
      { role: 'you', text: trimmed },
    ];

    setMessages(optimisticHistory);
    setInput('');
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/interrogate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId: activeCase.id,
          dateKey: activeCase.dateKey,
          playerLine: trimmed,
          history: baseMessages,
          matchedClues,
          currentStress: stress,
          currentTrust: trust,
          turnNumber: nextTurn,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || typeof data !== 'object') {
        const serverError =
          data && typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error
            : null;
        throw new Error(
          serverError || 'Unable to reach the interrogation room right now. Please try again.'
        );
      }

      const nextStress = Math.max(
        0,
        Math.min(100, Number(data.newStressLevel ?? data.stress ?? stress))
      );
      const nextTrust = Math.max(0, Math.min(100, Number(data.trust ?? trust)));
      const suspectReply =
        typeof data.reply === 'string' && data.reply.trim() ? data.reply.trim() : '...';

      if (Array.isArray(data.matchedClues)) {
        const validClues = data.matchedClues.filter(
          (item: unknown): item is string => typeof item === 'string' && item.trim().length > 0
        );
        setMatchedClues(validClues);
      }

      let nextOutcome: 'ongoing' | VerdictOutcome = 'ongoing';
      if (data.snapped === true || nextStress >= 95 || data.outcome === 'snapped') {
        nextOutcome = 'snapped';
      } else if (data.confessed === true || data.outcome === 'confessed') {
        nextOutcome = 'confessed';
      } else if (data.outcome === 'snitch') {
        nextOutcome = 'snitch';
      } else if (data.outcome === 'attacked') {
        nextOutcome = 'attacked';
      } else if (nextTurn >= MAX_TURNS) {
        nextOutcome = 'attacked';
      }

      const rating: TurnRating =
        data.turnRating === 'BAD' ||
        data.turnRating === 'GOOD' ||
        data.turnRating === 'GREAT' ||
        data.turnRating === 'GOTTHEM'
          ? data.turnRating
          : data.inputCategory === 'ragebait'
            ? 'BAD'
            : 'GOOD';

      const updatedMessages: DialogueMessage[] = [
        ...optimisticHistory,
        { role: 'suspect', text: suspectReply },
      ];

      setMessages(updatedMessages);
      setTypingTarget({
        index: updatedMessages.length - 1,
        fullText: suspectReply,
      });
      setTypedChars(0);

      if (nextStress > stress) {
        setFlinchTrigger((n) => n + 1);
        playStressSpikeThud();
      }

      setStress(nextStress);
      setTrust(nextTrust);
      setTurnNumber(nextTurn);
      setTurnStressHistory((prev) => [...prev, nextStress]);
      setTurnRatings((prev) => [...prev, rating]);

      triggerCallout(rating, nextTurn);

      if (nextOutcome !== 'ongoing') {
        finishTimeRef.current = Date.now();
        setOutcome(nextOutcome);
        triggerVerdictImpact(nextOutcome);
      }
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : '';
      const isTechnicalNetworkError =
        !rawMessage ||
        /failed to fetch|networkerror|load failed|unexpected token|json/i.test(rawMessage);
      setErrorMsg(
        isTechnicalNetworkError
          ? 'Unable to reach the interrogation room right now. Please check your connection and try again.'
          : rawMessage
      );
      setMessages(baseMessages);
      setInput(trimmed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewScore = () => {
    if (outcome === 'ongoing') return;
    const elapsed = Math.max(
      1,
      Math.round(((finishTimeRef.current ?? Date.now()) - startTimeRef.current) / 1000)
    );
    onFinishGame({
      outcome,
      timeSeconds: elapsed,
      turnsUsed: turnNumber,
      finalStress: stress,
      turnStressHistory,
      turnRatings,
    });
  };

  const displayTurn = Math.min(MAX_TURNS, outcome === 'ongoing' ? turnNumber + 1 : turnNumber);

  const stageShakeClass = verdictShake
    ? 'animate-heavy-slam-shake'
    : gotthemShake
      ? 'animate-title-micro-shake'
      : '';

  const calloutStyle =
    activeCallout?.rating === 'GOTTHEM'
      ? 'bg-[#261D07] border-[#FBBF24] text-[#FDE047] shadow-[0_0_2.5cqw_rgba(251,191,36,0.75)]'
      : activeCallout?.rating === 'GREAT'
        ? 'bg-[#0C291B] border-[#34D399] text-[#6EE787] shadow-[0_0.6cqw_2cqw_rgba(46,125,50,0.45)]'
        : activeCallout?.rating === 'GOOD'
          ? 'bg-[#092230] border-[#27C2EE] text-[#27C2EE] shadow-[0_0.6cqw_2cqw_rgba(39,194,238,0.35)]'
          : 'bg-[#211518] border-[#EF4444]/85 text-[#FCA5A5] shadow-[0_0.6cqw_1.8cqw_rgba(194,39,60,0.35)]';

  return (
    <div className={`relative w-full h-full ${stageShakeClass}`}>
      <InterrogationBackdrop
        characterId={activeCase.characterId}
        suspectName={activeCase.suspectName}
        stress={stress}
        flinchTrigger={flinchTrigger}
        showSuspect={true}
        spotlightEntry={true}
        dimmed={showDossier}
      >
        {/* Top-left EXIT + Mute/Unmute icon button */}
        <div className="absolute top-[3.2%] left-[3.2%] z-30 flex items-center gap-[0.75cqw]">
          <button
            type="button"
            onClick={onExitHome}
            className="flex items-center gap-[0.4cqw] px-[0.9cqw] py-[0.4cqw] rounded-md bg-white/10 hover:bg-white/20 text-white/80 hover:text-white font-display font-bold uppercase tracking-[0.06em] text-[1.2cqw] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-[1.1cqw] h-[1.1cqw]" />
            EXIT
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="p-[0.45cqw] rounded-md bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-[1.25cqw] h-[1.25cqw]" />
            ) : (
              <Volume2 className="w-[1.25cqw] h-[1.25cqw]" />
            )}
          </button>

          <span className="font-display font-bold uppercase tracking-[0.06em] text-[1.35cqw] text-white/65 ml-[0.25cqw]">
            {activeCase.id}
            {isReplayMode ? ' · ARCHIVE REPLAY' : ''}
          </span>
        </div>

        {/* Krillion-style Tilted Turn Callout Badge */}
        <AnimatePresence>
          {activeCallout && outcome === 'ongoing' && (
            <motion.div
              key={activeCallout.id}
              initial={{ scale: 2.3, opacity: 0, rotate: -14 }}
              animate={{ scale: 1, opacity: 1, rotate: -7 }}
              exit={{ opacity: 0, y: -14, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 520, damping: 22 }}
              className={`absolute left-[36%] top-[11%] z-30 pointer-events-none px-[1.5cqw] py-[0.55cqw] rounded-[0.8cqw] border-[0.28cqw] ${calloutStyle}`}
            >
              <div className="font-display font-extrabold uppercase tracking-[0.05em] text-[2.3cqw] leading-none whitespace-nowrap">
                {activeCallout.rating === 'GOTTHEM' ? 'GOTTHEM!' : activeCallout.rating}{' '}
                <span className="font-mono-tabular">+{activeCallout.points}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left Chat Box matching 3.png, 5.png, 6.png */}
        <div className="absolute left-[3.2%] top-[14.5%] w-[31%] h-[54%] z-30 flex flex-col">
          <div className="relative flex-1 bg-[#333333] rounded-[2.2cqw] p-[1.1cqw] pb-[4.6cqw] shadow-[0_1.2cqw_3cqw_rgba(0,0,0,0.75)] flex flex-col min-h-0">
            <div
              onClick={skipTypewriter}
              title={typingTarget ? 'Click to reveal full line' : undefined}
              className="relative flex-1 bg-[#CAD3DC] rounded-[1.4cqw] px-[1.3cqw] pt-[2.3cqw] pb-[1cqw] overflow-y-auto dossier-scroll flex flex-col gap-[0.55cqw]"
            >
              <div className="sticky top-0 self-end -mt-[1.7cqw] mb-[0.2cqw] font-display font-bold uppercase tracking-[0.06em] text-[1.15cqw] text-[#1D2430]/75 font-mono-tabular bg-[#CAD3DC]/90 px-[0.4cqw] rounded">
                TURN {displayTurn}/{MAX_TURNS}
              </div>

              {messages.map((msg, idx) => {
                const isTypingThis = typingTarget !== null && typingTarget.index === idx;
                const displayText = isTypingThis
                  ? msg.text.slice(0, typedChars)
                  : msg.text;

                return (
                  <div
                    key={idx}
                    className="font-display font-bold text-[1.45cqw] leading-[1.22] text-[#111317] tracking-[0.01em]"
                  >
                    <span className="uppercase">
                      {msg.role === 'you' ? 'YOU: ' : 'SUSPECT: '}
                    </span>
                    <span className="font-body font-semibold text-[1.15cqw] leading-[1.35] text-[#14171D]">
                      {displayText}
                      {isTypingThis && (
                        <span className="inline-block w-[0.45cqw] h-[1.1cqw] ml-[0.15cqw] bg-[#14171D]/70 align-middle animate-pulse" />
                      )}
                    </span>
                  </div>
                );
              })}

              {isSubmitting && (
                <div className="font-display font-bold uppercase text-[1.3cqw] text-[#1D2430]/60 animate-pulse">
                  SUSPECT: ...
                </div>
              )}

              <div ref={logEndRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              className="absolute -bottom-[0.3cqw] inset-x-0 bg-[#333333] rounded-[2.2cqw] p-[0.95cqw]"
            >
              <div className="relative flex items-center bg-white rounded-[1.5cqw] px-[1.25cqw] py-[0.85cqw]">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={outcome !== 'ongoing' || isSubmitting}
                  placeholder={`Make ${activeCase.pronoun} Confess!`}
                  maxLength={250}
                  aria-label="Interrogation question"
                  className="w-full bg-transparent text-[#111317] placeholder:text-[#A3AAB2] font-display font-bold text-[1.7cqw] leading-none focus:outline-none pr-[2.4cqw] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={outcome !== 'ongoing' || isSubmitting || !input.trim()}
                  aria-label="Send interrogation line"
                  className="absolute right-[0.9cqw] p-[0.4cqw] rounded-full text-[#333333] hover:bg-slate-200 disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <Send className="w-[1.5cqw] h-[1.5cqw]" />
                </button>
              </div>
            </form>
          </div>

          {errorMsg && (
            <div className="mt-[0.8cqw] px-[1cqw] py-[0.55cqw] rounded-lg bg-[#C2273C]/90 text-white text-[1.1cqw] font-medium shadow-lg">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Right HUD: Vertical STRESS LEVEL Pill Gauge */}
        <div className="absolute right-[10.5%] top-[12.5%] h-[71%] z-30 flex flex-col items-center">
          <div className="font-display font-bold uppercase text-white text-[2.1cqw] tracking-[0.04em] leading-none mb-[1.4cqw] whitespace-nowrap">
            STRESS LEVEL
          </div>

          <div
            className={`relative w-[4.8cqw] flex-1 bg-[#CAD3DC] rounded-full overflow-hidden shadow-[0_0.8cqw_2cqw_rgba(0,0,0,0.65)] transition-shadow duration-500 ${
              zone === 'sweet'
                ? 'animate-emerald-pulse'
                : zone === 'danger'
                  ? 'animate-crimson-pulse'
                  : ''
            }`}
          >
            <motion.div
              initial={false}
              animate={{
                height: `${stress}%`,
                backgroundColor: gaugeColor,
              }}
              transition={{
                height: { type: 'spring', stiffness: 120, damping: 18, duration: 0.6 },
                backgroundColor: { duration: 0.35 },
              }}
              className="absolute bottom-0 inset-x-0 rounded-b-full"
            />

            <div
              className="absolute inset-x-0 h-[2px] bg-black/35 pointer-events-none"
              style={{ bottom: '65%' }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-x-0 h-[2px] bg-black/35 pointer-events-none"
              style={{ bottom: '85%' }}
              aria-hidden="true"
            />
          </div>

          <div className="mt-[0.9cqw] flex flex-col items-center leading-tight">
            <span className="font-mono-tabular font-bold text-[1.4cqw] text-white">
              {stress}%
            </span>
            <span
              className="font-display font-bold uppercase tracking-[0.06em] text-[1.05cqw]"
              style={{
                color:
                  zone === 'danger'
                    ? '#FF6B7E'
                    : zone === 'sweet'
                      ? '#6EE787'
                      : '#93C5FD',
              }}
            >
              {zoneLabel}
            </span>
          </div>
        </div>

        {/* Bottom Center READ CASE button (when ongoing) */}
        {outcome === 'ongoing' && (
          <button
            type="button"
            onClick={handleOpenDossier}
            className="absolute bottom-[1.8%] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-lg px-[2cqw] py-[0.4cqw]"
          >
            <span className="font-display font-bold uppercase text-white text-[2.2cqw] tracking-[0.04em] leading-none group-hover:text-[#FAD3B1] transition-colors whitespace-nowrap">
              READ CASE
            </span>
            <svg
              viewBox="0 0 64 38"
              className="w-[4.4cqw] h-[2.6cqw] mt-[0.25cqw] text-[#CAD3DC] group-hover:text-[#FAD3B1] group-hover:translate-y-[0.2cqw] transition-all"
              fill="currentColor"
              aria-hidden="true"
            >
              <polygon points="4,4 32,24 60,4 60,16 32,36 4,16" />
            </svg>
          </button>
        )}

        {/* Impact Screen Flash (crimson on Attack, sharp white/amber spotlight on Win) */}
        <AnimatePresence>
          {impactFlash === 'crimson' && (
            <motion.div
              key="crimson-flash"
              initial={{ opacity: 0.68 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: 'easeOut' }}
              className="absolute inset-0 bg-[#C2273C] pointer-events-none z-40"
              aria-hidden="true"
            />
          )}
          {impactFlash === 'spotlight' && (
            <motion.div
              key="spotlight-flash"
              initial={{ opacity: 0.72 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.44, ease: 'easeOut' }}
              className="absolute inset-0 pointer-events-none z-40"
              style={{
                background:
                  'radial-gradient(ellipse 75% 80% at 50% 25%, rgba(255,248,214,0.92) 0%, rgba(255,224,130,0.45) 45%, rgba(255,255,255,0.12) 100%)',
              }}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        {/* Aggressive Stamp-Slam Verdict Banners (SUSPECT SNITCHED, SUSPECT CONFESSED, SUSPECT ATTACKS) */}
        <AnimatePresence>
          {outcome !== 'ongoing' && (
            <>
              <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
                <motion.div
                  initial={{ scale: 3.4, opacity: 0, rotate: -14 }}
                  animate={{ scale: 1, opacity: 1, rotate: -6 }}
                  transition={{
                    type: 'spring',
                    stiffness: 580,
                    damping: 22,
                    mass: 1.2,
                  }}
                  className="translate-y-[-2cqw] flex flex-col items-center text-center"
                >
                  <div className="font-display font-extrabold uppercase text-white text-[8.2cqw] leading-[0.95] tracking-[0.02em] banner-echo whitespace-nowrap">
                    {outcome === 'confessed'
                      ? 'SUSPECT CONFESSED'
                      : outcome === 'snitch'
                        ? 'SUSPECT SNITCHED'
                        : outcome === 'snapped'
                          ? 'SUSPECT SNAPPED'
                          : 'SUSPECT ATTACKS'}
                  </div>
                  <div className="font-display font-extrabold uppercase text-white text-[7.4cqw] leading-[0.98] tracking-[0.02em] banner-echo whitespace-nowrap mt-[0.4cqw]">
                    {outcome === 'snapped'
                      ? 'CASE FAILED'
                      : outcome === 'attacked'
                        ? "YOU..DIDN'T MAKE IT"
                        : 'CASE CLOSED'}
                  </div>
                </motion.div>
              </div>

              {/* Desk footer & VIEW SCORE button */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.28 }}
                className="absolute bottom-[2.2%] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-[0.8cqw]"
              >
                <div className="font-display font-extrabold uppercase text-white text-[3.3cqw] tracking-[0.03em] leading-none banner-echo whitespace-nowrap">
                  {outcome === 'attacked' || outcome === 'snapped'
                    ? 'STILL SEE YOU TOMORROW!'
                    : 'SEE YOU TOMORROW'}
                </div>
                <button
                  type="button"
                  onClick={handleViewScore}
                  className="px-[2.4cqw] py-[0.65cqw] rounded-[0.8cqw] bg-[#FAD3B1] hover:bg-[#fce0c5] active:scale-[0.98] text-[#1A1412] font-display font-extrabold uppercase tracking-[0.06em] text-[1.9cqw] leading-none shadow-lg transition-all cursor-pointer whitespace-nowrap"
                >
                  VIEW SCORE
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Case Dossier Overlay wrapped in AnimatePresence */}
        <AnimatePresence>
          {showDossier && (
            <DossierOverlay caseFile={activeCase} onClose={handleCloseDossier} />
          )}
        </AnimatePresence>
      </InterrogationBackdrop>
    </div>
  );
};
