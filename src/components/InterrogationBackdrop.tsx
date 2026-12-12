import React, { useEffect } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import {
  getEmotionFromStress,
  getStressZone,
  SUSPECT_SPRITES,
  type CharacterId,
} from '../data/sprites.ts';

interface InterrogationBackdropProps {
  characterId?: CharacterId;
  suspectName?: string;
  stress?: number;
  flinchTrigger?: number;
  showSuspect?: boolean;
  spotlightEntry?: boolean;
  dimmed?: boolean;
  children?: React.ReactNode;
}

export const InterrogationBackdrop: React.FC<InterrogationBackdropProps> = ({
  characterId = 'male',
  suspectName = 'Suspect',
  stress = 20,
  flinchTrigger = 0,
  showSuspect = true,
  spotlightEntry = false,
  dimmed = false,
  children,
}) => {
  const emotion = getEmotionFromStress(stress);
  const zone = getStressZone(stress);
  const spriteSrc = SUSPECT_SPRITES[characterId][emotion];
  const flinchControls = useAnimationControls();

  useEffect(() => {
    if (flinchTrigger > 0) {
      flinchControls.start({
        x: [0, -11, 7, -3, 0],
        y: [0, 5, -2, 0],
        scale: [1, 0.965, 1.02, 1],
        transition: {
          duration: 0.34,
          ease: [0.22, 1, 0.36, 1],
        },
      });
    }
  }, [flinchTrigger, flinchControls]);

  const tremorClass =
    zone === 'danger'
      ? 'animate-tremor-fast'
      : zone === 'sweet'
        ? 'animate-tremor-subtle'
        : '';

  return (
    <div className="relative w-full h-full bg-black overflow-hidden select-none">
      {/* Textured grey concrete floor band across lower-middle */}
      <div
        className="absolute inset-x-0 bottom-0 h-[55%] pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 45% at 50% 44%, rgba(128,132,138,0.52) 0%, rgba(72,76,82,0.34) 45%, rgba(0,0,0,0.98) 88%)',
        }}
      />
      {/* Subtle floor concrete grain */}
      <svg
        className="absolute inset-x-0 bottom-[14%] h-[42%] w-full opacity-[0.18] pointer-events-none mix-blend-overlay"
        aria-hidden="true"
      >
        <filter id="floorNoise">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.65"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#floorNoise)" />
      </svg>

      {/* Warm yellow overhead spotlight cone with entry flicker + gentle shimmer */}
      <div
        className={`absolute inset-0 pointer-events-none ${
          spotlightEntry ? 'animate-spotlight-entry' : 'animate-spotlight-shimmer'
        }`}
      >
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[56%] h-[82%]"
          style={{
            clipPath: 'polygon(26% 0%, 74% 0%, 100% 100%, 0% 100%)',
            background:
              'linear-gradient(180deg, rgba(188,154,38,0.42) 0%, rgba(164,132,32,0.22) 48%, rgba(130,104,24,0.03) 96%, rgba(0,0,0,0) 100%)',
          }}
        />
        <div
          className="absolute top-[-4%] left-1/2 -translate-x-1/2 w-[28%] h-[18%] rounded-full blur-xl"
          style={{
            background: 'radial-gradient(circle, rgba(220,185,62,0.42) 0%, transparent 72%)',
          }}
        />
      </div>

      {/* Empty interrogation chair silhouette centered behind table */}
      <div
        className="absolute left-1/2 -translate-x-1/2 bottom-[14%] w-[21.5%] h-[32%] pointer-events-none flex flex-col items-center justify-end"
        aria-hidden="true"
      >
        <div className="w-full h-[66%] rounded-[1.1cqw] bg-[#16151C] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]" />
        <div className="w-[82%] h-[34%] flex justify-between px-[4%]">
          <div className="w-[9%] h-full bg-[#242428]" />
          <div className="w-[9%] h-full bg-[#242428]" />
        </div>
      </div>

      {/* Fixed Suspect Container anchored flush to top edge of trapezoid desk */}
      {showSuspect && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 bottom-[18%] w-[28%] h-[58%] pointer-events-none z-10 transition-opacity duration-300 ${
            dimmed ? 'opacity-30' : 'opacity-100'
          }`}
        >
          {/* Idle 3px vertical breathing loop */}
          <div className="w-full h-full animate-idle-breath">
            {/* Spring recoil / flinch on stress spike */}
            <motion.div animate={flinchControls} className="w-full h-full">
              {/* Stress tremor layer */}
              <div className={`relative w-full h-full ${tremorClass}`}>
                {/* Smooth crossfade between Smug, Defensive, Sweaty, Angry */}
                <AnimatePresence mode="sync">
                  <motion.img
                    key={emotion}
                    src={spriteSrc}
                    alt={suspectName}
                    referrerPolicy="no-referrer"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_1cqw_2cqw_rgba(0,0,0,0.75)]"
                  />
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </div>
      )}

      {/* Dark Trapezoid Interrogation Table at bottom center */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[62%] h-[18%] z-20 pointer-events-none"
        style={{
          clipPath: 'polygon(10% 0%, 90% 0%, 100% 100%, 0% 100%)',
          background: 'linear-gradient(180deg, #101114 0%, #060708 100%)',
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.08)',
        }}
      >
        <div className="w-[80%] mx-auto h-[1px] bg-white/10" />
      </div>

      {/* Danger Zone crimson edge vignette heartbeat (stress 86-100) */}
      {zone === 'danger' && showSuspect && (
        <div
          className="absolute inset-0 pointer-events-none z-30 animate-danger-heartbeat"
          style={{
            boxShadow: 'inset 0 0 8.5cqw 2.6cqw rgba(194, 39, 60, 0.78)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Foreground HUD / Screen Slot */}
      {children}
    </div>
  );
};
