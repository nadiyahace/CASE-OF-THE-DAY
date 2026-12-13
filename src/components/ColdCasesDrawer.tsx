import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, Lock, X } from 'lucide-react';
import { motion } from 'motion/react';
import { CASES, type PublicCaseFile } from '../data/cases.ts';
import { SUSPECT_SPRITES } from '../data/sprites.ts';
import { playTitleStampThud } from '../utils/audio.ts';
import type { DailyCaseResult } from '../utils/storage.ts';

interface ColdCasesDrawerProps {
  dailyCaseId: string;
  cases: PublicCaseFile[];
  archiveResults: Record<string, DailyCaseResult>;
  user: User | null;
  authBusy: boolean;
  authError: string | null;
  coldCasesUnlocked: boolean;
  verifyingCheckout: boolean;
  justUnlocked: boolean;
  onSignIn: () => Promise<User | null>;
  onGetIdToken: () => Promise<string | null>;
  onDismissVerify: () => void;
  onSelectCase: (caseFile: PublicCaseFile) => void;
  onClose: () => void;
}

export const ColdCasesDrawer: React.FC<ColdCasesDrawerProps> = ({
  dailyCaseId,
  cases,
  archiveResults,
  user,
  authBusy,
  authError,
  coldCasesUnlocked,
  verifyingCheckout,
  justUnlocked,
  onSignIn,
  onGetIdToken,
  onDismissVerify,
  onSelectCase,
  onClose,
}) => {
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    if (justUnlocked) {
      playTitleStampThud();
    }
  }, [justUnlocked]);

  const handleSignInToUnlock = async () => {
    setCheckoutError(null);
    await onSignIn();
  };

  const handleCheckout = async () => {
    if (checkoutBusy || coldCasesUnlocked) return;
    setCheckoutBusy(true);
    setCheckoutError(null);

    try {
      const idToken = await onGetIdToken();
      if (!idToken) {
        setCheckoutError('Please sign in with Google first.');
        setCheckoutBusy(false);
        return;
      }

      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });

      const data = (await response.json().catch(() => null)) as {
        url?: unknown;
        error?: unknown;
      } | null;

      if (!response.ok || !data || typeof data.url !== 'string') {
        const message =
          data && typeof data.error === 'string'
            ? data.error
            : 'Unable to start checkout right now. Please try again.';
        setCheckoutError(message);
        setCheckoutBusy(false);
        return;
      }

      const parsedUrl = new URL(data.url);
      if (parsedUrl.protocol !== 'https:') {
        setCheckoutError('Unable to open checkout page. Please try again.');
        setCheckoutBusy(false);
        return;
      }

      window.location.href = parsedUrl.toString();
    } catch {
      setCheckoutError('Unable to reach checkout right now. Please try again.');
      setCheckoutBusy(false);
    }
  };

  const combinedError = checkoutError || authError;

  return (
    <div
      className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Cold Cases Archive"
    >
      <div className="w-[46%] h-full bg-[#111216] border-l border-white/15 p-[2.2cqw] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-[1.1cqw]">
          <div>
            <h2 className="font-display font-extrabold uppercase text-[2.8cqw] leading-none text-white tracking-wide">
              COLD CASES
            </h2>
            <p className="text-[1.15cqw] text-white/60 mt-[0.35cqw]">
              Replay any case file without affecting today&apos;s streak.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cold Cases"
            className="p-[0.5cqw] rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-[2cqw] h-[2cqw]" />
          </button>
        </div>

        {/* Post-checkout verification banner */}
        {verifyingCheckout && !coldCasesUnlocked && (
          <div className="mt-[1.1cqw] rounded-[0.9cqw] bg-[#1C2330] border border-[#60A5FA]/45 p-[1.1cqw] flex flex-col gap-[0.7cqw]">
            <div className="flex items-center justify-between gap-[0.8cqw]">
              <div className="font-display font-extrabold uppercase tracking-[0.06em] text-[1.65cqw] text-[#93C5FD] leading-none animate-pulse">
                VERIFYING PASS...
              </div>
              <button
                type="button"
                onClick={onDismissVerify}
                className="text-[1cqw] font-display font-bold uppercase tracking-wider text-white/60 hover:text-white cursor-pointer"
              >
                DISMISS
              </button>
            </div>
            <p className="text-[1.1cqw] text-white/80 leading-snug">
              {user
                ? 'Confirming your one-time pass. The archive unlocks automatically once verified.'
                : 'Sign in with the Google account you used to finish verifying your pass.'}
            </p>
            {!user && (
              <button
                type="button"
                onClick={handleSignInToUnlock}
                disabled={authBusy}
                className="w-full py-[0.65cqw] px-[1.2cqw] rounded-[0.65cqw] bg-[#FAD3B1] hover:bg-[#fce0c5] text-[#1A1412] font-display font-extrabold uppercase tracking-[0.06em] text-[1.35cqw] leading-none transition-colors cursor-pointer disabled:opacity-60"
              >
                {authBusy ? 'SIGNING IN...' : 'SIGN IN WITH GOOGLE'}
              </button>
            )}
          </div>
        )}

        {/* Unlock Stamp Banner when just unlocked */}
        {coldCasesUnlocked && justUnlocked && (
          <motion.div
            initial={{ scale: 2.2, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: -2 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            className="mt-[1.1cqw] rounded-[0.9cqw] bg-[#10291B] border-2 border-[#6EE787] px-[1.2cqw] py-[0.85cqw] flex items-center justify-between shadow-[0_0_2cqw_rgba(110,231,135,0.28)]"
          >
            <div className="flex items-center gap-[0.65cqw]">
              <CheckCircle2 className="w-[1.8cqw] h-[1.8cqw] text-[#6EE787] shrink-0" />
              <div>
                <div className="font-display font-extrabold uppercase tracking-[0.05em] text-[1.7cqw] text-[#6EE787] leading-none">
                  ACCESS GRANTED
                </div>
                <div className="text-[1.05cqw] text-white/85 mt-[0.2cqw]">
                  All archived case files are unlocked on your account.
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Steady Active Pass indicator when unlocked */}
        {coldCasesUnlocked && !justUnlocked && (
          <div className="mt-[1.1cqw] rounded-[0.8cqw] bg-[#102419] border border-[#6EE787]/35 px-[1.1cqw] py-[0.7cqw] flex items-center gap-[0.6cqw]">
            <CheckCircle2 className="w-[1.4cqw] h-[1.4cqw] text-[#6EE787] shrink-0" />
            <span className="font-display font-bold uppercase tracking-[0.06em] text-[1.25cqw] text-[#6EE787]">
              ALL ACCESS PASS ACTIVE
            </span>
          </div>
        )}

        {/* Paywall Banner when locked */}
        {!coldCasesUnlocked && !verifyingCheckout && (
          <div className="mt-[1.1cqw] rounded-[0.9cqw] bg-[#1A1D26] border border-[#FAD3B1]/40 p-[1.2cqw] flex flex-col gap-[0.8cqw] shadow-lg">
            <p className="text-[1.15cqw] font-medium text-white/90 leading-snug">
              Sign in with Google and pay $10 one time to unlock and replay all archived cold cases anytime across any device.
            </p>

            {!user ? (
              <button
                type="button"
                onClick={handleSignInToUnlock}
                disabled={authBusy}
                className="w-full py-[0.75cqw] px-[1.2cqw] rounded-[0.7cqw] bg-[#FAD3B1] hover:bg-[#fce0c5] active:scale-[0.99] text-[#1A1412] font-display font-extrabold uppercase tracking-[0.05em] text-[1.3cqw] leading-tight transition-all cursor-pointer disabled:opacity-60"
              >
                {authBusy ? 'SIGNING IN...' : 'SIGN IN WITH GOOGLE TO UNLOCK ($10 ONE-TIME)'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckout}
                disabled={checkoutBusy}
                className="w-full py-[0.75cqw] px-[1.2cqw] rounded-[0.7cqw] bg-[#FAD3B1] hover:bg-[#fce0c5] active:scale-[0.99] text-[#1A1412] font-display font-extrabold uppercase tracking-[0.05em] text-[1.35cqw] leading-tight transition-all cursor-pointer disabled:opacity-60"
              >
                {checkoutBusy ? 'OPENING CHECKOUT...' : 'PAY $10 ONE TIME TO UNLOCK ALL CASES'}
              </button>
            )}

            {combinedError && (
              <div className="rounded-md bg-[#C2273C]/85 px-[0.8cqw] py-[0.45cqw] text-[1.05cqw] font-medium text-white">
                {combinedError}
              </div>
            )}
          </div>
        )}

        {/* Case Archive List */}
        <div className="mt-[1.2cqw] flex-1 overflow-y-auto dossier-scroll space-y-[0.95cqw] pr-[0.4cqw]">
          {(cases.length > 0 ? cases : CASES).map((c) => {
            const isToday = c.id === dailyCaseId;
            const past = archiveResults[c.id];
            const isLocked = !coldCasesUnlocked;

            return (
              <button
                key={c.id}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (!isLocked) {
                    onSelectCase(c);
                  }
                }}
                className={`w-full text-left rounded-[1cqw] p-[1.15cqw] flex items-center gap-[1.1cqw] transition-all border ${
                  isLocked
                    ? 'bg-[#16181E] border-white/10 opacity-80 cursor-not-allowed'
                    : 'bg-[#1A1C23] hover:bg-[#232630] border-white/10 hover:border-[#FAD3B1]/50 cursor-pointer group'
                }`}
              >
                <div className="relative w-[4.4cqw] h-[4.4cqw] rounded-[0.8cqw] bg-black/50 shrink-0 overflow-hidden flex items-end justify-center p-[0.3cqw]">
                  <img
                    src={SUSPECT_SPRITES[c.characterId].smug}
                    alt={c.suspectName}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain object-bottom ${
                      isLocked ? 'grayscale contrast-125 brightness-75' : ''
                    }`}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-[0.6cqw] text-[1.05cqw] text-white/60 font-display font-bold uppercase tracking-wider">
                    <span>{c.id}</span>
                    {c.dateKey && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{c.dateKey}</span>
                      </>
                    )}
                    {isToday && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FAD3B1]">TODAY</span>
                      </>
                    )}
                    {past && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={past.succeeded ? 'text-[#6EE787]' : 'text-[#FF6B7E]'}>
                          {past.succeeded ? `CRACKED (${past.turnsUsed}/10)` : 'FAILED'}
                        </span>
                      </>
                    )}
                  </div>
                  <div
                    className={`font-display font-bold uppercase text-[1.8cqw] truncate leading-tight mt-[0.15cqw] ${
                      isLocked
                        ? 'text-white/85'
                        : 'text-white group-hover:text-[#FAD3B1] transition-colors'
                    }`}
                  >
                    {c.caseTitle}
                  </div>
                  <div className="text-[1.1cqw] text-white/65 truncate">
                    Suspect: {c.suspectName}, Age {c.age}
                  </div>
                </div>

                {isLocked && (
                  <div className="shrink-0 flex flex-col items-end gap-[0.25cqw]">
                    <span className="inline-flex items-center gap-[0.3cqw] px-[0.65cqw] py-[0.28cqw] rounded bg-[#27171B] border border-[#FF6B7E]/45 font-display font-extrabold uppercase tracking-[0.06em] text-[1.05cqw] text-[#FF6B7E]">
                      <Lock className="w-[1cqw] h-[1cqw]" />
                      LOCKED
                    </span>
                    <span className="font-display font-bold uppercase tracking-[0.08em] text-[0.95cqw] text-white/45">
                      CLASSIFIED
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
