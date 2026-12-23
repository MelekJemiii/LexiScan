export interface AnalysisResult {
  summary: string;
  risks: string[];
  score: 'Low' | 'Medium' | 'High';
  suggestions: string[];
  /** The sentence that triggered each risk, so a reader can check it in the contract. */
  evidence: { risk: string; excerpt: string }[];
}

const HF_BASE = 'https://router.huggingface.co/hf-inference/models';
const HF_TIMEOUT_MS = 20_000;

// Risk keyword patterns with severity weights.
// Do not add the `g` flag: RegExp.test() then keeps `lastIndex` between calls, and every
// second analysis on the same server misses clauses.
const RISK_PATTERNS: { pattern: RegExp; label: string; weight: number }[] = [
  { pattern: /\bindemnif(y|ication|ies)\b/i, label: 'Indemnification clause detected — you may be liable for third-party losses', weight: 3 },
  { pattern: /\bpenalt(y|ies)\b/i, label: 'Penalty clause present — financial penalties may apply for breach', weight: 3 },
  { pattern: /\bterminat(e|ion|ing)\b/i, label: 'Termination clause — contract can be ended under specific conditions', weight: 2 },
  { pattern: /\bliabilit(y|ies)\b/i, label: 'Liability clause — defines your financial responsibility in disputes', weight: 3 },
  { pattern: /\b(automatic(ally)?.{0,3}renew(al|s|ed)?|auto.?renew(al|s)?)\b/i, label: 'Auto-renewal clause — contract renews automatically unless cancelled', weight: 2 },
  { pattern: /\bnon.?compet(e|ition|ing)\b/i, label: 'Non-compete clause — restricts your ability to work with competitors', weight: 3 },
  { pattern: /\bexclusive\b/i, label: 'Exclusivity clause — may prevent you from working with other parties', weight: 2 },
  { pattern: /\bgoverning law\b/i, label: 'Governing law clause — disputes will be resolved under a specific jurisdiction', weight: 1 },
  { pattern: /\barbitrat(e|ion)\b/i, label: 'Arbitration clause — waives your right to a jury trial', weight: 2 },
  { pattern: /\bforce majeure\b/i, label: 'Force majeure clause — parties may be excused from obligations in extreme events', weight: 1 },
  { pattern: /\bconfidentialit(y|ies)\b/i, label: 'Confidentiality clause — strict information disclosure restrictions', weight: 2 },
  { pattern: /\bindefinitely\b/i, label: 'Indefinite obligation — no clear end date on a commitment', weight: 3 },
  { pattern: /\birrevocabl(e|y)\b/i, label: 'Irrevocable terms — cannot be undone once agreed', weight: 3 },
  { pattern: /\bunilateral(ly)?\b/i, label: 'Unilateral modification rights — other party can change terms without consent', weight: 3 },
  { pattern: /\bwaive(r|s)?\b/i, label: 'Waiver clause — you may be giving up certain legal rights', weight: 2 },
  { pattern: /\bliquidated damages\b/i, label: 'Liquidated damages — pre-agreed financial penalties specified', weight: 3 },
  { pattern: /\bintellectual property\b/i, label: 'IP ownership clause — clarify who owns created work product', weight: 2 },
  { pattern: /\bassign(ment|able)\b/i, label: 'Assignment clause — contract obligations may be transferred to a third party', weight: 2 },
];

