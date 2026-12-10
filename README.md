# VoiceQualify AI — Automated Lead Management & AI Voice Qualification

Full-stack Next.js (App Router) + PostgreSQL (Prisma) application that captures high-intent ad leads, immediately triggers an outbound AI qualification phone call (Retell AI or Vapi.ai with Indian `+91` Plivo/Exotel SIP trunk support), evaluates call transcripts via OpenAI `gpt-4o-mini`, routes qualified buyers via an atomic Round-Robin engine, and alerts the assigned sales rep on WhatsApp/Slack.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS, Lucide Icons
- **Backend:** Next.js Route Handlers (TypeScript, Zod validation)
- **Database:** PostgreSQL + Prisma ORM (`Leads`, `CallLogs`, `SalesReps`, `QualificationSettings`)
- **AI Voice & Telephony:** Retell AI / Vapi.ai API with `+91` E.164 normalization & Plivo/Exotel SIP trunking
- **LLM Evaluation:** OpenAI `gpt-4o-mini` structured JSON scoring + 2-sentence AI summary
- **Notifications:** WhatsApp & Slack outgoing webhooks

---

## Core Workflow

1. **Public Lead Capture (`/`):**
   - Captures Full Name, Phone (`+91` default), Email, Service Interest, mandatory consent checkbox, and hidden attribution fields (`gclid`, `utm_source`, `utm_medium`, `utm_campaign`).
2. **Instant Outbound AI Call (`POST /api/leads/capture`):**
   - Persists the lead as `NEW`, triggers the Retell/Vapi outbound API call passing `name` and `lead_id` in dynamic variables/metadata, and transitions the lead to `CALLING`.
3. **Post-Call Webhook & Scoring (`POST /api/webhooks/call-ended`):**
   - Verifies webhook signatures (`x-retell-signature`, `x-vapi-secret`, or HMAC-SHA256).
   - Evaluates the transcript against rules in `QualificationSettings` using OpenAI `gpt-4o-mini` (or native platform analysis).
   - Stores transcript, recording URL, duration, and 2-sentence AI summary in `CallLogs`.
   - Marks non-qualifying leads `DISQUALIFIED`; marks qualifying leads `QUALIFIED` and triggers Round-Robin assignment.
4. **Atomic Round-Robin Auto-Allocation (`src/lib/allocation.ts`):**
   - Selects the active rep (`is_active = true`) with the oldest `last_assigned_at` timestamp (nulls first) inside a Prisma transaction, updates `Lead.assigned_rep_id` and `SalesRep.last_assigned_at`, and fires WhatsApp/Slack alerts.
5. **Admin & Sales Dashboard (`/dashboard`):**
   - **Overview & Pipeline (`/dashboard`):** Live metrics, status filters, search, and side drawer with UTM/GCLID attribution, audio recording player, AI summary, transcript, and QA webhook simulator.
   - **Sales Team Manager (`/dashboard/team`):** Full CRUD for sales reps and round-robin availability toggle.
   - **Qualification Rules (`/dashboard/settings`):** Live editor for AI system prompt, qualifying questions, scoring criteria, telephony config, and webhook URLs.

---

## Setup Instructions

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure Supabase PostgreSQL in `.env`**
   ```bash
   cp .env.example .env
   ```
   In your **Supabase Dashboard** → **Connect** → **Session Pooler (port 5432)**, copy the PostgreSQL URI and set `DATABASE_URL` in `.env` (with `?sslmode=require`). Also fill in `VOICE_AI_API_KEY`, `VOICE_AGENT_ID`, `VOICE_FROM_NUMBER`, `VOICE_WEBHOOK_SECRET`, `OPENAI_API_KEY`, `WHATSAPP_WEBHOOK_URL` / `SLACK_WEBHOOK_URL`, and `SESSION_SECRET`.

3. **Initialize Supabase schema & seed demo data**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```
   - Public Lead Form: `http://localhost:3000`
   - Admin Dashboard: `http://localhost:3000/dashboard`
   - Sales Team Manager: `http://localhost:3000/dashboard/team`
   - Qualification Rules: `http://localhost:3000/dashboard/settings`

---

## Indian `+91` Telephony (Plivo / Exotel SIP Trunking)

- **Retell AI:** Import your Plivo or Exotel Elastic SIP trunk in the Retell dashboard, bind your `+91` DID as `VOICE_FROM_NUMBER`, and set your Retell Agent Webhook URL to `https://<your-domain>/api/webhooks/call-ended`.
- **Vapi.ai:** Import your Plivo/Exotel SIP trunk phone number in Vapi, set `VOICE_AI_PROVIDER="vapi"` and `VAPI_PHONE_NUMBER_ID` in `.env`, and configure your Assistant Server URL to `https://<your-domain>/api/webhooks/call-ended` with `x-vapi-secret`.
