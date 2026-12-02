"""
Centralized configuration for the Tech Skills Word2Vec pipeline and API.

Enforces deterministic seeding (seed=42), controlled Word2Vec hyperparameters
shared identically between CBOW (sg=0) and Skip-Gram (sg=1), directory paths,
and the 6-domain tech skill taxonomy.
"""

from pathlib import Path
from typing import Dict, List

# ---------------------------------------------------------------------------
# Filesystem Paths
# ---------------------------------------------------------------------------
SRC_DIR: Path = Path(__file__).resolve().parent
BACKEND_DIR: Path = SRC_DIR.parent
PROJECT_ROOT: Path = BACKEND_DIR.parent

OUTPUTS_DIR: Path = PROJECT_ROOT / "outputs"
MODELS_DIR: Path = OUTPUTS_DIR / "models"
FIGURES_DIR: Path = OUTPUTS_DIR / "figures"
REPORTS_DIR: Path = OUTPUTS_DIR / "reports"
DATA_CACHE_DIR: Path = OUTPUTS_DIR / "data_cache"

CBOW_MODEL_PATH: Path = MODELS_DIR / "cbow.model"
SKIPGRAM_MODEL_PATH: Path = MODELS_DIR / "skipgram.model"
CORPUS_STATS_PATH: Path = REPORTS_DIR / "corpus_stats.json"
COMPARISON_CSV_PATH: Path = REPORTS_DIR / "comparison_table.csv"
BENCHMARK_JSON_PATH: Path = REPORTS_DIR / "benchmark_data.json"
ANALYSIS_MD_PATH: Path = REPORTS_DIR / "analysis_summary.md"

for _directory in (MODELS_DIR, FIGURES_DIR, REPORTS_DIR, DATA_CACHE_DIR):
    _directory.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Controlled Word2Vec Hyperparameters (identical for CBOW & Skip-Gram)
# ---------------------------------------------------------------------------
# Word2Vec is a shallow log-linear neural architecture (1 projection layer,
# no non-linear hidden activations) learning W (V x N) and W' (N x V).
RANDOM_SEED: int = 42

WORD2VEC_PARAMS: Dict[str, object] = {
    "vector_size": 100,
    "window": 5,
    "min_count": 5,
    "negative": 5,      # Negative Sampling
    "sample": 1e-4,     # Subsampling of frequent words
    "epochs": 15,
    "seed": RANDOM_SEED,
    "workers": 4,
}

# ---------------------------------------------------------------------------
# Dataset Sources (public Hugging Face datasets, no API key required)
# ---------------------------------------------------------------------------
PRIMARY_HF_DATASET: str = "lang-uk/recruitment-dataset-job-descriptions-english"
FALLBACK_HF_DATASET: str = "jacob-hugging-face/job-descriptions"

# Token normalization rules preserving multi-character tech terms
TECH_NORMALIZATION_MAP: Dict[str, str] = {
    "c++": "cplusplus",
    "c#": "csharp",
    "f#": "fsharp",
    "node.js": "nodejs",
    "nodejs": "nodejs",
    "next.js": "nextjs",
    "nextjs": "nextjs",
    "react.js": "react",
    "reactjs": "react",
    "vue.js": "vue",
    "vuejs": "vue",
    "angular.js": "angular",
    "angularjs": "angular",
    "express.js": "express",
    "expressjs": "express",
    "scikit-learn": "scikitlearn",
    "scikit learn": "scikitlearn",
    "sklearn": "scikitlearn",
    "react native": "reactnative",
    "react-native": "reactnative",
    "objective-c": "objectivec",
    "objective c": "objectivec",
    ".net": "dotnet",
    "asp.net": "aspnet",
    "ci/cd": "cicd",
    "ci-cd": "cicd",
    "tf": "tensorflow",
    "k8s": "kubernetes",
    "postgres": "postgresql",
    "mongo": "mongodb",
    "elastic search": "elasticsearch",
    "ms sql": "sqlserver",
    "sql server": "sqlserver",
    "power bi": "powerbi",
    "power-bi": "powerbi",
    "google cloud": "gcp",
    "amazon web services": "aws",
    "machine learning": "machinelearning",
    "deep learning": "deeplearning",
    "natural language processing": "nlp",
    "rest api": "restapi",
    "restful": "restapi",
    "tailwind css": "tailwindcss",
    "tailwindcss": "tailwindcss",
}