async function hfSummarize(text: string): Promise<string> {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) return generateRuleBasedSummary(text);

  const truncated = text.slice(0, 1800);
  try {
    const res = await fetch(`${HF_BASE}/facebook/bart-large-cnn`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: truncated,
        parameters: { max_length: 200, min_length: 60, do_sample: false },
      }),
      signal: AbortSignal.timeout(HF_TIMEOUT_MS),
    });

    if (!res.ok) throw new Error(`HF API error: ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data) && data[0]?.summary_text) {
      return data[0].summary_text;
    }
    throw new Error('Unexpected response format');
  } catch {
    return generateRuleBasedSummary(text);
  }
}

function generateRuleBasedSummary(text: string): string {
  const wordCount = text.split(/\s+/).length;
  const hasPayment = /payment|fee|compensation|salary|wage/i.test(text);
  const hasDuration = /month|year|week|day|term|period/i.test(text);
  const hasParties = /party|parties|client|contractor|employer|employee|vendor/i.test(text);
  const hasServices = /service|deliverable|work|project|task/i.test(text);

  let summary = `This contract (approximately ${wordCount} words) is a legal agreement`;
  if (hasParties) summary += ' between multiple parties';
  if (hasServices) summary += ' covering services or deliverables';
  if (hasPayment) summary += ', including payment or compensation terms';
  if (hasDuration) summary += ', with defined time periods or duration';
  summary +=
    '. Review all clauses carefully, especially those related to obligations, termination conditions, and financial responsibilities before signing.';

  return summary;
}

const MAX_EXCERPT = 220;

/** The sentence around a match. A bare clause title ("Termination.") also takes the next sentence. */
function excerptAt(text: string, index: number, length: number): string {
  const breaks = [...text.slice(0, index).matchAll(/\.\s|\n\n/g)];
  const last = breaks.at(-1);
  const start = Math.max(last ? last.index + last[0].length : 0, index - 120);
  let end = index + length;
  do {
    const stop = text.slice(end + 1).search(/\.(\s|$)|\n\n/);
    end = stop === -1 ? text.length : end + stop + 2;
  } while (end < text.length && end - start < 40);
  const excerpt = text.slice(start, end).replace(/\s+/g, ' ').trim();
  return excerpt.length > MAX_EXCERPT ? `${excerpt.slice(0, MAX_EXCERPT).trimEnd()}...` : excerpt;
}

export function detectRisks(text: string) {
  const risks: string[] = [];
  const evidence: { risk: string; excerpt: string }[] = [];
  let totalWeight = 0;

  for (const { pattern, label, weight } of RISK_PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    risks.push(label);
    evidence.push({ risk: label, excerpt: excerptAt(text, match.index, match[0].length) });
    totalWeight += weight;
  }

  return { risks, evidence, totalWeight };
}

export function calculateScore(totalWeight: number, riskCount: number): 'Low' | 'Medium' | 'High' {
  if (totalWeight >= 10 || riskCount >= 6) return 'High';
  if (totalWeight >= 5 || riskCount >= 3) return 'Medium';
  return 'Low';
}

function generateSuggestions(risks: string[], score: 'Low' | 'Medium' | 'High'): string[] {
  const suggestions: string[] = [];

  if (score === 'High') {
    suggestions.push('High risk: strongly recommend legal counsel before signing this contract.');
  }
  if (score === 'Medium') {
    suggestions.push('Consult a lawyer to review the flagged clauses before proceeding.');
  }

  if (risks.some((r) => r.includes('Indemnification'))) {
    suggestions.push('Negotiate to cap indemnification liability to a fixed dollar amount.');
  }
  if (risks.some((r) => r.includes('Penalty'))) {
    suggestions.push('Request a grace period before penalties apply and negotiate maximum caps.');
  }
  if (risks.some((r) => r.includes('Auto-renewal'))) {
    suggestions.push('Set a calendar reminder 60 days before renewal to decide whether to continue.');
  }
  if (risks.some((r) => r.includes('Non-compete'))) {
    suggestions.push('Negotiate the geographic scope and duration of the non-compete restriction.');
  }
  if (risks.some((r) => r.includes('Arbitration'))) {
    suggestions.push('Clarify the arbitration venue, costs, and whether class actions are waived.');
  }
  if (risks.some((r) => r.includes('Unilateral'))) {
    suggestions.push('Require mutual written consent for any changes to contract terms.');
  }
  if (risks.some((r) => r.includes('IP ownership'))) {
    suggestions.push('Clearly define what IP is covered and negotiate retention of pre-existing work.');
  }
  if (risks.some((r) => r.includes('Indefinite'))) {
    suggestions.push('Add an explicit end date or termination condition to open-ended obligations.');
  }

  if (suggestions.length === 0) {
    suggestions.push('Review all clauses with your team before signing.');
    suggestions.push('Ensure all parties have signed and dated copies of the final agreement.');
  }

  suggestions.push('Keep a signed copy of this contract in a secure, accessible location.');
  return suggestions;
}

export async function analyzeContract(text: string): Promise<AnalysisResult> {
  if (!text || text.trim().length < 50) {
    return {
      summary: 'The extracted text is too short or unclear to analyze. Please upload a clearer document.',
      risks: [],
      evidence: [],
      score: 'Low',
      suggestions: ['Ensure the document is readable and contains sufficient contract text.'],
    };
  }

  const { risks, evidence, totalWeight } = detectRisks(text);
  const summary = await hfSummarize(text);

  const score = calculateScore(totalWeight, risks.length);
  const suggestions = generateSuggestions(risks, score);

  return { summary, risks, score, suggestions, evidence };
}
