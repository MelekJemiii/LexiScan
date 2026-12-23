# Trains lib/clause-model.json on CUAD (The Atticus Project, CC BY 4.0).
#   pip install scikit-learn numpy
#   python scripts/train-clauses.py path/to/CUAD_v1.json
# The 150 contracts in test-contracts.json are never used here. They are for evaluate-clauses.mjs.
# The limits were chosen on 70 other contracts.
import json, os, random, re, sys, warnings
from collections import defaultdict
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import normalize

warnings.filterwarnings('ignore')
here = os.path.dirname(__file__)
contracts = json.load(open(sys.argv[1], encoding='utf-8'))['data']
test = set(json.load(open(os.path.join(here, 'test-contracts.json'))))

# our name: (name in CUAD, C, limit)
CLAUSES = {
    'uncapped': ('Uncapped Liability', 3, 0.0),
    'cap': ('Cap On Liability', 20, 1.5),
    'noncompete': ('Non-Compete', 3, 0.0),
    'exclusive': ('Exclusivity', 3, 0.25),
    'renewal': ('Renewal Term', 10, 0.0),
    'ip': ('Ip Ownership Assignment', 3, 1.5),
    'assignment': ('Anti-Assignment', 3, -0.25),
    'convenience': ('Termination For Convenience', 3, 1.0),
    'law': ('Governing Law', 3, -1.0),
    'penalty': ('Liquidated Damages', 20, -1.25),
    'perpetual': ('Irrevocable Or Perpetual License', 3, 1.5),
    'audit': ('Audit Rights', 3, 0.75),
    'minimum': ('Minimum Commitment', 10, -0.5),
    'nosolicit': ('No-Solicit Of Employees', 10, 2.5),
    'nosue': ('Covenant Not To Sue', 10, 1.75),
    'insurance': ('Insurance', 3, 3.25),
    'after': ('Post-Termination Services', 3, 0.25),
    'share': ('Revenue/Profit Sharing', 3, 1.0),
}
CUT = re.compile(r'(?<=[.;])\s+(?=[A-Z("0-9])|\n\s*\n')


def sentences(text):
    """Must cut like sentences() in lib/clause-model.ts."""
    out, start = [], 0
    for m in [*CUT.finditer(text), None]:
        end = m.start() if m else len(text)
        a = start
        while end - a > 700:
            space = text.rfind(' ', a, a + 601)
            cut = space if space > a else a + 600
            out.append((a, cut))
            a = cut
        if end - a >= 25:
            out.append((a, end))
        elif out and out[-1][1] >= a - 3:
            out[-1] = (out[-1][0], end)
        start = m.end() if m else end
    return out


rows = []
random.seed(9)
for n, contract in enumerate(contracts):
    if n in test:
        continue
    p = contract['paragraphs'][0]
    marked = defaultdict(list)
    for q in p['qas']:
        for answer in q['answers']:
            marked[q['id'].split('__')[-1]].append((answer['answer_start'], answer['answer_start'] + len(answer['text'])))
    for a, b in sentences(p['context']):
        kinds = {k for k, (name, *_) in CLAUSES.items() if any(min(b, e) - max(a, s) >= min(40, 0.5 * (e - s)) for s, e in marked[name])}
        if kinds or random.random() < 0.45:  # most sentences are ordinary: fewer of them train faster and just as well
            rows.append((re.sub(r'\s+', ' ', p['context'][a:b]), kinds))
print(len(rows), 'sentences')

count = CountVectorizer(binary=True, ngram_range=(1, 3), token_pattern=r'[a-z]+|#', preprocessor=lambda s: re.sub(r'\d+', '#', s.lower()), min_df=6, max_features=60000)
X = count.fit_transform([text for text, _ in rows]).astype(float)


def fit(X, kind, C):
    model = LogisticRegression(penalty='l1', solver='liblinear', C=C, class_weight={0: 1, 1: 4})
    return model.fit(normalize(X), [kind in kinds for _, kinds in rows])


# First choose the words that matter, then train on those only, so that the app needs nothing else.
keep = set()
for kind, (_, C, _) in CLAUSES.items():
    w = fit(X, kind, min(C, 5)).coef_[0]
    keep |= {int(i) for i in abs(w).argsort()[::-1][:260] if abs(w[i]) > 0.3}
keep = sorted(keep)
X = X[:, keep]
out = {'terms': [str(t) for t in count.get_feature_names_out()[keep]], 'clauses': {}}
for kind, (_, C, limit) in CLAUSES.items():
    m = fit(X, kind, C)
    out['clauses'][kind] = {'limit': limit, 'bias': round(float(m.intercept_[0]), 2), 'w': {str(i): round(float(w), 1) for i, w in enumerate(m.coef_[0]) if abs(w) > 0.15}}
json.dump(out, open(os.path.join(here, '../lib/clause-model.json'), 'w'), separators=(',', ':'))
print(len(keep), 'terms')
