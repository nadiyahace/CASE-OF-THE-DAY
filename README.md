# CASE OF THE DAY

CASE OF THE DAY is a daily Wordle-style criminal interrogation mini-game. Inspect the case dossier, confront contradictions and crack the suspect within 10 turns without pushing their stress past the breaking point.

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file from the example template:

   ```bash
   cp .env.example .env
   ```

3. Fill in `.env` with your keys:
   - `GEMINI_API_KEY` for suspect interrogation responses
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` and `VITE_FIREBASE_APP_ID` from your Firebase Web App config
   - `FIREBASE_SERVICE_ACCOUNT_KEY` as a single-line JSON string (or base64-encoded JSON) from Firebase Project Settings > Service Accounts
   - `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID` and `POLAR_WEBHOOK_SECRET` from your Polar.sh dashboard

4. Deploy the included `firestore.rules` file to your Firebase project so players can read only their own `users/{uid}` unlock record and public `daily_cases/{dateKey}` dossiers while blocking all client writes:

   ```bash
   firebase deploy --only firestore:rules
   ```

5. Enable Google Sign-In under Firebase Authentication > Sign-in method and add your local/Vercel domains under Authorized domains.

6. Start the local server on port 3000:

   ```bash
   npm run dev
   ```

7. Build the production bundle:

   ```bash
   npm run build
   ```

## Deploying to Vercel

1. Push this repository to GitHub and import it in Vercel (Vite serves `dist/`, `vercel.json` handles SPA rewrites and `/api/*` routes map to `api/daily-case.ts`, `api/interrogate.ts`, `api/checkout.ts` and `api/webhook.ts`).
2. Open **Project Settings > Environment Variables** in Vercel and configure:
   - `GEMINI_API_KEY`
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `FIREBASE_SERVICE_ACCOUNT_KEY`
   - `POLAR_ACCESS_TOKEN`
   - `POLAR_PRODUCT_ID`
   - `POLAR_WEBHOOK_SECRET`
3. In your Polar.sh dashboard, add a webhook pointing to `https://YOUR_VERCEL_DOMAIN/api/webhook` subscribed to `order.paid` and `checkout.updated`, using the same secret set in `POLAR_WEBHOOK_SECRET`.
4. Deploy the project and add your Vercel production domain to Firebase Authentication > Settings > Authorized domains.
