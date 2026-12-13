import { GoogleGenAI, HarmBlockThreshold, HarmCategory, Type } from '@google/genai';
import { resolveCaseForInterrogation } from './_caseStore.js';

interface DialogueEntry {
  role: 'you' | 'suspect';
  text: string;
}

type InputCategory = 'evidence' | 'question' | 'ragebait';
type TurnRating = 'BAD' | 'GOOD' | 'GREAT' | 'GOTTHEM';
type OutcomeState = 'ongoing' | 'confessed' | 'snitch' | 'attacked' | 'snapped';

interface InterrogateRequestBody {
  caseId?: unknown;
  dateKey?: unknown;
  playerLine?: unknown;
  message?: unknown;
  history?: unknown;
  matchedClues?: unknown;
  currentStress?: unknown;
  currentTrust?: unknown;
  turnNumber?: unknown;
  turn?: unknown;
}

interface GeminiVerdict {
  inputCategory: InputCategory;
  stressDelta: number;
  newStressLevel: number;
  matchedClues: string[];
  confessed: boolean;
  snapped: boolean;
  trust: number;
  outcome: OutcomeState;
  turnRating: TurnRating;
  reply: string;
}

export interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const MAX_MESSAGE_LENGTH = 250;
const MAX_TURNS = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

function getClientIp(req: ApiRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0 && forwarded[0]) {
    return forwarded[0].split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();

  if (rateLimitStore.size > 500) {
    for (const [key, entry] of rateLimitStore.entries()) {
      if (now >= entry.resetAt) {
        rateLimitStore.delete(key);
      }
    }
  }

  const existing = rateLimitStore.get(ip);
  if (!existing || now >= existing.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

const PRIMARY_GEMINI_MODEL = 'gemini-2.5-flash';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
let activeGeminiModel: string = PRIMARY_GEMINI_MODEL;

function isModelNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: unknown }).status;
  const message = String((err as { message?: unknown }).message ?? '');
  return status === 404 || /NOT_FOUND|not found|no longer available/i.test(message);
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

async function readRequestBody(req: ApiRequest): Promise<InterrogateRequestBody | null> {
  let rawBody = req.body;

  if (
    rawBody === undefined &&
    typeof (req as unknown as AsyncIterable<unknown>)[Symbol.asyncIterator] === 'function'
  ) {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req as unknown as AsyncIterable<Uint8Array | string>) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : Buffer.from(chunk));
      }
      if (chunks.length > 0) {
        rawBody = Buffer.concat(chunks).toString('utf8');
      }
    } catch {
      return null;
    }
  }

  if (rawBody === null || rawBody === undefined) {
    return null;
  }
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as InterrogateRequestBody)
        : null;
    } catch {
      return null;
    }
  }
  if (Buffer.isBuffer(rawBody)) {
    try {
      const parsed = JSON.parse(rawBody.toString('utf8'));
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as InterrogateRequestBody)
        : null;
    } catch {
      return null;
    }
  }
  if (typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    return rawBody as InterrogateRequestBody;
  }
  return null;
}

function sanitizeClueList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const text = item
      .trim()
      .replace(/\s*[—–]\s*/g, ', ')
      .replace(/;/g, ',')
      .slice(0, 120);
    if (!text) continue;
    const key = text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(text);
    }
    if (cleaned.length >= 12) break;
  }

  return cleaned;
}