# ---------------------------------------------------------------------------
# Curated 6-Domain Tech Skills Taxonomy (40-60 in-vocabulary candidates)
# ---------------------------------------------------------------------------
TECH_SKILL_DOMAINS: Dict[str, List[str]] = {
    "Frontend": [
        "react", "angular", "vue", "html", "css", "typescript", "javascript",
        "nextjs", "webpack", "sass", "redux", "tailwindcss",
    ],
    "Backend": [
        "django", "flask", "fastapi", "nodejs", "express", "spring", "laravel",
        "ruby", "rails", "dotnet", "graphql", "restapi",
    ],
    "AI / ML / Data": [
        "pytorch", "tensorflow", "keras", "pandas", "numpy", "nlp", "spark",
        "scikitlearn", "hadoop", "airflow", "kafka", "tableau",
    ],
    "DevOps / Cloud": [
        "docker", "kubernetes", "aws", "azure", "gcp", "terraform", "jenkins",
        "linux", "ansible", "git", "cicd",
    ],
    "Databases": [
        "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "sql",
        "oracle", "dynamodb", "cassandra", "sqlite",
    ],
    "Mobile": [
        "android", "ios", "swift", "kotlin", "flutter", "reactnative",
        "objectivec",
    ],
}

# Evaluation sets
FREQUENT_EVAL_SKILLS: List[str] = ["python", "sql", "react", "aws", "docker"]

POLYSEMY_CANDIDATE_TERMS: List[str] = ["spark", "spring", "rust", "java"]

ANALOGY_QUERIES: List[Dict[str, object]] = [
    {"positive": ["react", "python"], "negative": ["javascript"], "label": "react - javascript + python"},
    {"positive": ["pytorch", "javascript"], "negative": ["python"], "label": "pytorch - python + javascript"},
    {"positive": ["aws", "database"], "negative": ["cloud"], "label": "aws - cloud + database"},
    {"positive": ["django", "javascript"], "negative": ["python"], "label": "django - python + javascript"},
    {"positive": ["kotlin", "ios"], "negative": ["android"], "label": "kotlin - android + ios"},
]

# Heatmap subset (cross-domain representative skills)
HEATMAP_SKILLS: List[str] = [
    "python", "pandas", "pytorch", "tensorflow", "sql", "postgresql", "mongodb",
    "react", "javascript", "typescript", "nodejs", "django", "docker", "kubernetes",
    "aws", "azure", "android", "ios",
]

# Scientific principles metadata shared with reports and frontend tooltips
SCIENTIFIC_PRINCIPLES: Dict[str, str] = {
    "cbow_vs_skipgram": (
        "CBOW predicts the center word from surrounding context words; "
        "Skip-Gram predicts surrounding context words from the center word."
    ),
    "shallow_architecture": (
        "Word2Vec is a shallow log-linear neural architecture (not a deep neural network) "
        "that learns an input embedding matrix W (V x N) and an output weight matrix W' (N x V). "
        "Post-training, W is typically used as the final word embeddings and W' is discarded."
    ),
    "static_embeddings": (
        "Word2Vec produces static embeddings: one fixed vector per word type regardless of "
        "sentence context, merging distinct senses (e.g., spark, spring, rust, java) into a single point."
    ),
    "cosine_orthogonality": (
        "cos(a, b) = 0 indicates geometric orthogonality in the learned embedding space, "
        "not necessarily the total absence of any semantic relationship."
    ),
    "tsne_caveats": (
        "t-SNE preserves local neighborhoods, is sensitive to perplexity, and global "
        "inter-cluster distances as well as cluster sizes are not directly interpretable."
    ),
}
