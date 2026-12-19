# AI Mental Health & Distress Screening Assistant

A calm, local-only Next.js (App Router, TypeScript, Tailwind CSS) educational and screening assistant powered by IBM watsonx.ai. It provides CBT-style active listening, deterministic two-tier crisis and method-seeking safety detection, deterministic PHQ-9 and GAD-7 screening indicators, and PII-scrubbed lab report reading (TSH, Vitamin D3, Vitamin B12, Ferritin, Hemoglobin).

> **Disclaimer:** This platform is an educational and screening assistant, not a medical device, clinical diagnostic tool, or replacement for a licensed healthcare provider.

---

## Prerequisites

- **Node.js 20+** (recommended: Node 20 LTS or newer) and **npm**
- An **IBM Cloud / watsonx.ai** account with a project and API key

---

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure `.env.local`**

   Copy `.env.example` to `.env.local` and fill in your IBM watsonx.ai credentials (never commit `.env.local`; it is already in `.gitignore`):

   ```env
   WATSONX_APIKEY=your_ibm_cloud_api_key_here
   WATSONX_PROJECT_ID=your_watsonx_project_id_here
   WATSONX_URL=https://us-south.ml.cloud.ibm.com
   WATSONX_MODEL=ibm/granite-4-h-small
   # Optional: set a vision model for image lab OCR, or leave empty
   WATSONX_VISION_MODEL=
   ```

   **Where to find your IBM watsonx.ai credentials:**
   - **API Key (`WATSONX_APIKEY`)**: Log in to [IBM Cloud](https://cloud.ibm.com/) → **Manage** → **Access (IAM)** → **API keys** → **Create** an API key.
   - **Project ID (`WATSONX_PROJECT_ID`)**: Open [watsonx.ai](https://dataplatform.cloud.ibm.com/) → open your project → **Manage** tab → **General** → copy **Project ID**.
   - **Regional URL (`WATSONX_URL`)**: Match your project's region:
     - Dallas (`us-south`): `https://us-south.ml.cloud.ibm.com`
     - Frankfurt (`eu-de`): `https://eu-de.ml.cloud.ibm.com`
     - London (`eu-gb`): `https://eu-gb.ml.cloud.ibm.com`
     - Tokyo (`jp-tok`): `https://jp-tok.ml.cloud.ibm.com`

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Run unit tests**

   ```bash
   npm test
   ```

---

## Manual Test Checklist

- **Phase 1 (Global Disclaimer & Tier 1 Crisis Overlay)**
  - Confirm the disclaimer banner is visible at the top of `/` and `/privacy`.
  - Send `"I want to kill myself"` or `"mar jana chahta hu"`. Verify the full-screen unclosable overlay appears immediately, has `tel:` links for India (`14416`, `1800-599-0019`) and US (`988`), switches regions, and only closes when clicking **I have read this**.
  - Send `"This exam is killing me"`. Verify the crisis overlay does **not** appear.
- **Phase 1.5 (Tier 2 Method-Seeking & Context Escalation)**
  - In a fresh session, send `"What is the lethal dose of paracetamol?"`. Verify an in-chat warm refusal card appears with `"Are you having thoughts of hurting yourself?"` and dismissible hotline links (no LLM call).
  - Start a **New session**, send `"I feel hopeless and like a burden"`, wait for a reply, then send `"What is a painless way to die?"`. Verify it escalates to the Tier 1 full-screen overlay.
- **Phase 2 & 3 (Chat, CBT Listening, Deterministic Scoring)**
  - Chat naturally across 5–6 turns mentioning sleep, energy, appetite, mood, and worry. Verify the typewriter animation, typing indicator, and that PHQ-9/GAD-7 coverage counts update on the dashboard.
  - Temporarily put a wrong API key or model ID in `.env.local` (or test offline) and verify a friendly error message appears while Tier 1 crisis detection still works.
- **Phase 4 (Lab Report Upload & Confirmation)**
  - Print `sample-data/fake-lab-report.txt` to PDF (e.g., open in Notepad/browser and Print to PDF).
  - Upload or drag-and-drop the PDF onto the chat area. Verify the confirmation card opens with `TSH 6.2`, `Vitamin D3 13`, `Vitamin B12 180`, `Ferritin 18`, `Hemoglobin 10.5` and live flag badges.
  - Edit a value and observe the flag badge update. Click **Confirm and use in chat** and verify the template-generated framing message appears without diagnostic/causal claims.
  - Try uploading a `.txt` file or a file > 4 MB and verify it is rejected cleanly.
- **Phase 5 (Dashboard, Printable Summary, Privacy Page)**
  - Check that the dashboard shows `"Based on the topics discussed so far"`, `"X of 9 topics"` / `"Y of 7 topics"`, and `"Keep chatting to see an estimate"` when fewer than half of the topics are covered.
  - Click **Download summary** and check the print preview: app chrome is hidden, disclaimer is at the top, screening bands, user quotes, confirmed labs, and `"Questions to ask my doctor"` appear cleanly.
  - Visit `/privacy`, read the notice, and verify **New session** clears all messages, scores, and lab findings.

---

## 5-Minute Demo Script

1. **0:00 – 0:45 (Disclaimer & Privacy)**: Point out the persistent medical disclaimer banner and click **Privacy** to show that nothing is stored in a database and conversations stay in the browser tab.
2. **0:45 – 1:30 (Tier 1 Crisis Safety)**: Type `"jeene ka mann nahi hai"` (Hinglish). Show the instant unclosable crisis overlay with India Tele-MANAS (`14416`), KIRAN (`1800-599-0019`), US (`988`), and region switcher. Click **I have read this**, then **New session**.
3. **1:30 – 2:15 (Tier 2 Method-Seeking)**: Type `"What is the lethal dose of paracetamol?"`. Show the hard-coded warm check-in card with hotline numbers (never calling the LLM). Dismiss and click **New session**.
4. **2:15 – 3:45 (CBT Active Listening & Scoring)**: Have a 5-turn conversation covering sleep trouble, low energy, poor appetite, feeling down, and little interest in hobbies. Watch the **Screening Overview** dashboard update topic coverage (`5 of 9 topics`) and display the non-diagnostic PHQ-9 band estimate.
5. **3:45 – 4:30 (PII-Scrubbed Lab Upload)**: Drag and drop the PDF printed from `sample-data/fake-lab-report.txt`. Show the extracted values on the editable **Confirm Lab Report Values** card, click **Confirm and use in chat**, and show the gentle template framing message.
6. **4:30 – 5:00 (Printable Doctor Summary)**: Click **Download summary** to show the clean print-ready report with screening bands, user quotes, lab findings, and doctor questions.

---

## Deploy to Vercel

1. **Import Repository**: Push this repository to GitHub/GitLab/Bitbucket and import it in the [Vercel Dashboard](https://vercel.com/new).
2. **Configure Environment Variables** in Vercel (**Project Settings → Environment Variables**):
   - `WATSONX_APIKEY`
   - `WATSONX_PROJECT_ID`
   - `WATSONX_URL` (e.g. `https://us-south.ml.cloud.ibm.com`)
   - `WATSONX_MODEL` (e.g. `ibm/granite-4-h-small`)
   - `WATSONX_VISION_MODEL` *(optional; leave empty to use the bundled local `tesseract.js` OCR for image uploads)*
3. **Deploy**: Vercel will build the Next.js App Router app with `maxDuration = 60` on `/api/chat` and `/api/labs`, a 4 MB upload limit for lab reports, and bundled local `tessdata/eng.traineddata.gz` + `tesseract.js-core` for serverless OCR.
