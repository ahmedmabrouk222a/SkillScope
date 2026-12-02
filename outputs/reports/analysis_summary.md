# Deliverable 2: Word2Vec (CBOW vs. Skip-Gram) & t-SNE Analysis Summary

## 1. Scientific Scope & Architectural Principles

- **CBOW vs. Skip-Gram:** CBOW predicts the center word from surrounding context words; Skip-Gram predicts surrounding context words from the center word.
- **Shallow Log-Linear Architecture:** Word2Vec is a shallow log-linear neural architecture (not a deep neural network) that learns an input embedding matrix W (V x N) and an output weight matrix W' (N x V). Post-training, W is typically used as the final word embeddings and W' is discarded.
- **Static Embeddings:** Word2Vec produces static embeddings: one fixed vector per word type regardless of sentence context, merging distinct senses (e.g., spark, spring, rust, java) into a single point.
- **Cosine Orthogonality:** cos(a, b) = 0 indicates geometric orthogonality in the learned embedding space, not necessarily the total absence of any semantic relationship.
- **t-SNE Caveats:** t-SNE preserves local neighborhoods, is sensitive to perplexity, and global inter-cluster distances as well as cluster sizes are not directly interpretable.

## 2. Part 1 — Pure NumPy Verification (`the cat sat on the mat`)

- **CBOW** (`context={cat, on} -> target=sat`, $\eta=0.5$): Initial Loss = `1.4302` -> Post-Update Loss = `1.2691` (Verified: `True`)
- **Skip-Gram** (`center=sat -> targets={cat, on}`, $\eta=0.5$): Initial Loss = `2.9768` -> Post-Update Loss = `2.6298` (Verified: `True`)

## 3. Part 2 — Corpus & Preprocessing Statistics

- **Dataset Source:** `lang-uk/recruitment-dataset-job-descriptions-english (sample=20,000)`
- **Total Job Descriptions:** `20,000`
- **Total Cleaned Tokens:** `5,137,497`
- **Vocabulary Size (before `min_count=5`):** `35,180`
- **Vocabulary Size (after `min_count=5`):** `14,378`

## 4. Part 3 — Controlled Training Speed Comparison

Identical hyperparameters: `vector_size=100`, `window=5`, `min_count=5`, `negative=5`, `sample=1e-4`, `epochs=15`, `seed=42`, `workers=4`.

| Model | Architecture (`sg`) | Wall-Clock Time (s) | Vocabulary Size |
|---|---|---:|---:|
| CBOW | `0` | 22.6276 | 14,378 |
| Skip-Gram | `1` | 68.8109 | 14,378 |

- **Speed Ratio (Skip-Gram / CBOW):** `3.041x` (CBOW updates once per context window average, whereas Skip-Gram performs $2 \times \text{window}$ target updates per center word).

## 5. Part 4 — Manual vs. Gensim Cosine Similarity Verification

| Word A | Word B | CBOW Manual | CBOW Gensim | Skip-Gram Manual | Skip-Gram Gensim |
|---|---|---:|---:|---:|---:|
| `python` | `sql` | 0.631611 | 0.631611 | 0.640548 | 0.640548 |
| `react` | `javascript` | 0.697495 | 0.697495 | 0.777172 | 0.777172 |
| `docker` | `kubernetes` | 0.811251 | 0.811251 | 0.909744 | 0.909744 |
| `pytorch` | `tensorflow` | 0.965693 | 0.965693 | 0.914567 | 0.914567 |
| `python` | `kubernetes` | 0.437835 | 0.437835 | 0.559600 | 0.559600 |

## 6. Frequent vs. Rare Tech Skills (Top-5 Neighbors)

### Frequent Tech Skills
| Skill | Frequency | CBOW Top-5 | Skip-Gram Top-5 |
|---|---:|---|---|
| `python` | 4,956 | scala (0.796), java (0.754), flask (0.750), matlab (0.738), golang (0.728) | scala (0.774), scipy (0.770), caffe (0.755), asyncio (0.747), java (0.746) |
| `sql` | 4,062 | querying (0.787), rdbms (0.758), relational (0.752), dbms (0.749), mssql (0.736) | plsql (0.820), postgre (0.812), dialect (0.812), sqlserver (0.809), databases (0.808) |
| `react` | 1,333 | vue (0.851), nextjs (0.782), reactnative (0.756), ionic (0.756), typescript (0.727) | vue (0.883), typescript (0.811), angular (0.792), nextjs (0.789), nuxtjs (0.789) |
| `aws` | 4,975 | gcp (0.855), cloud (0.761), serverless (0.757), kubernetes (0.729), ecs (0.724) | gcp (0.879), googlecloud (0.835), serverless (0.810), cloud (0.810), kubernetes (0.792) |
| `docker` | 2,232 | kubernetes (0.811), containers (0.773), openshift (0.749), containerization (0.737), swarm (0.724) | kubernetes (0.910), saltstack (0.833), mesos (0.822), containerisation (0.819), containerization (0.813) |

