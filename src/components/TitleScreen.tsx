import React, { useEffect, useState } from 'react';
import { Archive, Download, LogIn, LogOut, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import type { User } from 'firebase/auth';
import type { PublicCaseFile } from '../data/cases.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { playTitleStampThud } from '../utils/audio.ts';
import type { DailyCaseResult, StreakData } from '../utils/storage.ts';

interface TitleScreenProps {
  dailyCase: PublicCaseFile;
  todayResult: DailyCaseResult | null;
  streak: StreakData;
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  coldCasesUnlocked: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onDismissAuthError: () => void;
  onStart: () => void;
  onOpenColdCases: () => void;
  onViewTodayScore: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  dailyCase,
  todayResult,
  streak,
  user,
  authReady,
  authBusy,
  authError,
  coldCasesUnlocked,
  onSignIn,
  onSignOut,
  onDismissAuthError,
  onStart,
  onOpenColdCases,
  onViewTodayScore,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [impactShake, setImpactShake] = useState(false);

  useEffect(() => {
    const impactTimer = window.setTimeout(() => {
      setImpactShake(true);
      playTitleStampThud();
    }, 135);

    return () => window.clearTimeout(impactTimer);
  }, []);

  const userInitial = (user?.displayName || user?.email || 'D').charAt(0).toUpperCase();

  return (
    <div
      className={`relative w-full h-full bg-[#030308] overflow-hidden select-none ${
        impactShake ? 'animate-title-micro-shake' : ''
      }`}
    >
      {/* Subtle dark vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 85% 80% at 45% 48%, rgba(28,30,44,0.35) 0%, rgba(0,0,0,0.96) 80%)',
        }}
      />

      {/* Faint door silhouette on far right (matching 1.png) */}
      <div
        className="absolute right-0 bottom-0 w-[13%] h-[63%] bg-gradient-to-b from-[#0E0F14] to-[#050508] pointer-events-none"
        aria-hidden="true"
      />

      {/* Top-left Firebase Auth HUD control */}
      <div className="absolute top-[3.2%] left-[3%] z-30 flex flex-col items-start gap-[0.5cqw]">
        {authReady && !user && (
          <button
            type="button"
            onClick={onSignIn}
            disabled={authBusy}
            className="flex items-center gap-[0.45cqw] px-[1.1cqw] py-[0.45cqw] rounded-md bg-[#1C1E26] hover:bg-[#2A2D38] border border-white/15 text-white/90 font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <LogIn className="w-[1.1cqw] h-[1.1cqw] text-[#FAD3B1]" />
            {authBusy ? 'SIGNING IN...' : 'SIGN IN'}
          </button>
        )}

        {authReady && user && (
          <div className="flex items-center gap-[0.65cqw] px-[0.9cqw] py-[0.38cqw] rounded-md bg-[#1C1E26]/95 border border-white/15 text-white shadow-md">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || user.email || 'Detective'}
                referrerPolicy="no-referrer"
                className="w-[1.7cqw] h-[1.7cqw] rounded-full object-cover border border-white/20 shrink-0"
              />
            ) : (
              <div className="w-[1.7cqw] h-[1.7cqw] rounded-full bg-[#FAD3B1] text-[#1A1412] font-display font-extrabold text-[1.05cqw] flex items-center justify-center shrink-0">
                {userInitial}
              </div>
            )}

            <div className="flex items-center gap-[0.55cqw] min-w-0">
              <span className="max-w-[14cqw] truncate font-body font-semibold text-[1cqw] text-white/85">
                {user.email || user.displayName}
              </span>
              {coldCasesUnlocked && (
                <span className="px-[0.45cqw] py-[0.12cqw] rounded bg-[#2E7D32]/30 border border-[#6EE787]/40 font-display font-bold uppercase tracking-[0.06em] text-[0.95cqw] text-[#6EE787] whitespace-nowrap">
                  PASS
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="flex items-center gap-[0.3cqw] pl-[0.55cqw] border-l border-white/15 font-display font-bold uppercase tracking-[0.06em] text-[1.1cqw] text-white/70 hover:text-[#FAD3B1] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <LogOut className="w-[1cqw] h-[1cqw]" />
              SIGN OUT
            </button>
          </div>
        )}

        {authError && (
          <button
            type="button"
            onClick={onDismissAuthError}
            className="px-[0.9cqw] py-[0.35cqw] rounded-md bg-[#C2273C]/90 text-white text-[1cqw] font-medium shadow-md cursor-pointer"
          >
            {authError}
          </button>
        )}
      </div>

      {/* Top-right controls & daily case label */}
      <div className="absolute top-[3.2%] right-[3%] z-30 flex items-center gap-[1cqw]">
        <span className="font-display font-bold uppercase tracking-[0.08em] text-[1.45cqw] text-white/75 whitespace-nowrap">
          {dailyCase.id}
        </span>

        {streak.currentStreak > 0 && (
          <>
            <span className="text-white/30 text-[1.2cqw]" aria-hidden="true">
              ·
            </span>
            <span className="font-display font-bold uppercase tracking-[0.06em] text-[1.35cqw] text-[#FAD3B1] whitespace-nowrap font-mono-tabular">
              STREAK {streak.currentStreak}
            </span>
          </>
        )}

        {todayResult && (
          <button
            type="button"
            onClick={onViewTodayScore}
            className="flex items-center gap-[0.45cqw] px-[1.1cqw] py-[0.45cqw] rounded-md bg-white/10 hover:bg-white/20 text-white font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-[1.1cqw] h-[1.1cqw] text-[#FAD3B1]" />
            TODAY&apos;S SCORE
          </button>
        )}

        <button
          type="button"
          onClick={onOpenColdCases}
          className="flex items-center gap-[0.45cqw] px-[1.1cqw] py-[0.45cqw] rounded-md bg-[#1C1E26] hover:bg-[#2A2D38] border border-white/15 text-white/90 font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Archive className="w-[1.1cqw] h-[1.1cqw]" />
          COLD CASES
        </button>

        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={install}
            className="flex items-center gap-[0.45cqw] px-[1.1cqw] py-[0.45cqw] rounded-md bg-[#FAD3B1] hover:bg-[#f5c498] text-[#1A1412] font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-[1.1cqw] h-[1.1cqw]" />
            INSTALL
          </button>
        )}

        {!isInstalled && !isInstallable && isIOS && (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="flex items-center gap-[0.45cqw] px-[1.1cqw] py-[0.45cqw] rounded-md bg-[#1C1E26] hover:bg-[#2A2D38] border border-white/15 text-white/90 font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-[1.1cqw] h-[1.1cqw]" />
            INSTALL
          </button>
        )}
      </div>

      {/* Two-way mirror window matching 1.png */}
      <div
        className="absolute left-[8.5%] top-[13%] w-[73.5%] h-[66%] rounded-[1.4cqw] overflow-hidden border-[0.75cqw] border-[#3F4147] shadow-[0_0_5cqw_rgba(0,0,0,0.85)]"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, #6A6B70 0%, #3F4046 58%, #222328 100%)',
        }}
      >
        <div
          className="absolute inset-x-0 bottom-0 h-[36%]"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 50% 35%, rgba(160,164,170,0.42) 0%, rgba(45,47,54,0.85) 85%)',
          }}
        />

        {/* Suspect silhouette + chair + table behind glass */}
        <div className="absolute inset-0 flex flex-col items-center justify-end opacity-65">
          <div className="relative w-[19%] h-[62%] flex flex-col items-center justify-end">
            <div className="w-[74%] h-[64%] flex flex-col items-center justify-end mb-[-12%]">
              <div className="w-[68%] aspect-square rounded-full bg-[#D8C7B6] flex flex-col items-center justify-center relative overflow-hidden">
                <div className="w-full h-[26%] bg-[#474952] absolute top-0 left-0" />
                <div className="flex gap-[14%] mt-[14%]">
                  <div className="w-[2.1cqw] h-[1.1cqw] rounded-t-full bg-[#3A3C44]" />
                  <div className="w-[2.1cqw] h-[1.1cqw] rounded-t-full bg-[#3A3C44]" />
                </div>
                <div className="w-[2.2cqw] h-[0.55cqw] bg-[#3A3C44] mt-[12%]" />
              </div>
              <div className="w-[54%] h-[28%] rounded-t-[1.5cqw] bg-[#2B3D52] -mt-[8%]" />
            </div>
            <div className="w-[62%] h-[22%] rounded-[0.5cqw] bg-[#2D2F3A]" />
            <div className="w-[52%] h-[26%] flex justify-between px-[6%]">
              <div className="w-[10%] h-full bg-[#24262E]" />
              <div className="w-[10%] h-full bg-[#24262E]" />
            </div>
          </div>

          <div
            className="absolute bottom-[19%] left-1/2 -translate-x-1/2 w-[45%] h-[8%] bg-[#4E5056]"
            style={{
              clipPath: 'polygon(6% 0%, 94% 0%, 100% 100%, 0% 100%)',
            }}
          />
          <div className="absolute bottom-[14.5%] left-1/2 -translate-x-1/2 w-[45%] h-[4.5%] bg-[#3C3E44]" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[41%] h-[14.5%] flex justify-between px-[3%]">
            <div className="w-[2.5%] h-full bg-[#2C2E34]" />
            <div className="w-[2.5%] h-full bg-[#36383E]" />
            <div className="w-[2.5%] h-full bg-[#36383E]" />
            <div className="w-[2.5%] h-full bg-[#2C2E34]" />
          </div>
        </div>

        {/* Diagonal two-way mirror glass reflections */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(125deg, transparent 14%, rgba(255,255,255,0.08) 14%, rgba(255,255,255,0.08) 34%, transparent 34%, transparent 45%, rgba(255,255,255,0.13) 45%, rgba(255,255,255,0.13) 61%, transparent 61%, transparent 66%, rgba(255,255,255,0.05) 66%, rgba(255,255,255,0.05) 79%, transparent 79%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 3cqw rgba(0,0,0,0.45)',
          }}
        />
      </div>

      {/* Heavy rubber/ink stamp-slam entrance for CASE OF THE DAY title */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
        <motion.h1
          initial={{ scale: 3, opacity: 0, rotate: -14 }}
          animate={{ scale: 1, opacity: 1, rotate: -6 }}
          transition={{
            type: 'spring',
            stiffness: 550,
            damping: 24,
            mass: 1.1,
          }}
          className="font-display font-extrabold uppercase text-white tracking-[0.02em] leading-none text-[10.8cqw] title-echo -translate-y-[1.5cqw] whitespace-nowrap"
        >
          CASE OF THE DAY
        </motion.h1>
      </div>

      {/* START button snapping in 0.2s after title stamp impact */}
      <motion.div
        initial={{ scale: 0.72, opacity: 0, y: 14 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{
          delay: 0.34,
          type: 'spring',
          stiffness: 480,
          damping: 22,
        }}
        className="absolute bottom-[13.5%] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-[1cqw]"
      >
        <button
          type="button"
          onClick={onStart}
          className="px-[4.2cqw] py-[0.8cqw] rounded-[1.1cqw] bg-[#FAD3B1] hover:bg-[#fce0c5] active:scale-[0.97] text-[#241811] font-display font-extrabold uppercase tracking-[0.06em] text-[3.5cqw] leading-none shadow-[0_0.6cqw_2cqw_rgba(0,0,0,0.65)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAD3B1]"
        >
          START
        </button>
      </motion.div>

      {/* iOS install guide modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#18191E] border border-white/15 p-6 text-white shadow-2xl">
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide">
              Install CASE OF THE DAY
            </h3>
            <p className="mt-2 text-sm text-white/75 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#FAD3B1] py-2.5 text-sm font-bold uppercase tracking-wider text-[#1A1412] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
