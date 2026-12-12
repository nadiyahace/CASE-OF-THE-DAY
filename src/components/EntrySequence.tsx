import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { playDoorLatchClick, playDoorSlamShut } from '../utils/audio.ts';

interface EntrySequenceProps {
  onComplete: () => void;
}

export const EntrySequence: React.FC<EntrySequenceProps> = ({ onComplete }) => {
  const [slamShake, setSlamShake] = useState(false);

  useEffect(() => {
    // Subtle latch click as door starts swinging open
    const openLatchTimer = window.setTimeout(() => {
      playDoorLatchClick();
    }, 110);

    // Step 2: Heavy door-slam shut + 4px screen shake
    const doorSlamTimer = window.setTimeout(() => {
      playDoorSlamShut();
      setSlamShake(true);
    }, 840);

    // Step 3: Reveal interrogation room & flicker fluorescent spotlight on
    const completeTimer = window.setTimeout(() => {
      onComplete();
    }, 1220);

    return () => {
      window.clearTimeout(openLatchTimer);
      window.clearTimeout(doorSlamTimer);
      window.clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`relative w-full h-full bg-black overflow-hidden ${
        slamShake ? 'animate-door-slam-shake' : ''
      }`}
      style={{ perspective: '1000px' }}
    >
      {/* 3D Camera Push: Step 1 (0-0.7s approach & swing) -> Step 2 (0.7-1.1s step inside) */}
      <motion.div
        initial={{ scale: 1, x: '0%', y: '0%' }}
        animate={{
          scale: [1, 2.15, 3.1],
          x: ['0%', '-11%', '-17%'],
          y: ['0%', '-3%', '-4%'],
        }}
        transition={{
          duration: 1.08,
          times: [0, 0.65, 1],
          ease: [0.22, 0.08, 0.25, 1],
        }}
        className="relative w-full h-full origin-[61.5%_60%]"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Base Hallway Scene */}
        <img
          src="/2.png"
          alt="Interrogation room hallway"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />

        {/* Sliver of warm yellow interrogation spotlight inside the doorway */}
        <div
          className="absolute overflow-hidden pointer-events-none"
          style={{
            left: '48.3%',
            top: '31.2%',
            width: '26.5%',
            height: '68.8%',
          }}
        >
          <div className="w-full h-full bg-[#060607] relative">
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(155deg, rgba(224,186,52,0.58) 0%, rgba(182,148,36,0.28) 52%, rgba(20,18,12,0.92) 96%)',
              }}
            />
            <div
              className="absolute bottom-0 inset-x-0 h-[28%]"
              style={{
                background:
                  'radial-gradient(ellipse 90% 60% at 50% 40%, rgba(135,138,142,0.38) 0%, rgba(8,8,10,0.95) 85%)',
              }}
            />
          </div>
        </div>

        {/* Hinged dark door panel aligned precisely over the doorway on the right of 2.png */}
        <motion.div
          initial={{ rotateY: 0 }}
          animate={{ rotateY: -105 }}
          transition={{
            duration: 0.68,
            ease: [0.22, 0.61, 0.36, 1],
          }}
          className="absolute pointer-events-none"
          style={{
            left: '48.3%',
            top: '31.2%',
            width: '26.5%',
            height: '68.8%',
            transformOrigin: 'left center',
            transformStyle: 'preserve-3d',
            background: 'linear-gradient(180deg, #252527 0%, #19191B 100%)',
            boxShadow: 'inset -2px 0 0 rgba(255,255,255,0.06), 6px 0 24px rgba(0,0,0,0.85)',
          }}
        >
          {/* Subtle door latch plate on inner-right edge */}
          <div
            className="absolute right-[8%] top-[53%] w-[4.5%] h-[6%] rounded-sm bg-[#3A3B40]"
            aria-hidden="true"
          />
        </motion.div>
      </motion.div>

      {/* Darkening approach vignette */}
      <motion.div
        initial={{ opacity: 0.12 }}
        animate={{ opacity: 0.88 }}
        transition={{ duration: 0.9, ease: 'easeIn' }}
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 68% at 60% 54%, transparent 22%, rgba(0,0,0,0.96) 92%)',
        }}
      />

      {/* Step 2: Second dark slab slamming shut across the screen */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: '0%' }}
        transition={{
          delay: 0.74,
          duration: 0.14,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="absolute inset-0 bg-[#050507] pointer-events-none z-20 shadow-[-24px_0_40px_rgba(0,0,0,0.95)]"
      />
    </div>
  );
};
