import type { CharacterId } from './sprites.ts';

export interface CaseFile {
  id: string;
  dateKey?: string;
  caseNumber: number;
  characterId: CharacterId;
  caseTitle: string;
  suspectName: string;
  pronoun: 'him' | 'her';
  age: number;
  description: string;
  clues: string[];
  evidence: string[];
  witnessTestimony: string;
  secretTruth: string;
  accompliceName: string;
  initialStress: number;
  initialTrust: number;
  openingLine: string;
}

export type PublicCaseFile = Omit<CaseFile, 'secretTruth' | 'accompliceName'> & {
  secretTruth?: string;
  accompliceName?: string;
};

export const CASES: CaseFile[] = [
  {
    id: 'CASE #001',
    caseNumber: 1,
    characterId: 'male',
    caseTitle: 'THE MIDNIGHT VAULT HEIST',
    suspectName: 'MARCUS VANCE',
    pronoun: 'him',
    age: 34,
    description:
      'At 01:14 AM, $2.4M in bearer bonds vanished from the Apex Tower sub-vault without triggering the motion grid. Marcus Vance, the night-shift security technician, claims he was locked in the basement breakroom eating takeout all night.',
    clues: [
      'Security badge log shows Marcus entered Sub-Level 3 at 01:09 AM.',
      'The breakroom microwave clock was reset after a localized fuse pull at 01:11 AM.',
      'Burner phone pinged a loading dock van 100 meters away at 01:22 AM.',
    ],
    evidence: [
      'Receipt in Marcus’s pocket from Bento Express stamped 12:38 AM (already cold by 01:14).',
      'Fresh copper wire shavings caught on Marcus’s left boot tread.',
      'Vault keypad thermal scan shows four digits pressed with a gloved left hand.',
    ],
    witnessTestimony:
      'Janitor Otis Grant: "I walked past the breakroom at 01:12 AM. The door was wide open and nobody was inside. I smelled ozone near the vault stairwell."',
    secretTruth:
      'Marcus disabled the sub-level fuse box at 01:11 AM and bypassed the keypad with copper jumper wire while his handler Victor Hale waited at the loading dock van. Marcus took the job to pay off gambling debts.',
    accompliceName: 'Victor Hale',
    initialStress: 24,
    initialTrust: 15,
    openingLine:
      "You've got the wrong guy, detective. I was in the breakroom with cold noodles while whoever robbed that place walked right out.",
  },
  {
    id: 'CASE #002',
    caseNumber: 2,
    characterId: 'female',
    caseTitle: 'THE GALLERY POISONING',
    suspectName: 'ELENA ROSTOVA',
    pronoun: 'her',
    age: 29,
    description:
      'Art appraiser Julian Mercer collapsed during the VIP preview of the Obsidian Wing at 09:40 PM after sipping vintage champagne. Lead curator Elena Rostova insists she never stepped near the VIP tasting bar all evening.',
    clues: [
      'Two forged provenance certificates for the centerpiece painting were found in the trash.',
      'A crushed bitter-almond vial cap was recovered from the backstage coat check.',
      'Elena’s gallery keycard unlocked the private cellar three minutes before the toast.',
    ],
    evidence: [
      'Traces of potassium cyanide on the velvet cuff of Elena’s left blazer sleeve.',
      'Champagne flute #4 bore a partial lipstick smudge matching Elena’s shade.',
      'Deleted encrypted text at 09:15 PM: "Mercer knows it’s a fake. Handle it before 10."',
    ],
    witnessTestimony:
      'Sommelier Claire Lin: "I saw Elena by the VIP bar at 09:35 PM carrying a glass toward Julian’s table, even though she told guards she was upstairs."',
    secretTruth:
      'Elena slipped cyanide into Julian’s champagne flute because Julian discovered the centerpiece was a forgery commissioned by gallery owner Arthur Sterling. Sterling ordered her to silence Julian.',
    accompliceName: 'Arthur Sterling',
    initialStress: 22,
    initialTrust: 12,
    openingLine:
      'I run a museum-grade exhibition, not a crime scene. Ask the caterers why Mercer collapsed. I was upstairs with donors.',
  },
  {
    id: 'CASE #003',
    caseNumber: 3,
    characterId: 'male2',
    caseTitle: 'THE DOCKSIDE ARSON',
    suspectName: 'DEVON BROOKS',
    pronoun: 'him',
    age: 38,
    description:
      'Warehouse 14 at Pier 9 erupted in flames at 03:20 AM, destroying $4M in insured shipping containers. Harbor foreman Devon Brooks claims he slept at home and only drove to the pier after receiving the fire alert.',
    clues: [
      'East Gate toll camera caught Devon’s pickup truck entering Pier 9 at 02:58 AM.',
      'Sprinkler main valve in Shed B was manually chained shut using a foreman padlock.',
      'Fuel receipt for three 5-gallon jerrycans paid in cash at 02:30 AM.',
    ],
    evidence: [
      'Soot and high-octane accelerant residue soaked into Devon’s flannel jacket.',
      'Devon’s wristwatch stopped at 03:18 AM with melted bezel plastic.',
      'Insurance payout amendment signed two days earlier naming Harbor Freight Partners.',
    ],
    witnessTestimony:
      'Night Guard Mateo Ruiz: "I heard a diesel pickup peel out of Pier 9 at 03:19 AM, one minute before the explosion, with its headlights killed."',
    secretTruth:
      'Devon poured accelerant in Warehouse 14 and chained the sprinkler valve shut so shipping magnate Darius Thorne could collect the inflated insurance payout and clear union debts.',
    accompliceName: 'Darius Thorne',
    initialStress: 28,
    initialTrust: 18,
    openingLine:
      "I got woken up by sirens like everybody else. That warehouse was a tinderbox, bad wiring, not me.",
  },
  {
    id: 'CASE #004',
    caseNumber: 4,
    characterId: 'female',
    caseTitle: 'THE SILENT BOARDROOM',
    suspectName: 'CLARA CHEN',
    pronoun: 'her',
    age: 41,
    description:
      'Bio-med CFO Thomas Sato’s encrypted whistleblower drive was wiped at 11:05 PM inside the 18th-floor boardroom, hours before an SEC audit. Executive assistant Clara Chen claims she logged off at 06:00 PM and took the subway home.',
    clues: [
      'Elevator maintenance log shows an override ride to Floor 18 at 10:54 PM.',
      'Boardroom thermostat logged a sudden spike from body heat between 10:56 and 11:08 PM.',
      'Sato’s spare office key was missing from the locked reception safe.',
    ],
    evidence: [
      'Clara’s transit card wasn’t tapped until 11:24 PM at the station outside HQ.',
      'Strong neodymium magnet smudge inside Clara’s leather tote bag.',
      'Calendar invite deleted from her phone: "11:00 PM - Clean Boardroom w/ K."',
    ],
    witnessTestimony:
      'Night Receptionist Priya Patel: "I saw Clara hurry out the side stairwell around 11:15 PM clutching a padded silver drive pouch."',
    secretTruth:
      'Clara snuck back to Floor 18 at 10:54 PM, wiped Sato’s whistleblower drive with a neodymium magnet and took the backup pouch for CEO Konrad Vance, who threatened to ruin her career if she refused.',
    accompliceName: 'Konrad Vance',
    initialStress: 20,
    initialTrust: 14,
    openingLine:
      'I left at six sharp. Whatever happened on the eighteenth floor happened long after my shift ended.',
  },
  {
    id: 'CASE #005',
    caseNumber: 5,
    characterId: 'male',
    caseTitle: 'THE BLACKOUT EXPRESS',
    suspectName: 'JULIAN CROSS',
    pronoun: 'him',
    age: 27,
    description:
      'During a 90-second tunnel blackout on the 10:15 PM commuter express, a diplomatic briefcase vanished from Car 2. Off-duty conductor Julian Cross says he never left the rear brake cab.',
    clues: [
      'Emergency power breaker in Car 3 was tripped with a conductor master key.',
      'Briefcase handcuffs were picked cleanly in under 40 seconds, with no bolt cutters used.',
      'A matte-black luggage tag was tossed out the vestibule window before Central Station.',
    ],
    evidence: [
      'Tension wrench and rake lockpick tucked inside Julian’s uniform cap lining.',
      'Grease transfer from the Car 3 breaker panel on Julian’s right palm.',
      'Encrypted pager message: "Drop package at Platform 7 locker. Cash inside."',
    ],
    witnessTestimony:
      'Passenger Hannah Cho: "During the blackout, someone in a navy uniform brushed past my aisle seat toward Car 2 carrying a heavy leather case."',
    secretTruth:
      'Julian tripped the Car 3 breaker with his master key, picked the briefcase lock in Car 2 during the blackout and stashed the briefcase in Platform 7 locker for broker Nadia Kestrel.',
    accompliceName: 'Nadia Kestrel',
    initialStress: 25,
    initialTrust: 16,
    openingLine:
      "Power drops in that tunnel twice a month. I stayed in the rear cab watching the pressure gauges. Check the logs.",
  },
];

export function getLocalDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getDailyCase(date: Date = new Date()): CaseFile {
  const dateKey = getLocalDateKey(date);
  const [y, m, d] = dateKey.split('-').map(Number);
  const epochUtc = Date.UTC(2026, 11, 11);
  const currentUtc = Date.UTC(y, m - 1, d);
  const dayDiff = Math.floor((currentUtc - epochUtc) / (1000 * 60 * 60 * 24));
  const index = ((dayDiff % CASES.length) + CASES.length) % CASES.length;
  return {
    ...CASES[index],
    dateKey,
  };
}

export function getCaseById(caseId: string): CaseFile | undefined {
  return CASES.find((c) => c.id === caseId);
}
