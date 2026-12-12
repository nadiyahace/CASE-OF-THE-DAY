import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import type { PublicCaseFile } from '../data/cases.ts';

interface BriefingModalProps {
  caseFile: PublicCaseFile;
  onConfirm: () => void;
  onGoBack: () => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({
  caseFile,
  onConfirm,
  onGoBack,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onGoBack();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onGoBack]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onGoBack}
      className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to Interrogate Briefing"
    >
      <motion.div
        initial={{ scale: 0.92, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.94, y: 16, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-[74%] max-w-[760px] max-h-[88%] rounded-2xl bg-[#14161C] border-[4px] border-[#383B45] shadow-[0_24px_64px_rgba(0,0,0,0.9)] px-6 py-5 md:px-8 md:py-7 text-white overflow-y-auto dossier-scroll flex flex-col gap-4"
      >
        {/* Header */}
        <div className="border-b border-white/15 pb-3 flex items-baseline justify-between gap-4">
          <h2 className="font-display font-extrabold uppercase text-3xl md:text-4xl tracking-wide text-white leading-none">
            HOW TO INTERROGATE
          </h2>
          <span className="font-display font-bold uppercase text-base md:text-lg tracking-wider text-[#FAD3B1] whitespace-nowrap">
            {caseFile.id}
          </span>
        </div>

        {/* Brief Instructions */}
        <ul className="space-y-2.5 text-sm md:text-base font-medium leading-relaxed text-white/90 list-disc pl-5">
          <li>
            You have <strong className="text-white font-extrabold">10 lines</strong> to crack the
            suspect. Tap <strong className="text-[#FAD3B1] font-extrabold">READ CASE</strong> at
            the bottom of the desk to inspect clues, evidence and witness testimony.
          </li>
          <li>
            Confront contradictions to raise{' '}
            <strong className="text-white font-extrabold">STRESS</strong> into the{' '}
            <strong className="text-[#6EE787] font-extrabold">65-85% green sweet spot</strong> to
            force a confession or build trust to make them snitch.
          </li>
          <li>
            Push stress above <strong className="text-[#FF6B7E] font-extrabold">85%</strong> and
            the suspect will snap and attack.
          </li>
        </ul>

        {/* Disclaimer Box */}
        <div className="rounded-xl bg-[#1E212B] border-2 border-[#FAD3B1]/35 px-4 py-3 text-sm md:text-[15px] font-bold leading-snug text-[#F3ECE2]">
          <span className="uppercase tracking-wider text-[#FAD3B1] mr-1.5">DISCLAIMER:</span>
          This game contains fictional crime and mild violence themes. You are chatting with an AI
          character and all suspects, victims, witnesses and events are 100% fictional.
        </div>

        {/* Action Buttons */}
        <div className="pt-1 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onGoBack}
            className="px-5 py-2.5 rounded-xl bg-[#252834] hover:bg-[#323646] border border-white/15 text-white font-display font-extrabold uppercase tracking-[0.06em] text-xl leading-none transition-colors cursor-pointer"
          >
            GO BACK
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-7 py-2.5 rounded-xl bg-[#FAD3B1] hover:bg-[#fce0c5] active:scale-[0.98] text-[#1A1412] font-display font-extrabold uppercase tracking-[0.06em] text-xl leading-none shadow-lg transition-all cursor-pointer"
          >
            OKAY
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
