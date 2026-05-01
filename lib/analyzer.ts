export interface AnalysisResult {
  summary: string;
  risks: string[];
  score: 'Low' | 'Medium' | 'High';
  suggestions: string[];
}

const HF_API_KEY = process.env.HUGGINGFACE_API_KEY;
const HF_BASE = 'https://api-inference.huggingface.co/models';

// Risk keyword patterns with severity weights
const RISK_PATTERNS: { pattern: RegExp; label: string; weight: number }[] = [
  { pattern: /\bindemnif(y|ication|ies)\b/gi, label: 'Indemnification clause detected — you may be liable for third-party losses', weight: 3 },
  { pattern: /\bpenalt(y|ies)\b/gi, label: 'Penalty clause present — financial penalties may apply for breach', weight: 3 },
  { pattern: /\bterminat(e|ion|ing)\b/gi, label: 'Termination clause — contract can be ended under specific conditions', weight: 2 },
  { pattern: /\bliabilit(y|ies)\b/gi, label: 'Liability clause — defines your financial responsibility in disputes', weight: 3 },
  { pattern: /\bautomatic.?renewal\b/gi, label: 'Auto-renewal clause — contract renews automatically unless cancelled', weight: 2 },
  { pattern: /\bnon.?compet(e|ition)\b/gi, label: 'Non-compete clause — restricts your ability to work with competitors', weight: 3 },
  { pattern: /\bexclusive\b/gi, label: 'Exclusivity clause — may prevent you from working with other parties', weight: 2 },
  { pattern: /\bgoverning law\b/gi, label: 'Governing law clause — disputes will be resolved under a specific jurisdiction', weight: 1 },
  { pattern: /\barbitrat(e|ion)\b/gi, label: 'Arbitration clause — waives your right to a jury trial', weight: 2 },
  { pattern: /\bforce majeure\b/gi, label: 'Force majeure clause — parties may be excused from obligations in extreme events', weight: 1 },
  { pattern: /\bconfidentialit(y|ies)\b/gi, label: 'Confidentiality clause — strict information disclosure restrictions', weight: 2 },
  { pattern: /\bindefinitely\b/gi, label: 'Indefinite obligation — no clear end date on a commitment', weight: 3 },
  { pattern: /\birrevocabl(e|y)\b/gi, label: 'Irrevocable terms — cannot be undone once agreed', weight: 3 },
  { pattern: /\bunilateral(ly)?\b/gi, label: 'Unilateral modification rights — other party can change terms without consent', weight: 3 },
  { pattern: /\bwaive(r|s)?\b/gi, label: 'Waiver clause — you may be giving up certain legal rights', weight: 2 },
  { pattern: /\bliquidated damages\b/gi, label: 'Liquidated damages — pre-agreed financial penalties specified', weight: 3 },
  { pattern: /\bintellectual property\b/gi, label: 'IP ownership clause — clarify who owns created work product', weight: 2 },
  { pattern: /\bassign(ment|able)\b/gi, label: 'Assignment clause — contract obligations may be transferred to a third party', weight: 2 },
];

async function hfSummarize(text: string): Promise<string> {
  const truncated = text.slice(0, 1800);
  try {
    const res = await fetch(`${HF_BASE}/facebook/bart-large-cnn`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${HF_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: truncated,
        parameters: { max_length: 200, min_length: 60, do_sample: false },
      }),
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

function detectRisks(text: string): { risks: string[]; totalWeight: number } {
  const detectedRisks: string[] = [];
  let totalWeight = 0;
  const seen = new Set<string>();

  for (const { pattern, label, weight } of RISK_PATTERNS) {
    if (pattern.test(text) && !seen.has(label)) {
      detectedRisks.push(label);
      totalWeight += weight;
      seen.add(label);
    }
  }

  return { risks: detectedRisks, totalWeight };
}

function calculateScore(totalWeight: number, riskCount: number): 'Low' | 'Medium' | 'High' {
  if (totalWeight >= 10 || riskCount >= 6) return 'High';
  if (totalWeight >= 5 || riskCount >= 3) return 'Medium';
  return 'Low';
}

function generateSuggestions(risks: string[], score: 'Low' | 'Medium' | 'High'): string[] {
  const suggestions: string[] = [];

  if (score === 'High') {
    suggestions.push('⚠️ HIGH RISK: Strongly recommend legal counsel before signing this contract.');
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
      score: 'Low',
      suggestions: ['Ensure the document is readable and contains sufficient contract text.'],
    };
  }

  const [summary, { risks, totalWeight }] = await Promise.all([
    hfSummarize(text),
    Promise.resolve(detectRisks(text)),
  ]);

  const score = calculateScore(totalWeight, risks.length);
  const suggestions = generateSuggestions(risks, score);

  return { summary, risks, score, suggestions };
}