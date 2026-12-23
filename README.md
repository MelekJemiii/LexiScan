# LexiScan

**Upload a contract and see its risky clauses, with the exact sentence behind each one.**

![A contract analysis: risk level, summary, and each risk with its quote](docs/analysis.png)

LexiScan reads a PDF or a photo of a contract, looks for 18 kinds of risky clause (indemnity, auto-renewal,
non-compete, unilateral changes...), gives a Low / Medium / High score and suggests what to negotiate.
It is a reading aid, not legal advice. It reads contracts in English.

## How it works

1. **Text**: PDFs are read from their text layer. Scanned PDFs (first 10 pages) and images go through OCR with Tesseract.
2. **Risks**: 18 weighted patterns. Each hit keeps the sentence that triggered it, so you can check it.
3. **Score**: High from 10 points or 6 risks, Medium from 5 points or 3 risks.
4. **Summary**: `facebook/bart-large-cnn` on Hugging Face, or a rule-based summary without an API key.
5. **Report**: a PDF to download.

## Stack

Next.js 16, React 19, TypeScript, MongoDB (Mongoose), JWT in httpOnly cookies, bcrypt, Tesseract.js, pdf-parse, jsPDF, Vitest.

## Run it

You need Node.js 22 and a MongoDB database (local or Atlas).

```bash
git clone https://github.com/MelekJemiii/LexiScan.git
cd LexiScan
npm install
cp .env.example .env.local   # then set MONGODB_URI and JWT_SECRET
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests: risk detection, scoring, PDF reading, report |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build |

## Limits

- Patterns find words, not meaning: a clause that *limits* your liability is flagged like one that extends it.
- The rate limiter is in memory, so it counts per server instance.
