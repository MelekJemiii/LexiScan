# LexiScan — AI Contract Risk Analyzer

A production-ready MVP for AI-powered contract analysis. Upload a contract (PDF or image), extract text with OCR, detect risky clauses, and receive a structured risk report.

---

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router, TypeScript) |
| Styling | TailwindCSS + custom CSS design system |
| Database | MongoDB via Mongoose |
| Auth | JWT stored in httpOnly cookies |
| OCR | Tesseract.js (free, runs server-side) |
| PDF parsing | pdf-parse |
| AI/NLP | Hugging Face Inference API (facebook/bart-large-cnn) + rule-based fallback |
| PDF export | Raw PDF generation (no third-party PDF library) |

---

## Setup

### 1. Prerequisites

- Node.js 18+
- MongoDB (local or Atlas free tier)
- Hugging Face account (free)

### 2. Clone & install

```bash
git clone <repo>
cd lexiscan
npm install
```

### 3. Environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```
MONGODB_URI=mongodb://localhost:27017/lexiscan
JWT_SECRET=at-least-32-random-chars-here
HUGGINGFACE_API_KEY=hf_your_key_here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Getting a free Hugging Face API key:**
1. Go to https://huggingface.co → Sign up free
2. Settings → Access Tokens → New Token (read access)
3. Copy the key into `.env.local`

### 4. Run

```bash
npm run dev     # development
npm run build   # production build
npm start       # production server
```

---

## Features

### Authentication
- Register / Login with email + password
- JWT stored in httpOnly cookie (7-day expiry)
- Passwords hashed with bcrypt (12 rounds)

### Upload
- Accepts PDF and images (PNG, JPG, WebP)
- Max 10MB
- Drag-and-drop UI
- OCR via Tesseract.js for images
- Native PDF text extraction with pdf-parse fallback to OCR for scanned PDFs

### AI Analysis
- **Summarization**: Hugging Face `facebook/bart-large-cnn` model with rule-based fallback
- **Risk detection**: 18 risk patterns with severity weighting
- **Risk scoring**: Low / Medium / High based on weighted clause count
- **Suggestions**: Clause-specific negotiation recommendations
- Structured JSON response: `{ summary, risks, score, suggestions }`

### Dashboard
- List all contracts with status and score
- Real-time stats (total, analyzed, high risk, medium risk)
- Click to view full analysis
- Delete contracts
- Re-analyze any contract

### Export
- Generates a valid PDF report (no external library)
- Includes summary, risk score, all risks, and recommendations

---

## Project Structure

```
/app
  /api
    /auth           → register, login, logout, me
    /contracts      → list, get, delete
    /contracts/upload    → file upload + OCR
    /contracts/analyze   → AI analysis
    /contracts/[id]/export → PDF report
  /dashboard         → main dashboard
  /dashboard/upload  → upload page
  /dashboard/contracts/[id] → analysis view
  /login
  /register
  page.tsx           → landing page

/lib
  mongodb.ts         → DB connection with caching
  auth.ts            → JWT + bcrypt utilities
  analyzer.ts        → AI analysis logic
  ocr.ts             → Tesseract + pdf-parse
  AuthContext.tsx    → React auth context

/models
  User.ts            → { email, password, name }
  Contract.ts        → { userId, fileName, extractedText, analysisResult, status }
```

---

## Risk Detection Patterns

The analyzer detects 18 clause types:

| Clause | Risk Weight |
|---|---|
| Indemnification | High (3) |
| Penalty | High (3) |
| Liability | High (3) |
| Indefinite obligation | High (3) |
| Irrevocable terms | High (3) |
| Unilateral modification | High (3) |
| Liquidated damages | High (3) |
| Termination | Medium (2) |
| Auto-renewal | Medium (2) |
| Non-compete | High (3) |
| Exclusivity | Medium (2) |
| Arbitration | Medium (2) |
| Confidentiality | Medium (2) |
| Assignment | Medium (2) |
| IP ownership | Medium (2) |
| Waiver | Medium (2) |
| Force majeure | Low (1) |
| Governing law | Low (1) |

Score: **High** if weight ≥ 10 or 6+ risks · **Medium** if weight ≥ 5 or 3+ risks · **Low** otherwise

---

## Notes

- Analysis falls back to rule-based summarization if the Hugging Face API is unavailable or rate-limited
- The HF API free tier may have cold-start delays of 10–30 seconds on the first request
- This is not legal advice — always consult a qualified attorney for legal decisions
EOF