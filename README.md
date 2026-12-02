# Tech Skills Similarity & Clustering Explorer
**Deliverable 2: Word2Vec Implementation & t-SNE Visualization** *(Master's Preparatory Program — NLP Week 7)*

A full-stack NLP research and visualization application comparing **Word2Vec CBOW (`sg=0`)** and **Skip-Gram (`sg=1`)** on **20,000 real English Tech Job Descriptions** (`5,137,497` cleaned tokens), pairing a modular Python ML pipeline, FastAPI REST server, executed Jupyter Notebook, and a React + TypeScript + Tailwind dark-mode explorer.

---

## 1. Scientific Scope & Core Principles

This project focuses **exclusively** on Word2Vec (**CBOW** and **Skip-Gram**), embedding extraction, cosine similarity, linear vector analogies (`3CosAdd`), and **t-SNE visualization**:

1. **CBOW vs. Skip-Gram:** CBOW predicts the center word from surrounding context words; Skip-Gram predicts surrounding context words from the center word.
2. **Shallow Log-Linear Neural Architecture:** Word2Vec is **not** a deep neural network. It uses a single linear projection layer (no non-linear hidden activations) and learns two matrices: an input embedding matrix $W \in \mathbb{R}^{V \times N}$ and an output weight matrix $W' \in \mathbb{R}^{N \times V}$. Post-training, $W$ (`model.wv`) is retained as the final word embeddings and $W'$ is discarded.
3. **Static Embeddings:** Word2Vec assigns one fixed vector per word type regardless of sentence context, merging distinct senses of ambiguous terms (e.g., `spark`, `spring`, `rust`, `java`) into a single vector.
4. **Cosine Orthogonality:** $\cos(a, b) = 0$ indicates **geometric orthogonality** in the embedding space, not necessarily the total absence of any semantic relationship.
5. **t-SNE Caveats:** t-SNE preserves local neighborhoods, is sensitive to `perplexity`, and global inter-cluster distances as well as cluster sizes are **not** directly interpretable.

---

## 2. Project Structure

```text
tech_skills_word2vec/
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── main.py                      # End-to-end ML pipeline (Parts 1–5)
│   ├── api.py                       # FastAPI REST server (Part 6)
│   └── src/
│       ├── __init__.py
│       ├── config.py                # Seed=42, shared Word2Vec params, 6-domain skill taxonomy
│       ├── toy_from_scratch.py      # Part 1: Pure NumPy CBOW & Skip-Gram verification
│       ├── data_loader.py           # Part 2: HF dataset loader + tech token normalization
│       ├── trainer.py               # Part 3: Controlled CBOW & Skip-Gram training + timing
│       ├── evaluator.py             # Part 4: Vector extraction, cosine check, rare skills, analogies, polysemy
│       └── visualizer.py            # Part 5: 300 DPI static PNGs + t-SNE JSON generator
├── frontend/                        # React + Vite + TypeScript + Tailwind CSS UI
│   ├── package.json
│   ├── index.html
│   └── src/
│       ├── App.tsx
│       ├── api/client.ts
│       └── components/
│           ├── SimilarityExplorer.tsx
│           ├── TsneMap.tsx
│           ├── AnalogyLab.tsx
│           └── BenchmarkPanel.tsx
├── notebooks/
│   └── Tech_Skills_Word2Vec.ipynb   # Executed Jupyter Notebook importing backend/src/
└── outputs/
    ├── models/                      # cbow.model, skipgram.model
    ├── figures/                     # tsne_cbow.png, tsne_skipgram.png, tsne_side_by_side.png, similarity_heatmap.png
    └── reports/                     # comparison_table.csv, benchmark_data.json, analysis_summary.md
```

---

## 3. Dataset & Preprocessing

- **Primary Corpus:** [`lang-uk/recruitment-dataset-job-descriptions-english`](https://huggingface.co/datasets/lang-uk/recruitment-dataset-job-descriptions-english) (public Hugging Face dataset, no API key required; first `20,000` English tech job descriptions).
- **Automatic Fallback:** [`jacob-hugging-face/job-descriptions`](https://huggingface.co/datasets/jacob-hugging-face/job-descriptions).
- **Tech Token Normalization:** Multi-character tech identifiers are normalized prior to punctuation stripping (`c++` → `cplusplus`, `c#` → `csharp`, `node.js` → `nodejs`, `next.js` → `nextjs`, `scikit-learn` → `scikitlearn`, `ci/cd` → `cicd`, `objective-c` → `objectivec`, `.net` → `dotnet`).
- **Observed Corpus Statistics:**
  - Total Job Descriptions: **20,000**
  - Total Cleaned Tokens: **5,137,497**
  - Vocabulary Size (before `min_count=5`): **35,180**
  - Vocabulary Size (after `min_count=5`): **14,378**
  - Curated In-Vocab Tech Skills Projected in t-SNE: **60** across 6 domains (*Frontend, Backend, AI / ML / Data, DevOps / Cloud, Databases, Mobile*)

---

## 4. Setup & Run Commands

### 4.1 Backend Python Environment & ML Pipeline
```bash
cd tech_skills_word2vec
python -m venv --system-site-packages .venv
.\.venv\Scripts\activate
pip install -r backend/requirements.txt

# Run full Parts 1–5 pipeline (generates models, reports, & 300 DPI PNGs)
python backend/main.py
```

### 4.2 Execute Jupyter Notebook
```bash
python -m nbconvert --to notebook --execute --inplace notebooks/Tech_Skills_Word2Vec.ipynb
```

### 4.3 Start FastAPI Backend
```bash
cd backend
uvicorn api:app --host 127.0.0.1 --port 8000 --reload
```

### 4.4 Start React + Vite Frontend
```bash
cd frontend
npm install
npm run dev      # Development server at http://localhost:5173 (proxied to :8000)
npm run build    # Production TypeScript + Vite build check
```

---

## 5. FastAPI REST Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service readiness & loaded CBOW/Skip-Gram vocabulary counts |
| `GET` | `/api/vocab` | Shared vocabulary list & 6-domain categorized skills for autocomplete |
| `GET` | `/api/similar?word=python&topn=10` | Side-by-side Top-N similar skills, cosine scores, & L2 norms from $W$ |
| `GET` | `/api/analogy?positive=react,python&negative=javascript&topn=5` | `3CosAdd` analogy predictions across CBOW and Skip-Gram |
| `GET` | `/api/tsne?model=cbow&perplexity=15` | 2D t-SNE coordinates (`perplexity` clamped `< n_samples`), domains, & caveats |
| `GET` | `/api/benchmarks` | Training times, corpus stats, rare-skill comparison, polysemy, heatmap matrix, & Part 1 NumPy results |

---

## 6. Key Findings (Verified Execution Results)

### 6.1 Part 1 — Pure NumPy Verification (`"the cat sat on the mat"`, $V=5, N=3, C=2, \eta=0.5$)
- **CBOW** (`context={cat, on} → target=sat`): Initial Loss $E = \mathbf{1.4302} \to$ Post-Update Loss $E = \mathbf{1.2691}$
- **Skip-Gram** (`center=sat → targets={cat, on}`): Initial Loss $E = \mathbf{2.9768} \to$ Post-Update Loss $E = \mathbf{2.6298}$

### 6.2 Part 3 — Controlled Training Speed (`vector_size=100, window=5, min_count=5, negative=5, sample=1e-4, epochs=15, seed=42, workers=4`)
- **CBOW (`sg=0`):** **22.6276 s** (`14,378` vocab)
- **Skip-Gram (`sg=1`):** **68.8109 s** (`14,378` vocab) — **3.041× slower** than CBOW, as Skip-Gram performs individual target predictions across each context position while CBOW averages the context window once.

### 6.3 Part 4 — Manual NumPy vs. Gensim Cosine Similarity & Frequent vs. Rare Skills
- Manual NumPy cosine similarity matched `model.wv.similarity()` to `0.000000` difference across all 5 probe pairs (`docker ↔ kubernetes`: `0.811251` CBOW / `0.909744` Skip-Gram; `pytorch ↔ tensorflow`: `0.965693` CBOW / `0.914567` Skip-Gram).
- **Frequent Skills (`python`, `sql`, `react`, `aws`, `docker`):** Both models recover coherent domain clusters (`aws ↔ gcp`: `0.855` CBOW / `0.879` Skip-Gram; `react ↔ vue`: `0.851` CBOW / `0.883` Skip-Gram).
- **Rare Skills near `min_count=5`:** Skip-Gram substantially outperforms CBOW on low-frequency terms:
  - `catboost` (freq = `5`): Skip-Gram retrieves `xgboost (0.917)`, `caffe (0.916)`, `scikit (0.878)`, `mxnet (0.858)`, whereas CBOW mixes in noisy document artifacts (`applerunniac (0.832)`).
  - `julia` (freq = `6`): Skip-Gram retrieves `scikit (0.813)`, `caffe (0.809)`, `mxnet (0.799)`, `catboost (0.799)`, `scipy (0.788)`, whereas CBOW mixes non-ML noise tokens (`tu (0.738)`, `poziom (0.717)`).
- **Analogies (`3CosAdd`):**
  - `react - javascript + python` → CBOW: `fastapi (0.668)`, `asyncio (0.666)`, `flask (0.654)` | Skip-Gram: `asyncio (0.730)`, `fastapi (0.725)`, `django (0.714)`
  - `kotlin - android + ios` → Skip-Gram ranks `swift (0.722)` #1 (followed by `dart`, `objectivec`), whereas CBOW ranks `swift (0.614)` #3 behind `appium` and `flutter`.
- **Static Embedding / Polysemy:** Ambiguous tokens remain bound to one fixed vector in $W$ (e.g., `rust` merges systems programming (`golang`, `llvm`) with Web3 smart-contract usage (`solidity`, `substrate`, `hyperledger`)).