### Rare Tech Skills (Near `min_count=5`)
| Skill | Frequency | CBOW Top-5 | Skip-Gram Top-5 |
|---|---:|---|---|
| `catboost` | 5 | applerunniac (0.832), spacy (0.832), androidrunniac (0.828), word2vec (0.823), runiac (0.815) | xgboost (0.917), caffe (0.916), scikit (0.878), mxnet (0.858), idf (0.843) |
| `capacitor` | 6 | cordova (0.817), electron (0.738), vscode (0.717), alamofire (0.712), polymer (0.705) | cordova (0.836), polymer (0.813), alamofire (0.770), wdio (0.755), akita (0.751) |
| `codeigniter` | 6 | zend (0.753), scrapy (0.727), suitecrm (0.725), opencart (0.719), babel (0.713) | ember (0.882), extjs (0.881), pgsql (0.876), requirejs (0.875), php7 (0.871) |
| `fortran` | 6 | simulink (0.764), llvm (0.762), opencl (0.740), cocoa (0.730), gpgpu (0.726) | cocoa (0.775), stm32 (0.759), toolchains (0.754), webkit (0.753), arm64 (0.744) |
| `julia` | 6 | tu (0.738), greendao (0.723), scikit (0.721), poziom (0.717), sprz (0.714) | scikit (0.813), caffe (0.809), mxnet (0.799), catboost (0.799), scipy (0.788) |

## 7. Tech Skill Analogies (`3CosAdd`)

| Analogy Query | CBOW Top-3 | Skip-Gram Top-3 |
|---|---|---|
| `react - javascript + python` | fastapi (0.668), asyncio (0.666), flask (0.654) | asyncio (0.730), fastapi (0.725), django (0.714) |
| `pytorch - python + javascript` | preprocessors (0.635), es6 (0.633), ngrx (0.627) | es6 (0.697), angular (0.688), vue (0.671) |
| `aws - cloud + database` | postgresql (0.714), sql (0.702), db (0.694) | postgre (0.741), db (0.736), postgresql (0.735) |
| `django - python + javascript` | js (0.725), es5 (0.722), nestjs (0.710) | angular (0.765), typescript (0.749), react (0.738) |
| `kotlin - android + ios` | appium (0.619), flutter (0.617), swift (0.614) | swift (0.722), dart (0.697), objectivec (0.689) |

## 8. Static Embedding / Polysemy Limitation

- **`spark`** (freq=610): Conflates Apache Spark (data/Scala/Hadoop) with general verbs ('spark interest/innovation').
  - CBOW: hadoop (0.838), pyspark (0.837), hive (0.825), apache (0.807), hdfs (0.779)
  - Skip-Gram: hadoop (0.791), pyspark (0.790), scala (0.774), nifi (0.773), hive (0.768)
- **`spring`** (freq=658): Conflates Java Spring Boot framework with seasonal or mechanical senses of 'spring'.
  - CBOW: boot (0.886), hibernate (0.765), j2ee (0.758), ejb (0.740), springboot (0.716)
  - Skip-Gram: boot (0.901), hibernate (0.825), lombok (0.806), webflux (0.778), micronaut (0.777)
- **`rust`** (freq=236): Conflates Rust systems programming language with corrosion/material or general contexts.
  - CBOW: golang (0.766), solidity (0.762), erlang (0.757), substrate (0.733), llvm (0.690)
  - Skip-Gram: golang (0.721), solidity (0.720), provable (0.702), haskell (0.697), hyperledger (0.695)
- **`java`** (freq=5,083): Conflates Java programming ecosystem with geographic/coffee senses if present in text.
  - CBOW: kotlin (0.760), scala (0.759), python (0.754), csharp (0.744), j2ee (0.726)
  - Skip-Gram: kotlin (0.811), scala (0.770), golang (0.749), python (0.746), j2ee (0.746)
