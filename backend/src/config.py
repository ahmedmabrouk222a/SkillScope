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
INDEX_DIR: Path = OUTPUTS_DIR / "index"

CBOW_MODEL_PATH: Path = MODELS_DIR / "cbow.model"
SKIPGRAM_MODEL_PATH: Path = MODELS_DIR / "skipgram.model"
CORPUS_STATS_PATH: Path = REPORTS_DIR / "corpus_stats.json"
COMPARISON_CSV_PATH: Path = REPORTS_DIR / "comparison_table.csv"
BENCHMARK_JSON_PATH: Path = REPORTS_DIR / "benchmark_data.json"
ANALYSIS_MD_PATH: Path = REPORTS_DIR / "analysis_summary.md"
JOBS_DB_PATH: Path = INDEX_DIR / "jobs.db"
JOB_VECTORS_PATH: Path = INDEX_DIR / "job_vectors.npy"
SKILL_STATS_PATH: Path = INDEX_DIR / "skill_stats.json"

for _directory in (MODELS_DIR, FIGURES_DIR, REPORTS_DIR, DATA_CACHE_DIR, INDEX_DIR):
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

# Additional high-signal tech tokens mapped to the 6 core domains for
# comprehensive 220+ skill extraction across CV, JD, and 20k-job analytics
EXTENDED_SKILL_DOMAIN_MAP: Dict[str, str] = {
    # Frontend & UI / Web Tooling
    "svelte": "Frontend", "nuxtjs": "Frontend", "gatsby": "Frontend", "ember": "Frontend",
    "backbone": "Frontend", "jquery": "Frontend", "bootstrap": "Frontend", "less": "Frontend",
    "stylus": "Frontend", "rxjs": "Frontend", "mobx": "Frontend", "ngrx": "Frontend",
    "babel": "Frontend", "eslint": "Frontend", "prettier": "Frontend", "storybook": "Frontend",
    "threejs": "Frontend", "d3": "Frontend", "webgl": "Frontend", "pwa": "Frontend",
    "figma": "Frontend", "sketch": "Frontend", "photoshop": "Frontend", "illustrator": "Frontend",
    "zeplin": "Frontend", "jest": "Frontend", "mocha": "Frontend", "karma": "Frontend",
    "enzyme": "Frontend", "blazor": "Frontend", "wpf": "Frontend",
    # Backend & APIs / Languages / Architecture
    "python": "Backend", "java": "Backend", "golang": "Backend", "rust": "Backend",
    "csharp": "Backend", "cplusplus": "Backend", "c": "Backend", "php": "Backend",
    "elixir": "Backend", "erlang": "Backend", "haskell": "Backend", "clojure": "Backend",
    "groovy": "Backend", "perl": "Backend", "lua": "Backend", "solidity": "Backend",
    "web3": "Backend", "ethereum": "Backend", "blockchain": "Backend", "microservices": "Backend",
    "springboot": "Backend", "hibernate": "Backend", "nestjs": "Backend", "koa": "Backend",
    "tornado": "Backend", "aiohttp": "Backend", "celery": "Backend", "rabbitmq": "Backend",
    "grpc": "Backend", "protobuf": "Backend", "soap": "Backend", "oauth": "Backend",
    "oauth2": "Backend", "jwt": "Backend", "openid": "Backend", "keycloak": "Backend",
    "symfony": "Backend", "codeigniter": "Backend", "yii": "Backend", "wordpress": "Backend",
    "drupal": "Backend", "magento": "Backend", "shopify": "Backend", "aspnet": "Backend",
    "entityframework": "Backend", "linq": "Backend", "wcf": "Backend", "maven": "Backend",
    "gradle": "Backend", "lombok": "Backend", "micronaut": "Backend", "netty": "Backend",
    "akka": "Backend", "swagger": "Backend", "openapi": "Backend", "postman": "Backend",
    "apollo": "Backend", "relay": "Backend",
    # AI / ML / Data Engineering & Analytics
    "scala": "AI / ML / Data", "pyspark": "AI / ML / Data", "xgboost": "AI / ML / Data",
    "catboost": "AI / ML / Data", "spacy": "AI / ML / Data", "nltk": "AI / ML / Data",
    "bert": "AI / ML / Data", "transformers": "AI / ML / Data", "opencv": "AI / ML / Data",
    "cuda": "AI / ML / Data", "mlflow": "AI / ML / Data", "kubeflow": "AI / ML / Data",
    "scikit": "AI / ML / Data", "scipy": "AI / ML / Data", "matplotlib": "AI / ML / Data",
    "seaborn": "AI / ML / Data", "plotly": "AI / ML / Data", "powerbi": "AI / ML / Data",
    "looker": "AI / ML / Data", "qlik": "AI / ML / Data", "superset": "AI / ML / Data",
    "dbt": "AI / ML / Data", "snowflake": "AI / ML / Data", "databricks": "AI / ML / Data",
    "hive": "AI / ML / Data", "presto": "AI / ML / Data", "trino": "AI / ML / Data",
    "flink": "AI / ML / Data", "storm": "AI / ML / Data", "nifi": "AI / ML / Data",
    "etl": "AI / ML / Data", "elt": "AI / ML / Data", "datawarehouse": "AI / ML / Data",
    "machinelearning": "AI / ML / Data", "deeplearning": "AI / ML / Data",
    "r": "AI / ML / Data", "julia": "AI / ML / Data", "matlab": "AI / ML / Data",
    "sas": "AI / ML / Data", "spss": "AI / ML / Data", "weka": "AI / ML / Data",
    "caffe": "AI / ML / Data", "mxnet": "AI / ML / Data",
    # DevOps / Cloud / QA / Security / Infrastructure
    "helm": "DevOps / Cloud", "istio": "DevOps / Cloud", "consul": "DevOps / Cloud",
    "vault": "DevOps / Cloud", "nomad": "DevOps / Cloud", "packer": "DevOps / Cloud",
    "vagrant": "DevOps / Cloud", "puppet": "DevOps / Cloud", "chef": "DevOps / Cloud",
    "saltstack": "DevOps / Cloud", "argocd": "DevOps / Cloud", "flux": "DevOps / Cloud",
    "openshift": "DevOps / Cloud", "prometheus": "DevOps / Cloud", "grafana": "DevOps / Cloud",
    "datadog": "DevOps / Cloud", "newrelic": "DevOps / Cloud", "splunk": "DevOps / Cloud",
    "kibana": "DevOps / Cloud", "logstash": "DevOps / Cloud", "beats": "DevOps / Cloud",
    "sentry": "DevOps / Cloud", "pagerduty": "DevOps / Cloud", "jaeger": "DevOps / Cloud",
    "github": "DevOps / Cloud", "gitlab": "DevOps / Cloud", "bitbucket": "DevOps / Cloud",
    "circleci": "DevOps / Cloud", "travisci": "DevOps / Cloud", "teamcity": "DevOps / Cloud",
    "bamboo": "DevOps / Cloud", "azuredevops": "DevOps / Cloud", "cloudformation": "DevOps / Cloud",
    "pulumi": "DevOps / Cloud", "serverless": "DevOps / Cloud", "lambda": "DevOps / Cloud",
    "ec2": "DevOps / Cloud", "s3": "DevOps / Cloud", "ecs": "DevOps / Cloud",
    "eks": "DevOps / Cloud", "rds": "DevOps / Cloud", "cloudfront": "DevOps / Cloud",
    "route53": "DevOps / Cloud", "iam": "DevOps / Cloud", "vpc": "DevOps / Cloud",
    "nginx": "DevOps / Cloud", "apache": "DevOps / Cloud", "haproxy": "DevOps / Cloud",
    "bash": "DevOps / Cloud", "shell": "DevOps / Cloud", "powershell": "DevOps / Cloud",
    "vmware": "DevOps / Cloud", "kvm": "DevOps / Cloud", "xen": "DevOps / Cloud",
    "proxmox": "DevOps / Cloud", "openstack": "DevOps / Cloud", "cloudflare": "DevOps / Cloud",
    "akamai": "DevOps / Cloud", "selenium": "DevOps / Cloud", "cypress": "DevOps / Cloud",
    "playwright": "DevOps / Cloud", "webdriver": "DevOps / Cloud", "jmeter": "DevOps / Cloud",
    "pytest": "DevOps / Cloud", "sonarqube": "DevOps / Cloud", "owasp": "DevOps / Cloud",
    "sso": "DevOps / Cloud", "saml": "DevOps / Cloud", "ldap": "DevOps / Cloud",
    "kerberos": "DevOps / Cloud", "ssl": "DevOps / Cloud", "tls": "DevOps / Cloud",
    # Databases & Persistence
    "mariadb": "Databases", "mssql": "Databases", "sqlserver": "Databases",
    "tsql": "Databases", "plsql": "Databases", "bigquery": "Databases",
    "redshift": "Databases", "clickhouse": "Databases", "neo4j": "Databases",
    "couchbase": "Databases", "couchdb": "Databases", "influxdb": "Databases",
    "timescaledb": "Databases", "memcached": "Databases", "hbase": "Databases",
    "firestore": "Databases", "firebase": "Databases", "prisma": "Databases",
    "typeorm": "Databases", "sequelize": "Databases", "sqlalchemy": "Databases",
    "liquibase": "Databases",
    # Mobile
    "ionic": "Mobile", "cordova": "Mobile", "capacitor": "Mobile", "xamarin": "Mobile",
    "dart": "Mobile", "jetpack": "Mobile", "compose": "Mobile", "uikit": "Mobile",
    "rxkotlin": "Mobile", "dagger": "Mobile", "hilt": "Mobile", "retrofit": "Mobile",
    "room": "Mobile", "realm": "Mobile", "alamofire": "Mobile", "xcode": "Mobile",
    "appium": "Mobile", "detox": "Mobile",
}

ALL_SKILL_TO_DOMAIN: Dict[str, str] = {
    **EXTENDED_SKILL_DOMAIN_MAP,
    **{
        skill: domain
        for domain, skills in TECH_SKILL_DOMAINS.items()
        for skill in skills
    },
}

SENIORITY_LEVELS: List[str] = [
    "Junior / Entry",
    "Mid-Level",
    "Senior",
    "Lead / Staff",
]

WORK_MODES: List[str] = [
    "Remote",
    "Hybrid",
    "On-site / Unspecified",
]

ROLE_ARCHETYPES: List[str] = [
    "Backend Engineer",
    "Frontend Engineer",
    "Full-Stack Engineer",
    "AI / ML Engineer",
    "Data Engineer & Analytics",
    "DevOps & Cloud",
    "Mobile Engineer",
    "QA & Security",
]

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
