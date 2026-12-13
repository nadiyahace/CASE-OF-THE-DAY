import { GoogleGenAI, HarmBlockThreshold, HarmCategory, Type } from '@google/genai';
import { cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

type CharacterId = 'male' | 'female' | 'male2';

interface CaseFile {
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

type PublicCaseFile = Omit<CaseFile, 'secretTruth' | 'accompliceName'>;

export interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const CASES: CaseFile[] = [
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

const VALID_CHARACTER_IDS: CharacterId[] = ['male', 'female', 'male2'];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseServiceAccount(raw: string): ServiceAccount | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'MY_FIREBASE_SERVICE_ACCOUNT_KEY') return null;

  let jsonText = trimmed;
  if (!trimmed.startsWith('{')) {
    try {
      jsonText = Buffer.from(trimmed, 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (typeof parsed.private_key === 'string') {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    if (
      typeof parsed.project_id === 'string' &&
      typeof parsed.client_email === 'string' &&
      typeof parsed.private_key === 'string'
    ) {
      return parsed as unknown as ServiceAccount;
    }
    return null;
  } catch {
    return null;
  }
}

function hasFirebaseAdminConfig(): boolean {
  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  return typeof rawKey === 'string' && parseServiceAccount(rawKey) !== null;
}

function getFirebaseAdminApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawKey || rawKey === 'MY_FIREBASE_SERVICE_ACCOUNT_KEY') {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not configured.');
  }

  const serviceAccount = parseServiceAccount(rawKey);
  if (!serviceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is invalid JSON.');
  }

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

function getAdminDb(): Firestore {
  return getFirestore(getFirebaseAdminApp(), '(default)');
}

function getKualaLumpurDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getBuiltInDailyCase(todayKey: string): CaseFile {
  const [y, m, d] = todayKey.split('-').map(Number);
  const epochUtc = Date.UTC(2026, 11, 11);
  const currentUtc = Date.UTC(y, m - 1, d);
  const dayDiff = Math.floor((currentUtc - epochUtc) / (1000 * 60 * 60 * 24));
  const index = ((dayDiff % CASES.length) + CASES.length) % CASES.length;
  return {
    ...CASES[index],
    dateKey: todayKey,
  };
}

function cleanStyleText(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .trim()
    .replace(/\*/g, '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/;/g, ',')
    .replace(/\s{2,}/g, ' ');
  return cleaned || fallback;
}

function normalizeStringArray(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const items = raw
    .map((item) => cleanStyleText(item))
    .filter((item) => item.length > 0)
    .slice(0, 4);
  return items.length >= 2 ? items : fallback;
}

function shiftDateKey(dateKey: string, offsetDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

function computeSequentialCaseNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const epochUtc = Date.UTC(2026, 11, 11);
  const currentUtc = Date.UTC(y, m - 1, d);
  const dayDiff = Math.floor((currentUtc - epochUtc) / (1000 * 60 * 60 * 24));
  return Math.max(6, dayDiff + 6);
}

function normalizeStoredCase(raw: Record<string, unknown>, fallbackDateKey?: string): CaseFile | null {
  const id = cleanStyleText(raw.id);
  const caseTitle = cleanStyleText(raw.caseTitle);
  const suspectName = cleanStyleText(raw.suspectName);
  const description = cleanStyleText(raw.description);
  const witnessTestimony = cleanStyleText(raw.witnessTestimony);
  const secretTruth = cleanStyleText(raw.secretTruth);
  const accompliceName = cleanStyleText(raw.accompliceName);
  const openingLine = cleanStyleText(raw.openingLine);

  if (
    !id ||
    !caseTitle ||
    !suspectName ||
    !description ||
    !witnessTestimony ||
    !secretTruth ||
    !accompliceName ||
    !openingLine
  ) {
    return null;
  }

  const rawChar = typeof raw.characterId === 'string' ? raw.characterId : '';
  const characterId: CharacterId = VALID_CHARACTER_IDS.includes(rawChar as CharacterId)
    ? (rawChar as CharacterId)
    : 'male';

  const pronoun: 'him' | 'her' =
    raw.pronoun === 'her' || (raw.pronoun !== 'him' && characterId === 'female') ? 'her' : 'him';

  const caseNumber =
    typeof raw.caseNumber === 'number' && Number.isFinite(raw.caseNumber)
      ? Math.max(1, Math.round(raw.caseNumber))
      : 1;

  const age =
    typeof raw.age === 'number' && Number.isFinite(raw.age)
      ? Math.max(21, Math.min(75, Math.round(raw.age)))
      : 32;

  const initialStress =
    typeof raw.initialStress === 'number' && Number.isFinite(raw.initialStress)
      ? Math.max(15, Math.min(35, Math.round(raw.initialStress)))
      : 24;

  const initialTrust =
    typeof raw.initialTrust === 'number' && Number.isFinite(raw.initialTrust)
      ? Math.max(8, Math.min(25, Math.round(raw.initialTrust)))
      : 14;

  const clues = normalizeStringArray(raw.clues, []);
  const evidence = normalizeStringArray(raw.evidence, []);
  if (clues.length < 2 || evidence.length < 2) {
    return null;
  }

  const dateKey =
    typeof raw.dateKey === 'string' && DATE_KEY_PATTERN.test(raw.dateKey)
      ? raw.dateKey
      : fallbackDateKey;

  return {
    id,
    dateKey,
    caseNumber,
    characterId,
    caseTitle,
    suspectName,
    pronoun,
    age,
    description,
    clues,
    evidence,
    witnessTestimony,
    secretTruth,
    accompliceName,
    initialStress,
    initialTrust,
    openingLine,
  };
}

function toPublicCase(caseFile: CaseFile): PublicCaseFile {
  const { secretTruth: _secretTruth, accompliceName: _accompliceName, ...publicFields } = caseFile;
  return publicFields;
}

async function generateDailyCaseWithGemini(todayKey: string): Promise<CaseFile | null> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const caseNumber = computeSequentialCaseNumber(todayKey);
    const id = `CASE #${String(caseNumber).padStart(3, '0')}`;
    const characterId = VALID_CHARACTER_IDS[caseNumber % VALID_CHARACTER_IDS.length];
    const pronoun: 'him' | 'her' = characterId === 'female' ? 'her' : 'him';
    const recentTitles = CASES.map((c) => c.caseTitle).join(', ');

    const prompt = `Create one original, 100% fictional detective murder mystery or high-stakes crime interrogation case for daily date ${todayKey}.
Assign characterId "${characterId}" and pronoun "${pronoun}".
Avoid duplicating any of these existing case titles: ${recentTitles}.

GUARDRAILS:
- Classic fictional detective mysteries (poisoning, gunshot, blunt force, staged accident, burglary cover-up or insider sabotage) are encouraged.
- Every suspect, victim, witness, company and location MUST be 100% fictional. Never mention real people, celebrities, politicians or real-world controversies.
- No gratuitous gore, torture, self-harm, slurs, hate speech or sexual content.
- STRICT PUNCTUATION: Use ONLY periods, plain commas and hyphens. NEVER use em-dashes, en-dashes, semicolons, Oxford commas or AI buzzwords.`;

    const dailyCaseConfig = {
      safetySettings: [
        {
          category: HarmCategory.HARM_CATEGORY_HARASSMENT,
          threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH,
        },
        {
          category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
          threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH,
        },
        {
          category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
        },
      ],
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          caseTitle: {
            type: Type.STRING,
            description: 'Uppercase noir mystery title, 2 to 5 words.',
          },
          suspectName: {
            type: Type.STRING,
            description: 'Uppercase 100% fictional suspect full name.',
          },
          age: {
            type: Type.INTEGER,
            description: 'Suspect age between 24 and 62.',
          },
          description: {
            type: Type.STRING,
            description: '2-sentence case briefing stating the crime, time and suspect alibi.',
          },
          clues: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 3 crisp investigative clues.',
          },
          evidence: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 3 concrete physical or digital evidence items.',
          },
          witnessTestimony: {
            type: Type.STRING,
            description: '1 short witness quote contradicting the suspect alibi.',
          },
          secretTruth: {
            type: Type.STRING,
            description: 'Exact true sequence of what the suspect did and why.',
          },
          accompliceName: {
            type: Type.STRING,
            description: '100% fictional accomplice or handler full name.',
          },
          initialStress: {
            type: Type.INTEGER,
            description: 'Starting stress from 18 to 30.',
          },
          initialTrust: {
            type: Type.INTEGER,
            description: 'Starting trust from 10 to 20.',
          },
          openingLine: {
            type: Type.STRING,
            description: '1 to 2 punchy defensive opening sentences from the suspect.',
          },
        },
        required: [
          'caseTitle',
          'suspectName',
          'age',
          'description',
          'clues',
          'evidence',
          'witnessTestimony',
          'secretTruth',
          'accompliceName',
          'initialStress',
          'initialTrust',
          'openingLine',
        ],
      },
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: dailyCaseConfig,
      });
    } catch (primaryErr: unknown) {
      const status = (primaryErr as { status?: unknown })?.status;
      const msg = String((primaryErr as { message?: unknown })?.message ?? '');
      if (status === 404 || /NOT_FOUND|not found|no longer available/i.test(msg)) {
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: prompt,
          config: dailyCaseConfig,
        });
      } else {
        throw primaryErr;
      }
    }

    const rawText = (response.text ?? '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    if (!rawText) return null;

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    return normalizeStoredCase(
      {
        ...parsed,
        id,
        caseNumber,
        characterId,
        pronoun,
        dateKey: todayKey,
        caseTitle: cleanStyleText(parsed.caseTitle).toUpperCase(),
        suspectName: cleanStyleText(parsed.suspectName).toUpperCase(),
      },
      todayKey
    );
  } catch (err) {
    console.error('Daily case Gemini generation error:', err);
    return null;
  }
}

