export type CharacterId = 'male' | 'female' | 'male2';
export type SpriteEmotion = 'smug' | 'defensive' | 'sweaty' | 'angry';

export const SUSPECT_SPRITES: Record<CharacterId, Record<SpriteEmotion, string>> = {
  female: {
    smug: '/femaleSmug.png',
    defensive: '/femaleDefensive.png',
    sweaty: '/femaleSweaty.png',
    angry: '/femaleAngry.png',
  },
  male: {
    smug: '/maleSmug.png',
    defensive: '/maleDefensive.png',
    sweaty: '/maleSweating.png',
    angry: '/maleAngry.png',
  },
  male2: {
    smug: '/male2Smug.png',
    defensive: '/male2Defensive.png',
    sweaty: '/male2Sweating.png',
    angry: '/male2Angry.png',
  },
};

export function getEmotionFromStress(stress: number): SpriteEmotion {
  if (stress <= 35) return 'smug';
  if (stress <= 64) return 'defensive';
  if (stress <= 85) return 'sweaty';
  return 'angry';
}

export function getStressZone(stress: number): 'calm' | 'defensive' | 'sweet' | 'danger' {
  if (stress <= 35) return 'calm';
  if (stress <= 64) return 'defensive';
  if (stress <= 85) return 'sweet';
  return 'danger';
}

export function getStressEmoji(stress: number): string {
  if (stress <= 35) return '🟦';
  if (stress <= 64) return '🟨';
  if (stress <= 85) return '🟩';
  return '🟥';
}
