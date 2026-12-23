# LexiScan

**Contracts, without the headache.** Upload a contract, see what is risky, agree on better words and never miss a date.
LexiScan reads English and French.

![The board: each contract is drawn with its risky clauses in colour](docs/board.png)
![The workspace: clauses on the left, the contract in the middle, a fairer version on the right](docs/review.png)

The home page runs a full review of a sample contract, or of text you paste, without an account.

## Features

| | Without AI | With AI |
|---|---|---|
| **Review** | 27 kinds of clause, 20 of them found by a trained reader, highlighted and sorted by how serious they are, with fairer wording ready to use | The wording is adapted to your contract, and can be made softer or stricter |
| **Duties** | Who has to do what, side by side, with the deadlines | |
| **Missing protections** | 6 checks, each with a clause to add | |
| **Word file with your changes** | Real tracked changes, so the other side sees each one in Word | |
| **Versions** | Upload what they sent back: every change is listed, and a new risk gets a flag | |
| **Dates** | Start, end, trial and the last day to stop a renewal, with a calendar file that has alarms | |
| **My rules** | 8 rules to switch on, checked in every contract | |
| **Follow-up board** | To check, negotiating, ready to sign, signed | |
| **Sharing** | A link to read and comment on one contract. It ends after 30 days, shows how often it was opened, and you can close it | |
| **Templates** | 4 short agreements to fill in, as Word or text | |
| **Questions** | The passages that match best, in one contract or in all of them (BM25) | A short answer with quotes |
| **E-mail to the other side** | Three tones, with the points and the wording you picked | The same points, in a natural voice |

It reads PDF, Word (.docx), scans and photos (OCR in English), and makes a PDF report.

## How good is it?

The reader is a small model (79 kB to download) that we trained on [CUAD](https://huggingface.co/datasets/theatticusproject/cuad), 510 contracts marked by lawyers. 150 of them were kept apart for this test:

| 18 kinds of clause, 150 unseen contracts | Keyword search (before) | Trained reader (now) |
| --- | --- | --- |
| Clauses found | 47% | 88% |
| Right when it says there is one | 55% | 80% |
| Points at the right sentence | 39% | 87% |

These are the kinds that the first model knew, so that the numbers stay comparable. The reader also learned three more: a change of owner, a right of first offer and the length of a warranty. The keyword search only knew 11 of the 18. Results per clause are on the "How it works" page. Repeat the test with `npm run evaluate -- CUAD_v1.json`, and the training with `scripts/train-clauses.py`.

## Security

- **Contracts are encrypted** in the database with AES-256-GCM (`ENCRYPTION_KEY`): the text, the file name, the other side, comments, new wording and sharing links. To change the key, put the old one in `ENCRYPTION_KEY_OLD`.
- **Two-step sign-in** with an authenticator app, and backup codes that are stored as fingerprints.
- **Sessions can be closed.** A new password signs out every other device, and the account page lists the last sign-ins.
- **Guessing is limited** per address and per account, and counted in the database. Common passwords are refused, and so are those published in data leaks (haveibeenpwned.com gets 5 characters of a fingerprint, never the password). A stranger who guesses cannot lock you out of a browser you have used before. The answer takes as long for an unknown e-mail as for a known one.
- **Scripts need a number that is new for every page** (Content Security Policy), and requests from other sites cannot change anything.
- **Files are checked by their content**, and a Word file that unpacks to a huge size is refused, also when it lies about its size.
- **No text can keep the server busy.** Every pattern was timed on hostile files of 200,000 characters, and tests keep it that way.

## How it keeps the AI honest

- **Quotes are checked.** A quote that is not in the contract is dropped. If no quote is left, you get the matching passages instead of the answer.
- **Answers have a fixed shape.** The model must fill in a JSON schema, and the reply is checked again with Zod.
- **The contract is data.** The model is told to ignore instructions written inside it.
- **It always works.** Without a key, or if the service is down, questions and e-mails fall back to the version without AI.

## Stack

Next.js 16, React 19, TypeScript, MongoDB, Zod, pdf-parse, mammoth, docx, Tesseract.js, jsPDF, Vitest. The AI goes through any
OpenAI-compatible API: Groq by default (free tier), or Ollama on your own computer.

## Run it

You need Node.js 22 and a MongoDB database (local or Atlas).

```bash
git clone https://github.com/MelekJemiii/LexiScan.git
cd LexiScan
npm install
cp .env.example .env.local   # then set MONGODB_URI, JWT_SECRET and ENCRYPTION_KEY
npm run dev                  # http://localhost:3000
```

`npm test` runs the tests, and `npm run build` makes a production build.

## Limits

- LexiScan helps you prepare. It is not legal advice, and the templates need a lawyer's eye before something important.
- There is no electronic signature: "signed" is a status that you set yourself.
- Dates are read from the text. Check them against the original.
- The trained reader only reads English business contracts. French is read by keywords.
- It misses about one clause in eight, and about one alarm in five is false.
- If you lose `ENCRYPTION_KEY`, the contracts cannot be read again.
- With AI on, the clauses or the text needed for an answer are sent to the AI provider.
