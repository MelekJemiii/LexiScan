# Trains lib/clause-model.json on CUAD (The Atticus Project, CC BY 4.0).
#   pip install scikit-learn numpy
#   python scripts/train-clauses.py path/to/CUAD_v1.json
# The 150 contracts in test-contracts.json are never used here. They are for evaluate-clauses.mjs.
import json, os, random, re, sys, warnings
import numpy as np
import scipy.sparse as sp
from collections import defaultdict
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.preprocessing import normalize
from sklearn.svm import LinearSVC

warnings.filterwarnings('ignore')
here = os.path.dirname(__file__)
contracts = json.load(open(sys.argv[1], encoding='utf-8'))['data']
test = set(json.load(open(os.path.join(here, 'test-contracts.json'))))

# our name: name in CUAD
CLAUSES = {
    'uncapped': 'Uncapped Liability', 'cap': 'Cap On Liability', 'noncompete': 'Non-Compete', 'exclusive': 'Exclusivity', 'renewal': 'Renewal Term', 'ip': 'Ip Ownership Assignment',
    'assignment': 'Anti-Assignment', 'convenience': 'Termination For Convenience', 'law': 'Governing Law', 'penalty': 'Liquidated Damages', 'perpetual': 'Irrevocable Or Perpetual License',
    'audit': 'Audit Rights', 'minimum': 'Minimum Commitment', 'nosolicit': 'No-Solicit Of Employees', 'nosue': 'Covenant Not To Sue', 'insurance': 'Insurance', 'after': 'Post-Termination Services',
    'share': 'Revenue/Profit Sharing', 'control': 'Change Of Control', 'firstright': 'Rofr/Rofo/Rofn', 'warranty': 'Warranty Duration',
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
for n, contract in enumerate(contracts):
    if n in test:
        continue
    p = contract['paragraphs'][0]
    marked = defaultdict(list)
    for q in p['qas']:
        for answer in q['answers']:
            marked[q['id'].split('__')[-1]].append((answer['answer_start'], answer['answer_start'] + len(answer['text'])))
    for a, b in sentences(p['context']):
        kinds = {k for k, name in CLAUSES.items() if any(min(b, e) - max(a, s) >= min(40, 0.5 * (e - s)) for s, e in marked[name])}
        rows.append((n, re.sub(r'\s+', ' ', p['context'][a:b]), kinds))
docs = np.array([n for n, _, _ in rows])
print(len(rows), 'sentences in', len(set(docs)), 'contracts')

count = CountVectorizer(binary=True, ngram_range=(1, 3), token_pattern=r'[a-z]+|#', preprocessor=lambda s: re.sub(r'\d+', '#', s.lower()), min_df=6, max_features=60000)
X = count.fit_transform([text for _, text, _ in rows]).astype(float).tocsr()
Y = {k: np.array([k in kinds for _, _, kinds in rows]) for k in CLAUSES}


def learn(here):
    """Rare words count more. First choose the words that matter, then train on those only, so that the app needs nothing else."""
    fit = lambda X, y: LinearSVC(C=0.3, class_weight={0: 1, 1: 4}).fit(X, y)
    idf = np.log(len(here) / (1 + np.asarray(X[here].sum(0)).ravel()))
    all_words = normalize(X[here] @ sp.diags(idf))
    keep = sorted({int(i) for y in Y.values() for i in abs(fit(all_words, y[here]).coef_[0]).argsort()[::-1][:200]})
    small = normalize(X[here][:, keep] @ sp.diags(idf[keep]))
    return keep, idf[keep], {k: fit(small, y[here]) for k, y in Y.items()}


# The limit of each clause: train four times, each time without a quarter of the contracts, and look at those.
random.seed(5)
names = sorted(set(docs.tolist()))
random.shuffle(names)
quarter = np.array([names.index(n) % 4 for n in docs])
scores = {k: np.zeros(len(rows)) for k in CLAUSES}
for q in range(4):
    keep, idf, models = learn(np.where(quarter != q)[0])
    left = np.where(quarter == q)[0]
    seen = normalize(X[left][:, keep] @ sp.diags(idf))
    for k, m in models.items():
        scores[k][left] = m.decision_function(seen)


def limit_of(k):
    best = defaultdict(lambda: -99.0)
    for n, s in zip(docs, scores[k]):
        best[n] = max(best[n], s)
    having = set(docs[Y[k]])
    f1 = {}
    for t in np.arange(-1.2, 1.2, 0.02):
        found = {n for n, s in best.items() if s > t}
        f1[t] = 2 * len(found & having) / (len(found) + len(having))
    top = max(f1.values())
    return float(np.median([t for t, f in f1.items() if f > top - 0.005])), top


keep, idf, models = learn(np.arange(len(rows)))
out = {'terms': [str(t) for t in count.get_feature_names_out()[keep]], 'rare': [round(float(v), 1) for v in idf], 'clauses': {}}
for k, m in models.items():
    limit, f1 = limit_of(k)
    print(f'{k:11s} limit {limit:5.2f}  F1 on contracts left out {f1:.2f}')
    out['clauses'][k] = {'limit': round(limit, 2), 'bias': round(float(m.intercept_[0]), 2), 'w': {str(i): round(float(w), 1) for i, w in enumerate(m.coef_[0]) if abs(w) >= 0.15}}
path = os.path.join(here, '../lib/clause-model.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
print(len(keep), 'terms,', os.path.getsize(path) // 1024, 'KB')