async function getDailyCaseFromStoreOrGenerate(): Promise<{
  dateKey: string;
  dailyCase: CaseFile;
}> {
  const todayKey = getKualaLumpurDateKey();

  if (hasFirebaseAdminConfig()) {
    try {
      const db = getAdminDb();
      const docRef = db.collection('daily_cases').doc(todayKey);
      const snap = await docRef.get();
      if (snap.exists) {
        const stored = normalizeStoredCase(snap.data() as Record<string, unknown>, todayKey);
        if (stored) {
          return { dateKey: todayKey, dailyCase: stored };
        }
      }

      const generated = await generateDailyCaseWithGemini(todayKey);
      if (generated) {
        await docRef.set({
          ...generated,
          dateKey: todayKey,
          createdAt: FieldValue.serverTimestamp(),
        });
        return { dateKey: todayKey, dailyCase: generated };
      }
    } catch (err) {
      console.error('Daily case Firestore lookup/write error:', err);
    }
  }

  return {
    dateKey: todayKey,
    dailyCase: getBuiltInDailyCase(todayKey),
  };
}

async function getColdCasesArchive(
  todayKey: string,
  activeDailyCaseId: string
): Promise<CaseFile[]> {
  const archive: CaseFile[] = [];
  const seenIds = new Set<string>();

  if (hasFirebaseAdminConfig()) {
    try {
      const db = getAdminDb();
      const snapshot = await db
        .collection('daily_cases')
        .where('dateKey', '<', todayKey)
        .orderBy('dateKey', 'desc')
        .limit(60)
        .get();

      for (const docSnap of snapshot.docs) {
        const normalized = normalizeStoredCase(
          docSnap.data() as Record<string, unknown>,
          docSnap.id
        );
        if (normalized && normalized.id !== activeDailyCaseId && !seenIds.has(normalized.id)) {
          seenIds.add(normalized.id);
          archive.push(normalized);
        }
      }
    } catch (err) {
      console.error('Cold cases Firestore query error:', err);
    }
  }

  const orderedBuiltins = [...CASES].reverse();
  let dayBack = 1;
  for (const builtIn of orderedBuiltins) {
    if (builtIn.id === activeDailyCaseId || seenIds.has(builtIn.id)) {
      continue;
    }
    const pastKey = shiftDateKey(todayKey, -dayBack);
    dayBack += 1;
    seenIds.add(builtIn.id);
    archive.push({
      ...builtIn,
      dateKey: pastKey,
    });
  }

  return archive;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  try {
    const { dateKey, dailyCase } = await getDailyCaseFromStoreOrGenerate();
    const coldCases = await getColdCasesArchive(dateKey, dailyCase.id);

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      dateKey,
      dailyCase: toPublicCase(dailyCase),
      coldCases: coldCases.map(toPublicCase),
    });
  } catch (err: unknown) {
    console.error('Daily case endpoint error:', err);
    res.status(500).json({
      error: 'Unable to load the daily case right now. Please try again.',
    });
  }
}
