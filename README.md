# Agile Assessment AI
Next.js 15, MongoDB Atlas, optional Groq AI, jsPDF, camera capture, and QR certificate verification for HKBK College of Engineering (BCS501 · Software Engineering and Project Management).

## Run & Deploy to Vercel
Node 22 recommended (`engines.node` is set to `22.x`). `npm install`, copy `.env.example` to `.env.local`, set `MONGODB_URI`, `MONGODB_DB`, a strong `ADMIN_PASSWORD`, and optionally `GROQ_API_KEY` / `GROQ_MODEL`. In MongoDB Atlas, add a least-privilege database user and allow Vercel serverless connections in Network Access (`0.0.0.0/0`). Run `npm run seed` to verify indexes (or `npm run seed -- path/to/questions.json` to import a question bank into Atlas), then `npm run dev` locally.

To deploy on Vercel, import the repository, configure the same environment variables in Vercel Project Settings (`MONGODB_URI`, `MONGODB_DB`, `ADMIN_PASSWORD`, and optionally `GROQ_API_KEY`, `GROQ_MODEL`), deploy, and verify `GET /api/health` returns `{"ok":true,"db":"connected","seeded":true}`. Never expose secrets using `NEXT_PUBLIC_`.

## Data & Verification
All questions, options, answer keys, stored explanations, candidate verification photos, and QR codes live in MongoDB Atlas (`questions` and `attempts` collections). Diagram paths refer to bundled public images in `public/diagrams/`. Completed certificates include the candidate's captured photo, digital verification badge, and a database-stored QR code pointing to `/verify?id=<verifyId>` (`GET /api/verify?id=<verifyId>`).

## Rules and limitations
Administrators must schedule a start date and time in the Admin dashboard before students can begin; the assessment runs for a 50-minute window and results/certificates unlock only after the 50-minute window ends to prevent answer sharing. One attempt per USN/email; camera access and photo capture are required at registration before starting, and a live circular camera preview remains visible during the exam without recording video. Student session uses an opaque HttpOnly cookie. Admin-only data/leaderboard and CSV; no public student data beyond certificate verification (`/verify`). Exact-set scoring; each question must be answered or skipped, and manual submission is enabled once all questions are reached. Browser monitoring is best effort; offline/closed sessions are reconciled on next request.