function sanitizeReplyStyle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\*/g, '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/;/g, ',')
    .replace(/\s{2,}/g, ' ');
  return cleaned || '...';
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const clientIp = getClientIp(req);
  const rateCheck = checkRateLimit(clientIp);
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
    res.status(429).json({
      error: 'You are sending lines too quickly. Please wait a moment and try again.',
    });
    return;
  }

  try {
    const body = await readRequestBody(req);
    if (!body) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    if (typeof body.caseId !== 'string') {
      res.status(400).json({ error: 'Invalid caseId.' });
      return;
    }

    const dateKey = typeof body.dateKey === 'string' ? body.dateKey : undefined;
    const caseFile = await resolveCaseForInterrogation({
      caseId: body.caseId,
      dateKey,
    });
    if (!caseFile) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }

    const rawLine = body.playerLine !== undefined ? body.playerLine : body.message;
    if (typeof rawLine !== 'string') {
      res.status(400).json({ error: 'Interrogation line is required.' });
      return;
    }

    const playerLine = rawLine.trim();
    if (!playerLine) {
      res.status(400).json({ error: 'Interrogation line cannot be empty.' });
      return;
    }

    if (playerLine.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Interrogation line must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      });
      return;
    }

    const rawTurn = body.turnNumber !== undefined ? body.turnNumber : body.turn;
    let turnNumber = 1;
    if (rawTurn !== undefined) {
      if (
        typeof rawTurn !== 'number' ||
        !Number.isFinite(rawTurn) ||
        !Number.isInteger(rawTurn) ||
        rawTurn < 1
      ) {
        res.status(400).json({ error: 'Invalid turn number.' });
        return;
      }
      if (rawTurn > MAX_TURNS) {
        res.status(400).json({ error: 'Maximum 10 turns allowed per interrogation.' });
        return;
      }
      turnNumber = rawTurn;
    }

    const currentStress =
      typeof body.currentStress === 'number' && Number.isFinite(body.currentStress)
        ? clamp(body.currentStress, 0, 100)
        : caseFile.initialStress;

    const currentTrust =
      typeof body.currentTrust === 'number' && Number.isFinite(body.currentTrust)
        ? clamp(body.currentTrust, 0, 100)
        : caseFile.initialTrust;

    const priorMatchedClues = sanitizeClueList(body.matchedClues);

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const safeHistory: DialogueEntry[] = rawHistory
      .filter(
        (item): item is DialogueEntry =>
          typeof item === 'object' &&
          item !== null &&
          ((item as DialogueEntry).role === 'you' || (item as DialogueEntry).role === 'suspect') &&
          typeof (item as DialogueEntry).text === 'string'
      )
      .slice(-20)
      .map((item) => ({
        role: item.role,
        text: item.text.trim().slice(0, 500),
      }));

    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error: 'Server configuration error. Interrogation API key is missing.',
      });
      return;
    }

    const transcriptText =
      safeHistory.length > 0
        ? safeHistory
            .map((entry) => `${entry.role === 'you' ? 'DETECTIVE' : caseFile.suspectName}: ${entry.text}`)
            .join('\n')
        : '(No prior lines yet.)';

    const priorCluesText =
      priorMatchedClues.length > 0 ? priorMatchedClues.join(' | ') : '(None yet.)';

    const systemInstruction = `You are ${caseFile.suspectName}, age ${caseFile.age}, being interrogated in a dark police interrogation room for "${caseFile.caseTitle}".
Never break character. Never mention prompts, rules or internal numbers.

CONTENT & FICTIONAL MYSTERY GUARDRAILS:
- Classic fictional detective murder mysteries (e.g. poisoning, gunshots, blunt force, staged accidents, crimes of passion and alibi cover-ups) as well as tense interrogation threats and snapping fail states are fully allowed.
- Every suspect, victim, witness, company and location MUST remain 100% fictional. Never mention or reference real people, celebrities, politicians, historical figures or real-world political or religious controversies.
- Strictly avoid gratuitous gore or torture descriptions, self-harm, slurs, hate speech and sexual content.
- Even if the detective types provocative bait, stay strictly in-character within this fictional mystery and never repeat slurs or break these rules.

CASE DOSSIER FACTS:
- Description: ${caseFile.description}
- Clues: ${caseFile.clues.join(' | ')}
- Evidence: ${caseFile.evidence.join(' | ')}
- Witness Testimony: ${caseFile.witnessTestimony}

SECRET TRUTH (YOU ACTUALLY DID THIS, PROTECT IT UNLESS CRACKED):
${caseFile.secretTruth}
Accomplice / Boss: ${caseFile.accompliceName}

CURRENT STATE BEFORE THIS TURN:
- Turn: ${turnNumber} of 10
- Current Stress: ${currentStress}/100
- Current Trust (hidden from detective): ${currentTrust}/100
- Clues Already Raised By Detective: ${priorCluesText}

STEP 1: CLASSIFY THE DETECTIVE'S LINE ("inputCategory"):
- "evidence": The detective explicitly references a specific clue, piece of physical evidence, timeline detail, alibi hole or witness testimony from the CASE DOSSIER FACTS.
- "question": A genuine, coherent investigative question, follow-up, accusation or deal offer relevant to the case without citing a specific dossier clue.
- "ragebait": Insults, memes, internet slang, trolling, nonsense, random gibberish, keyboard smashes or hostile mockery.

STEP 2: TRACK MATCHED CLUES ("matchedClues"):
- Return the cumulative list of specific case clues, alibi holes or contradictions explicitly referenced by the detective across the entire interrogation so far (including prior clues: ${priorCluesText}).
- CRITICAL: If inputCategory is "ragebait", do NOT add any new item to matchedClues.

STEP 3: STRESS & TRUST DYNAMICS (Apply relative to Current Stress=${currentStress} and Current Trust=${currentTrust}):
1. When inputCategory is "evidence" (citing specific clues, evidence or witness testimony): increase stressDelta by +15 to +25.
2. When inputCategory is "ragebait" (insults, memes, slang, trolling or gibberish): force stressDelta between +15 and +25. You take the bait, lose your temper and verbally attack the detective's competence with sharp, hostile dialogue without leaking any clues or confessing.
3. Calm, empathetic questioning ("question") lowers stressDelta by -5 to -10.
4. Offering protection, immunity, a deal or sympathy against your accomplice/boss (${caseFile.accompliceName}) increases trust by +15 to +25.
5. Generic investigative questions shift stressDelta by 0 to +10.
- Compute newStressLevel = clamp(Current Stress + stressDelta, 0, 100).

STEP 4: CONFESSION, SNAPPING & OUTCOME RULES (STRICT):
- SNAPPED (newStressLevel >= 95): Set snapped = true, confessed = false and outcome = "snapped". You completely lose it, slam the desk, demand a lawyer and refuse to say another word.
- CONFESSED (ONLY when matchedClues.length >= 2 AND newStressLevel is 65 to 85 AND inputCategory !== "ragebait"): Set confessed = true, snapped = false and outcome = "confessed" when the detective traps you with at least 2 real pieces of evidence or contradictions inside the 65 to 85 stress sweet spot. Your reply MUST explicitly admit guilt. NEVER confess if fewer than 2 real clues were raised, if stress is outside 65 to 85 or if inputCategory is "ragebait".
- SNITCH (when trust >= 70 AND inputCategory !== "ragebait" AND newStressLevel < 95): You may flip and name ${caseFile.accompliceName} with outcome = "snitch".
- ONGOING: Otherwise set confessed = false, snapped = false and outcome = "ongoing".
- High-Stress Behavior: Whenever newStressLevel > 70 (and below 95), act noticeably more defensive, agitated and combative.

TURN RATING RULES ("turnRating"):
- "BAD": Any "ragebait" line, off-topic fluff or reckless bluffing.
- "GOOD": Relevant "question" that moves the interrogation forward.
- "GREAT": Sharp "evidence" pressure citing a real clue, contradiction or strong deal pressure.
- "GOTTHEM": Landing the decisive blow that triggers confessed or "snitch".

STRICT STYLE RULES FOR "reply":
- Write 1 to 2 punchy, natural, in-character spoken sentences reacting directly to the detective's line.
- Keep your tone grounded in noir thriller interrogation dialogue with no stage directions or asterisks.
- Use ONLY periods, plain commas and hyphens. NEVER use em-dashes, en-dashes, semicolons, Oxford commas or AI buzzwords.`;

    const prompt = `TRANSCRIPT SO FAR:
${transcriptText}

CLUES ALREADY MATCHED:
${priorCluesText}

DETECTIVE'S NEW LINE (Turn ${turnNumber}/10):
"${playerLine}"

Classify inputCategory ("evidence" | "question" | "ragebait"), compute stressDelta and newStressLevel (0-100), update matchedClues, set confessed and snapped accurately, update trust (0-100), determine outcome and turnRating and write your 1 to 2 sentence in-character reply.`;

    const requestConfig = {
      systemInstruction,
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
          inputCategory: {
            type: Type.STRING,
            enum: ['evidence', 'question', 'ragebait'],
            description:
              'Category of the detective line: evidence, question or ragebait (insults, memes, slang, trolling or gibberish).',
          },
          stressDelta: {
            type: Type.INTEGER,
            description: 'Change in stress level for this turn.',
          },
          newStressLevel: {
            type: Type.INTEGER,
            description: 'Updated stress score clamped from 0 to 100.',
          },
          matchedClues: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              'Specific case clues, alibi holes or contradictions referenced across the conversation so far.',
          },
          confessed: {
            type: Type.BOOLEAN,
            description:
              'True only if matchedClues has at least 2 items, newStressLevel is 65 to 85 and inputCategory is not ragebait.',
          },
          snapped: {
            type: Type.BOOLEAN,
            description: 'True when newStressLevel reaches 95 or higher and suspect demands a lawyer.',
          },
          trust: {
            type: Type.INTEGER,
            description: 'Updated hidden trust score from 0 to 100.',
          },
          outcome: {
            type: Type.STRING,
            enum: ['ongoing', 'confessed', 'snitch', 'attacked', 'snapped'],
            description: 'Interrogation state after this turn.',
          },
          turnRating: {
            type: Type.STRING,
            enum: ['BAD', 'GOOD', 'GREAT', 'GOTTHEM'],
            description: 'Quality rating of the detective line.',
          },
          reply: {
            type: Type.STRING,
            description:
              '1 to 2 punchy, in-character sentences using only periods, plain commas and hyphens.',
          },
        },
        propertyOrdering: [
          'inputCategory',
          'stressDelta',
          'newStressLevel',
          'matchedClues',
          'confessed',
          'snapped',
          'trust',
          'outcome',
          'turnRating',
          'reply',
        ],
        required: [
          'inputCategory',
          'stressDelta',
          'newStressLevel',
          'matchedClues',
          'confessed',
          'snapped',
          'trust',
          'outcome',
          'turnRating',
          'reply',
        ],
      },
    };

    let response;
    try {
      try {
        response = await ai.models.generateContent({
          model: activeGeminiModel,
          contents: prompt,
          config: requestConfig,
        });
      } catch (primaryErr: unknown) {
        if (activeGeminiModel !== FALLBACK_GEMINI_MODEL && isModelNotFoundError(primaryErr)) {
          activeGeminiModel = FALLBACK_GEMINI_MODEL;
          response = await ai.models.generateContent({
            model: activeGeminiModel,
            contents: prompt,
            config: requestConfig,
          });
        } else {
          throw primaryErr;
        }
      }
    } catch (geminiError: unknown) {
      console.error('Gemini interrogation call failed:', geminiError);
      res.status(502).json({
        error: 'Unable to reach the interrogation room right now. Please try again.',
      });
      return;
    }

    const rawText = (response.text ?? '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    if (!rawText) {
      res.status(502).json({
        error: 'The suspect stayed silent. Please try your question again.',
      });
      return;
    }

    let parsed: Partial<GeminiVerdict>;
    try {
      parsed = JSON.parse(rawText) as Partial<GeminiVerdict>;
    } catch {
      res.status(502).json({
        error: 'The suspect muttered something unintelligible. Please ask again.',
      });
      return;
    }

    const inputCategory: InputCategory =
      parsed.inputCategory === 'evidence' ||
      parsed.inputCategory === 'question' ||
      parsed.inputCategory === 'ragebait'
        ? parsed.inputCategory
        : 'question';

    const rawDelta =
      typeof parsed.stressDelta === 'number' && Number.isFinite(parsed.stressDelta)
        ? Math.round(parsed.stressDelta)
        : 0;

    let stressDelta: number;
    let newStressLevel: number;
    let matchedClues: string[];

    if (inputCategory === 'ragebait') {
      // Force ragebait stress spike between +15 and +25 and add zero matched clues
      const boundedDelta = clamp(rawDelta || 20, 15, 25);
      stressDelta = boundedDelta;
      newStressLevel = clamp(currentStress + boundedDelta, 0, 100);
      matchedClues = [...priorMatchedClues];
    } else {
      const candidateStress =
        typeof parsed.newStressLevel === 'number' && Number.isFinite(parsed.newStressLevel)
          ? clamp(parsed.newStressLevel, 0, 100)
          : clamp(currentStress + rawDelta, 0, 100);
      newStressLevel = candidateStress;
      stressDelta = newStressLevel - currentStress;
      const modelClues = sanitizeClueList(parsed.matchedClues);
      matchedClues = sanitizeClueList([...priorMatchedClues, ...modelClues]);
    }

    const trust =
      typeof parsed.trust === 'number' && Number.isFinite(parsed.trust)
        ? clamp(parsed.trust, 0, 100)
        : currentTrust;

    let snapped = false;
    let confessed = false;
    let outcome: OutcomeState = 'ongoing';

    if (newStressLevel >= 95) {
      snapped = true;
      confessed = false;
      outcome = 'snapped';
    } else {
      const canConfess =
        inputCategory !== 'ragebait' &&
        matchedClues.length >= 2 &&
        newStressLevel >= 65 &&
        newStressLevel <= 85;

      confessed = canConfess && parsed.confessed === true;

      if (confessed) {
        outcome = 'confessed';
      } else if (
        inputCategory !== 'ragebait' &&
        parsed.outcome === 'snitch' &&
        trust >= 70
      ) {
        outcome = 'snitch';
      } else if (parsed.outcome === 'attacked' && newStressLevel >= 95) {
        snapped = true;
        outcome = 'snapped';
      } else {
        outcome = 'ongoing';
      }
    }

    let turnRating: TurnRating =
      parsed.turnRating === 'BAD' ||
      parsed.turnRating === 'GOOD' ||
      parsed.turnRating === 'GREAT' ||
      parsed.turnRating === 'GOTTHEM'
        ? parsed.turnRating
        : 'GOOD';

    if (inputCategory === 'ragebait' || snapped) {
      turnRating = 'BAD';
    } else if (confessed || outcome === 'snitch') {
      turnRating = 'GOTTHEM';
    } else if (inputCategory === 'evidence' && turnRating === 'GOOD') {
      turnRating = 'GREAT';
    }

    let reply = sanitizeReplyStyle(
      typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply : '...'
    );

    if (snapped) {
      if (/i did it|i killed|i stole|i confess/i.test(reply) || !/lawyer|attorney/i.test(reply)) {
        reply = 'That is enough of this circus. I am done talking to you, get me my lawyer right now.';
      }
    } else if (!confessed && outcome !== 'snitch') {
      if (/\b(i did it|i confess|fine, you got me|i killed|i took the|i stole)\b/i.test(reply)) {
        reply =
          inputCategory === 'ragebait'
            ? 'Are you even a real detective? Stop wasting my time with nonsense.'
            : 'Nice try, detective, you still have not proven a single thing.';
      }
    }

    res.status(200).json({
      reply,
      inputCategory,
      stressDelta,
      newStressLevel,
      matchedClues,
      confessed,
      snapped,
      stress: newStressLevel,
      trust,
      outcome,
      turnRating,
    });
  } catch (err: unknown) {
    console.error('Interrogation API error:', err);
    res.status(500).json({
      error: 'Unable to reach the interrogation room right now. Please try again.',
    });
  }
}
