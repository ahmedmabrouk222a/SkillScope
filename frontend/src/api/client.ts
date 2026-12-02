const API_BASE = import.meta.env.VITE_API_BASE ?? '';

export interface HealthResponse {
  status: string;
  cbow_vocab_size: number;
  skipgram_vocab_size: number;
}

export interface VocabResponse {
  vocab_size: number;
  curated_skills: string[];
  categorized_skills: Record<string, string[]>;
  vocab: string[];
}

export interface NeighborItem {
  word: string;
  score: number;
  frequency?: number;
}

export interface SimilarModelBlock {
  vector_norm: number;
  vector_dim: number;
  vector?: number[];
  neighbors: NeighborItem[];
}

export interface SimilarResponse {
  query: string;
  normalized_word: string;
  domain?: string | null;
  frequency: number;
  topn: number;
  cbow: SimilarModelBlock;
  skipgram: SimilarModelBlock;
  notes: {
    architecture: string;
    orthogonality: string;
  };
}

export interface AnalogyPrediction {
  word: string;
  score: number;
}

export interface AnalogyResponse {
  positive: string[];
  negative: string[];
  expression: string;
  cbow: AnalogyPrediction[];
  skipgram: AnalogyPrediction[];
}

export interface TsnePoint {
  word: string;
  domain: string;
  color: string;
  x: number;
  y: number;
  frequency: number;
}

export interface TsneResponse {
  model: 'cbow' | 'skipgram';
  n_samples: number;
  requested_perplexity: number;
  perplexity_used: number;
  caveat: string;
  domains: string[];
  domain_colors: Record<string, string>;
  points: TsnePoint[];
}

export interface SkillComparisonRow {
  skill: string;
  category: string;
  frequency: number;
  cbow_top: NeighborItem[];
  skipgram_top: NeighborItem[];
  cbow_mean_top_sim: number;
  skipgram_mean_top_sim: number;
}

export interface CosineVerificationRow {
  word_a: string;
  word_b: string;
  cbow_manual: number;
  cbow_gensim: number;
  cbow_abs_diff: number;
  skipgram_manual: number;
  skipgram_gensim: number;
  skipgram_abs_diff: number;
  verified: boolean;
}

export interface PolysemyCheckRow {
  term: string;
  frequency: number;
  note: string;
  cbow_neighbors: NeighborItem[];
  skipgram_neighbors: NeighborItem[];
}

export interface HeatmapMatrix {
  skills: string[];
  matrix: number[][];
}

export interface BenchmarkResponse {
  scientific_principles: Record<string, string>;
  toy_verification: {
    corpus: string;
    vocab: Record<string, number>;
    hyperparameters: Record<string, number>;
    cbow: {
      architecture: string;
      context: string[];
      target: string;
      initial_loss: number;
      post_update_loss: number;
      loss_delta: number;
      expected_initial_approx: number;
      expected_post_approx: number;
      verified: boolean;
    };
    skipgram: {
      architecture: string;
      center: string;
      context_targets: string[];
      initial_loss: number;
      post_update_loss: number;
      loss_delta: number;
      expected_initial_approx: number;
      expected_post_approx: number;
      verified: boolean;
    };
  };
  corpus_stats: {
    dataset_name: string;
    total_documents: number;
    total_tokens: number;
    avg_tokens_per_doc: number;
    vocab_before_min_count: number;
    vocab_after_min_count: number;
    min_count_threshold: number;
    in_vocab_curated_skills_count: number;
    sample_normalized_tokens: Record<string, number>;
  };
  training_timing: {
    cbow_seconds: number;
    skipgram_seconds: number;
    skipgram_to_cbow_ratio: number | null;
    hyperparameters: Record<string, string | number>;
    cbow_vocab_size: number;
    skipgram_vocab_size: number;
  };
  embedding_verification: {
    matrix_note: string;
    orthogonality_note: string;
    sample_vectors: Record<
      string,
      {
        cbow_shape: number[];
        cbow_l2_norm: number;
        cbow_preview_first5: number[];
        skipgram_shape: number[];
        skipgram_l2_norm: number;
        skipgram_preview_first5: number[];
      }
    >;
    cosine_verification: CosineVerificationRow[];
  };
  frequent_skills_comparison: SkillComparisonRow[];
  rare_skills_comparison: SkillComparisonRow[];
  analogies: {
    label: string;
    positive: string[];
    negative: string[];
    cbow: AnalogyPrediction[];
    skipgram: AnalogyPrediction[];
  }[];
  polysemy_check: PolysemyCheckRow[];
  similarity_heatmap: {
    cbow: HeatmapMatrix;
    skipgram: HeatmapMatrix;
  };
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = String(errBody.detail);
      }
    } catch {
      // keep status fallback
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  getHealth: () => fetchJson<HealthResponse>('/api/health'),
  getVocab: () => fetchJson<VocabResponse>('/api/vocab'),
  getSimilar: (word: string, topn = 10) =>
    fetchJson<SimilarResponse>(
      `/api/similar?word=${encodeURIComponent(word)}&topn=${topn}`
    ),
  getAnalogy: (positive: string[], negative: string[], topn = 5) =>
    fetchJson<AnalogyResponse>(
      `/api/analogy?positive=${encodeURIComponent(positive.join(','))}&negative=${encodeURIComponent(negative.join(','))}&topn=${topn}`
    ),
  getTsne: (model: 'cbow' | 'skipgram', perplexity = 15) =>
    fetchJson<TsneResponse>(
      `/api/tsne?model=${model}&perplexity=${perplexity}`
    ),
  getBenchmarks: () => fetchJson<BenchmarkResponse>('/api/benchmarks'),
};
