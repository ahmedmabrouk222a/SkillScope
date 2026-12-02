"""
Part 1: From-Scratch NumPy Verification of Word2Vec (CBOW & Skip-Gram).

Word2Vec is a shallow log-linear neural architecture (not a deep neural network)
consisting of:
  - An input embedding matrix W in R^{V x N} (used as final embeddings post-training)
  - An output weight matrix W' in R^{N x V} (discarded post-training)
  - Linear projection h (no non-linear hidden activation) + Softmax output layer.

CBOW predicts the center word ('sat') from surrounding context words ({'cat', 'on'}).
Skip-Gram predicts surrounding context words ({'cat', 'on'}) from the center word ('sat').
"""

from typing import Any, Dict, List
import numpy as np


VOCAB: Dict[str, int] = {"the": 0, "cat": 1, "sat": 2, "on": 3, "mat": 4}
ID_TO_WORD: Dict[int, str] = {idx: word for word, idx in VOCAB.items()}

INITIAL_W: np.ndarray = np.array(
    [
        [0.2, -0.1, 0.4],
        [0.5, 0.3, -0.2],
        [-0.3, 0.4, 0.1],
        [0.1, -0.4, 0.6],
        [0.4, 0.2, 0.3],
    ],
    dtype=np.float64,
)

INITIAL_W_PRIME: np.ndarray = np.array(
    [
        [0.3, -0.2, 0.5, 0.1, -0.4],
        [0.2, 0.4, -0.3, 0.6, 0.1],
        [-0.1, 0.3, 0.2, -0.5, 0.4],
    ],
    dtype=np.float64,
)


def _softmax(logits: np.ndarray) -> np.ndarray:
    """Compute numerically stable softmax probabilities over vocabulary V."""
    shifted = logits - np.max(logits)
    exp_vals = np.exp(shifted)
    return exp_vals / np.sum(exp_vals)


def _one_hot(index: int, vocab_size: int) -> np.ndarray:
    """Return a 1D one-hot vector of length vocab_size."""
    vec = np.zeros(vocab_size, dtype=np.float64)
    vec[index] = 1.0
    return vec


def run_cbow_step(
    context_words: List[str] | None = None,
    target_word: str = "sat",
    learning_rate: float = 0.5,
) -> Dict[str, Any]:
    """
    Execute one complete CBOW forward pass, cross-entropy loss, backprop, and SGD update.

    Hidden projection h = (1 / C) * sum_{c in context} W[c].
    """
    if context_words is None:
        context_words = ["cat", "on"]

    W = INITIAL_W.copy()
    W_prime = INITIAL_W_PRIME.copy()
    vocab_size = W.shape[0]
    context_ids = [VOCAB[w] for w in context_words]
    target_id = VOCAB[target_word]
    c_count = len(context_ids)

    # 1. Forward pass
    h = np.mean(W[context_ids], axis=0)  # shape (N,)
    u = h @ W_prime  # shape (V,)
    y_pred = _softmax(u)  # shape (V,)
    initial_loss = float(-np.log(y_pred[target_id]))

    # 2. Backpropagation
    t_vec = _one_hot(target_id, vocab_size)
    error = y_pred - t_vec  # dE / du, shape (V,)

    grad_W_prime = np.outer(h, error)  # dE / dW', shape (N, V)
    grad_h = W_prime @ error  # dE / dh, shape (N,)
    grad_W_context = grad_h / c_count  # distributed equally across C context vectors

    # 3. SGD parameter update
    W_prime_updated = W_prime - learning_rate * grad_W_prime
    W_updated = W.copy()
    for cid in context_ids:
        W_updated[cid] = W_updated[cid] - learning_rate * grad_W_context

    # 4. Post-update forward pass to verify loss reduction
    h_post = np.mean(W_updated[context_ids], axis=0)
    u_post = h_post @ W_prime_updated
    y_post = _softmax(u_post)
    post_loss = float(-np.log(y_post[target_id]))

    return {
        "architecture": "CBOW",
        "corpus": "the cat sat on the mat",
        "context": context_words,
        "target": target_word,
        "vocab_size": vocab_size,
        "embedding_dim": int(W.shape[1]),
        "context_count_C": c_count,
        "learning_rate": learning_rate,
        "hidden_h": np.round(h, 6).tolist(),
        "logits_u": np.round(u, 6).tolist(),
        "probs_y": np.round(y_pred, 6).tolist(),
        "initial_loss": round(initial_loss, 6),
        "post_update_loss": round(post_loss, 6),
        "loss_delta": round(post_loss - initial_loss, 6),
        "expected_initial_approx": 1.4302,
        "expected_post_approx": 1.2691,
        "verified": bool(abs(initial_loss - 1.4302) < 1e-3 and abs(post_loss - 1.2691) < 1e-3),
        "updated_W_context": {
            ID_TO_WORD[cid]: np.round(W_updated[cid], 6).tolist() for cid in context_ids
        },
    }


