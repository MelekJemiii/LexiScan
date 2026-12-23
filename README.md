# LexiScan

**See what you are about to sign.** LexiScan marks the clauses to push back on in your own contract, lists the
protections that are missing, and helps you ask for better terms. It reads English and French.

![A contract with highlighted clauses, and a fairer version with the changes marked](docs/review.png)

The home page runs a full review of a sample contract, or of text you paste, without an account.

## Features

| | Without AI | With AI |
|---|---|---|
| **Clauses** | 17 kinds of clause, highlighted in the text and sorted by how serious they are | Each clause explained, with a fairer version and the changes marked |
| **Missing protections** | 6 checks, each with a clause to add | |
| **Key facts** | Parties, amounts, dates and periods | |
| **Ask the contract** | The passages that match your question best (BM25 search) | A short answer with quotes |
| **E-mail to the other side** | A template with the points you picked | The same points, in a natural tone |

There is also a PDF report, and OCR for scans and photos (English).

## How it keeps the AI honest

- **Quotes are checked.** A quote that is not in the contract is dropped. If no quote is left, you get the matching passages instead of the answer.
- **Answers have a fixed shape.** The model must fill in a JSON schema, and the reply is checked again with Zod.
- **The contract is data.** The model is told to ignore instructions written inside it.
- **It always works.** Without a key, or if the service is down, questions and e-mails fall back to the version without AI.

## Stack

Next.js 16, React 19, TypeScript, MongoDB, Zod, pdf-parse, Tesseract.js, jsPDF, Vitest. The AI goes through any
OpenAI-compatible API: Groq by default (free tier), or Ollama on your own computer.

## Run it

You need Node.js 22 and a MongoDB database (local or Atlas).

```bash
git clone https://github.com/MelekJemiii/LexiScan.git
cd LexiScan
npm install
cp .env.example .env.local   # then set MONGODB_URI and JWT_SECRET
npm run dev                  # http://localhost:3000
```

`npm test` runs the tests, and `npm run build` makes a production build.

## Limits

- LexiScan helps you prepare. It is not legal advice.
- Without AI it recognises words, not meaning, so an unusual wording can slip through.
- With AI on, the clauses or the text needed for an answer are sent to the AI provider.
- The rate limiter is in memory, so it counts per server instance.
