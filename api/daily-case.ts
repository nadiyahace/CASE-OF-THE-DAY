import {
  getColdCasesArchive,
  getDailyCaseFromStoreOrGenerate,
  toPublicCase,
} from './_caseStore.js';
import type { ApiRequest, ApiResponse } from './interrogate.js';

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
