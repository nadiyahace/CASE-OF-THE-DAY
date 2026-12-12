import React, { useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { motion } from 'motion/react';
import type { PublicCaseFile } from '../data/cases.ts';

interface DossierOverlayProps {
  caseFile: PublicCaseFile;
  onClose: () => void;
}

export const DossierOverlay: React.FC<DossierOverlayProps> = ({ caseFile, onClose }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4 cursor-pointer"
      role="dialog"
      aria-modal="true"
      aria-label="Case Dossier"
    >
      {/* Top-left < Back Arrow */}
      <motion.button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -12 }}
        transition={{ duration: 0.2 }}
        aria-label="Back to interrogation"
        className="absolute top-[7%] left-[3%] p-[0.6cqw] text-[#CAD3DC] hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
      >
        <ChevronLeft className="w-[5cqw] h-[5cqw] stroke-[3.5]" />
      </motion.button>

      {/* Heavy physical case folder card: click-safe inside via stopPropagation */}
      <motion.div
        initial={{ y: '75%', opacity: 0, scale: 0.96 }}
        animate={{ y: '0%', opacity: 1, scale: 1 }}
        exit={{ y: '75%', opacity: 0, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-[72%] max-w-[820px] max-h-[84%] flex items-center justify-center cursor-default"
      >
        {/* Backing folder tab offset */}
        <div
          className="absolute inset-0 -translate-x-2.5 -translate-y-2 rounded-2xl bg-[#CBD5E1] border-[4px] border-[#1f1f1f]"
          aria-hidden="true"
        />

        {/* Foreground heavy cardstock dossier paper */}
        <div className="relative w-full max-h-[84vh] rounded-2xl bg-[#F5F3EE] text-[#1a1a1a] border-[6px] border-[#1f1f1f] shadow-[0_20px_50px_rgba(0,0,0,0.85)] px-6 py-6 md:px-9 md:py-8 overflow-y-auto dossier-scroll space-y-5">
          <div className="border-b-2 border-[#1f1f1f]/20 pb-4">
            <h2 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-wide text-[#111111] leading-tight">
              {caseFile.id}: {caseFile.caseTitle}
            </h2>
            <div className="mt-2 flex flex-wrap gap-x-8 gap-y-1">
              <div className="text-base md:text-lg font-semibold text-[#1a1a1a]">
                <span className="font-extrabold uppercase text-black">NAME:</span>{' '}
                {caseFile.suspectName}
              </div>
              <div className="text-base md:text-lg font-semibold text-[#1a1a1a]">
                <span className="font-extrabold uppercase text-black">AGE:</span>{' '}
                {caseFile.age}
              </div>
            </div>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-base md:text-lg font-extrabold uppercase text-black tracking-wide">
              CASE DESCRIPTION
            </h3>
            <p className="text-base md:text-lg font-semibold leading-relaxed text-[#1a1a1a]">
              {caseFile.description}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-base md:text-lg font-extrabold uppercase text-black tracking-wide">
              CLUES
            </h3>
            <ul className="space-y-2 text-base md:text-lg font-semibold leading-relaxed text-[#1a1a1a] list-disc pl-6">
              {caseFile.clues.map((clue, idx) => (
                <li key={idx}>{clue}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-base md:text-lg font-extrabold uppercase text-black tracking-wide">
              EVIDENCE
            </h3>
            <ul className="space-y-2 text-base md:text-lg font-semibold leading-relaxed text-[#1a1a1a] list-disc pl-6">
              {caseFile.evidence.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-1.5 pb-1">
            <h3 className="text-base md:text-lg font-extrabold uppercase text-black tracking-wide">
              WITNESS TESTIMONY
            </h3>
            <p className="text-base md:text-lg font-semibold leading-relaxed text-[#1a1a1a] italic">
              {caseFile.witnessTestimony}
            </p>
          </section>
        </div>
      </motion.div>
    </motion.div>
  );
};