def run_skipgram_step(
    center_word: str = "sat",
    context_words: List[str] | None = None,
    learning_rate: float = 0.5,
) -> Dict[str, Any]:
    """
    Execute one complete Skip-Gram forward pass, summed cross-entropy loss,
    backpropagation, and SGD update across all C context target words.
    """
    if context_words is None:
        context_words = ["cat", "on"]

    W = INITIAL_W.copy()
    W_prime = INITIAL_W_PRIME.copy()
    vocab_size = W.shape[0]
    center_id = VOCAB[center_word]
    context_ids = [VOCAB[w] for w in context_words]
    c_count = len(context_ids)

    # 1. Forward pass (shared softmax across C context positions)
    h = W[center_id].copy()  # shape (N,)
    u = h @ W_prime  # shape (V,)
    y_pred = _softmax(u)  # shape (V,)
    initial_loss = float(-sum(np.log(y_pred[cid]) for cid in context_ids))

    # 2. Backpropagation (sum of prediction errors across C targets)
    summed_error = np.zeros(vocab_size, dtype=np.float64)
    for cid in context_ids:
        summed_error += y_pred - _one_hot(cid, vocab_size)

    grad_W_prime = np.outer(h, summed_error)  # shape (N, V)
    grad_h = W_prime @ summed_error  # shape (N,)

    # 3. SGD parameter update
    W_prime_updated = W_prime - learning_rate * grad_W_prime
    W_updated = W.copy()
    W_updated[center_id] = W_updated[center_id] - learning_rate * grad_h

    # 4. Post-update forward pass to verify loss reduction
    h_post = W_updated[center_id]
    u_post = h_post @ W_prime_updated
    y_post = _softmax(u_post)
    post_loss = float(-sum(np.log(y_post[cid]) for cid in context_ids))

    return {
        "architecture": "Skip-Gram",
        "corpus": "the cat sat on the mat",
        "center": center_word,
        "context_targets": context_words,
        "vocab_size": vocab_size,
        "embedding_dim": int(W.shape[1]),
        "context_count_C": c_count,
        "learning_rate": learning_rate,
        "hidden_h": np.round(h, 6).tolist(),
        "logits_u": np.round(u, 6).tolist(),
        "probs_y": np.round(y_pred, 6).tolist(),
        "initial_loss": round(initial_loss, 6),
        "post_update_loss": round(post_loss, 6),
        "loss_delta": round(post_loss - initial_loss, 6),
        "expected_initial_approx": 2.9768,
        "expected_post_approx": 2.6298,
        "verified": bool(abs(initial_loss - 2.9768) < 1e-3 and abs(post_loss - 2.6298) < 1e-3),
        "updated_W_center": {center_word: np.round(W_updated[center_id], 6).tolist()},
    }


def run_toy_verification() -> Dict[str, Any]:
    """Run both CBOW and Skip-Gram toy verifications and assert expected losses."""
    cbow_res = run_cbow_step()
    sg_res = run_skipgram_step()

    assert cbow_res["verified"], f"CBOW verification failed: {cbow_res}"
    assert sg_res["verified"], f"Skip-Gram verification failed: {sg_res}"

    return {
        "corpus": "the cat sat on the mat",
        "vocab": VOCAB,
        "hyperparameters": {"V": 5, "N": 3, "C": 2, "eta": 0.5},
        "cbow": cbow_res,
        "skipgram": sg_res,
    }


if __name__ == "__main__":
    results = run_toy_verification()
    print("=== Part 1: Pure NumPy Word2Vec Verification ===")
    print(
        f"CBOW      | Initial Loss: {results['cbow']['initial_loss']:.4f} "
        f"-> Post-Update Loss: {results['cbow']['post_update_loss']:.4f} "
        f"(Verified: {results['cbow']['verified']})"
    )
    print(
        f"Skip-Gram | Initial Loss: {results['skipgram']['initial_loss']:.4f} "
        f"-> Post-Update Loss: {results['skipgram']['post_update_loss']:.4f} "
        f"(Verified: {results['skipgram']['verified']})"
    )
