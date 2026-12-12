import { GoogleGenAI, HarmBlockThreshold, HarmCategory, Type } from '@google/genai';
import { CASES, getDailyCase, type CaseFile, type PublicCaseFile } from '../src/data/cases';
import type { CharacterId } from '../src/data/sprites';
import { FieldValue, getAdminDb, hasFirebaseAdminConfig } from './_firebaseAdmin';

const VALID_CHARACTER_IDS: CharacterId[] = ['male', 'female', 'male2'];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const dateCaseMemoryCache = new Map<string, CaseFile>();
const idCaseMemoryCache = new Map<string, CaseFile>();

export function getKualaLumpurDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function cleanStyleText(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .trim()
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

function formatCaseId(caseNumber: number): string {
  return `CASE #${String(caseNumber).padStart(3, '0')}`;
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

function cacheCase(caseFile: CaseFile): void {
  if (caseFile.dateKey) {
    dateCaseMemoryCache.set(caseFile.dateKey, caseFile);
  }
  idCaseMemoryCache.set(caseFile.id, caseFile);
}

export function toPublicCase(caseFile: CaseFile): PublicCaseFile {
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
    const id = formatCaseId(caseNumber);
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
- STRICT PUNCTUATION: Use ONLY periods, plain commas and hyphens. NEVER use em-dashes, en-dashes, semicolons or Oxford commas.`;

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

    const rawText = (response.text ?? '').trim();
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

export async function getDailyCaseFromStoreOrGenerate(): Promise<{
  dateKey: string;
  dailyCase: CaseFile;
}> {
  const todayKey = getKualaLumpurDateKey();

  const cached = dateCaseMemoryCache.get(todayKey);
  if (cached) {
    return { dateKey: todayKey, dailyCase: cached };
  }

  if (hasFirebaseAdminConfig()) {
    try {
      const db = getAdminDb();
      const docRef = db.collection('daily_cases').doc(todayKey);
      const snap = await docRef.get();
      if (snap.exists) {
        const stored = normalizeStoredCase(snap.data() as Record<string, unknown>, todayKey);
        if (stored) {
          cacheCase(stored);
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
        cacheCase(generated);
        return { dateKey: todayKey, dailyCase: generated };
      }
    } catch (err) {
      console.error('Daily case Firestore lookup/write error:', err);
    }
  }

  // Without shared Firestore persistence across Vercel serverless functions,
  // use the deterministic built-in daily case so /api/interrogate always resolves it.
  const fallback = { ...getDailyCase(), dateKey: todayKey };
  cacheCase(fallback);
  return { dateKey: todayKey, dailyCase: fallback };
}

export async function getColdCasesArchive(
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
          cacheCase(normalized);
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
    const item: CaseFile = {
      ...builtIn,
      dateKey: pastKey,
    };
    seenIds.add(item.id);
    archive.push(item);
  }

  return archive;
}

export async function resolveCaseForInterrogation(params: {
  caseId: string;
  dateKey?: string;
}): Promise<CaseFile | null> {
  const { caseId, dateKey } = params;

  if (dateKey && DATE_KEY_PATTERN.test(dateKey)) {
    const fromMem = dateCaseMemoryCache.get(dateKey);
    if (fromMem && fromMem.id === caseId) {
      return fromMem;
    }

    if (hasFirebaseAdminConfig()) {
      try {
        const db = getAdminDb();
        const snap = await db.collection('daily_cases').doc(dateKey).get();
        if (snap.exists) {
          const normalized = normalizeStoredCase(snap.data() as Record<string, unknown>, dateKey);
          if (normalized && normalized.id === caseId) {
            cacheCase(normalized);
            return normalized;
          }
        }
      } catch (err) {
        console.error('Resolve case by dateKey error:', err);
      }
    }
  }

  const byMemId = idCaseMemoryCache.get(caseId);
  if (byMemId) {
    return byMemId;
  }

  const staticCase = CASES.find((c) => c.id === caseId);
  if (staticCase) {
    return staticCase;
  }

  if (hasFirebaseAdminConfig()) {
    try {
      const db = getAdminDb();
      const querySnap = await db
        .collection('daily_cases')
        .where('id', '==', caseId)
        .limit(1)
        .get();
      if (!querySnap.empty) {
        const docSnap = querySnap.docs[0];
        const normalized = normalizeStoredCase(
          docSnap.data() as Record<string, unknown>,
          docSnap.id
        );
        if (normalized) {
          cacheCase(normalized);
          return normalized;
        }
      }
    } catch (err) {
      console.error('Resolve case by id query error:', err);
    }
  }

  return null;
}
