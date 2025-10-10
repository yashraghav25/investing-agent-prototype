"""
ml_core/rag_retriever.py

Utilities to chunk documents, embed them using sentence-transformers, and retrieve
relevant chunks for a query using semantic search.

Functions:
- get_model()
- chunk_text_by_words()
- build_corpus_chunks() -> List[Dict]  (each dict: {'text','source','chunk_id'})
- embed_corpus_chunks() -> (chunks, embeddings_tensor)
- retrieve_context() -> List[Dict] (top_k results with score + metadata)
"""

from typing import List, Dict, Optional, Tuple, Any
import os
import math
import joblib

# Optional import: sentence-transformers (can pull in heavy deps like transformers/torchvision)
# Make this module resilient if those packages are not available on the system.
try:
    from sentence_transformers import SentenceTransformer, util  # type: ignore

    _SENTENCE_TRANSFORMERS_AVAILABLE = True
except Exception as _e:  # pragma: no cover
    SentenceTransformer = None  # type: ignore
    util = None  # type: ignore
    _SENTENCE_TRANSFORMERS_AVAILABLE = False
    # Fallback deps for TF-IDF mode
    from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore
    from sklearn.metrics.pairwise import cosine_similarity  # type: ignore

# Lazy model cache
_MODEL: Optional["SentenceTransformer"] = None


def get_model(model_name: str = "all-MiniLM-L6-v2"):
    """Return a cached sentence-transformer model if available, else raise informative error."""
    if not _SENTENCE_TRANSFORMERS_AVAILABLE:
        raise RuntimeError(
            "sentence-transformers is not installed or its dependencies are missing. "
            "Install with: pip install sentence-transformers transformers --upgrade"
        )
    global _MODEL
    if _MODEL is None:
        _MODEL = SentenceTransformer(model_name)
    return _MODEL


def _words(text: str) -> List[str]:
    return text.split()


def chunk_text_by_words(
    text: str, max_words: int = 160, overlap: int = 32
) -> List[str]:
    """
    Chunk text by words with specified overlap.
    Returns list of chunk strings.
    """
    if not text:
        return []
    words = _words(text)
    chunks: List[str] = []
    i = 0
    n = len(words)
    while i < n:
        j = min(n, i + max_words)
        chunk = " ".join(words[i:j])
        chunks.append(chunk)
        if j == n:
            break
        i = max(0, j - overlap)
    return chunks


def build_corpus_chunks(
    documents: Dict[str, str],
    max_words: int = 160,
    overlap: int = 32,
) -> List[Dict[str, Any]]:
    """
    Convert a dict of documents -> chunked corpus list.
    documents: {source_id: full_text}
    Returns list of chunk dicts:
      {'source': source_id, 'chunk_id': int, 'text': str}
    """
    corpus: List[Dict[str, Any]] = []
    for source, text in (documents or {}).items():
        if not text:
            continue
        chunks = chunk_text_by_words(text, max_words=max_words, overlap=overlap)
        for idx, ch in enumerate(chunks):
            corpus.append({"source": source, "chunk_id": idx, "text": ch})
    return corpus


def embed_corpus_chunks(
    corpus: List[Dict[str, Any]],
    model_name: str = "all-MiniLM-L6-v2",
    batch_size: int = 64,
    cache_path: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], Any]:
    """
    Embed a corpus (list of chunk dicts). Returns (corpus, embeddings_tensor).
    If cache_path provided and file exists, loads embeddings from disk (fast).
    Uses joblib for caching.
    """
    texts = [c["text"] for c in corpus]
    if not texts:
        return corpus, None

    if _SENTENCE_TRANSFORMERS_AVAILABLE:
        model = get_model(model_name)
        if cache_path and os.path.exists(cache_path):
            try:
                cached = joblib.load(cache_path)
                if (
                    isinstance(cached, dict)
                    and "corpus" in cached
                    and "embeddings" in cached
                    and len(cached["corpus"]) == len(corpus)
                ):
                    return cached["corpus"], cached["embeddings"]
            except Exception:
                pass

        embeddings = model.encode(
            texts,
            convert_to_tensor=True,
            batch_size=batch_size,
            show_progress_bar=False,
        )
        if cache_path:
            try:
                joblib.dump(
                    {"corpus": corpus, "embeddings": embeddings}, cache_path, compress=3
                )
            except Exception:
                pass
        return corpus, embeddings
    else:
        # TF-IDF fallback: return vectorizer + doc matrix as embeddings
        vectorizer = TfidfVectorizer(stop_words="english", max_features=20000)
        doc_matrix = vectorizer.fit_transform(texts)
        embeddings = {"vectorizer": vectorizer, "doc_matrix": doc_matrix}
        if cache_path:
            try:
                joblib.dump(
                    {"corpus": corpus, "embeddings": embeddings}, cache_path, compress=3
                )
            except Exception:
                pass
        return corpus, embeddings


def retrieve_context(
    query: str,
    corpus: List[Dict[str, Any]],
    corpus_embeddings: Any = None,
    model_name: str = "all-MiniLM-L6-v2",
    top_k: int = 5,
) -> List[Dict[str, Any]]:
    """
    Given a query and a chunked corpus (list of dicts), return top_k relevant chunks
    with similarity scores and metadata.

    Returns list of dicts:
      {'text': chunk_text, 'source': source_id, 'chunk_id': int, 'score': float}
    """
    if not query:
        return []

    results: List[Dict[str, Any]] = []
    if _SENTENCE_TRANSFORMERS_AVAILABLE:
        model = get_model(model_name)
        if corpus_embeddings is None:
            texts = [c["text"] for c in corpus]
            if not texts:
                return []
            corpus_embeddings = model.encode(
                texts, convert_to_tensor=True, show_progress_bar=False
            )
        query_emb = model.encode([query], convert_to_tensor=True)[0]
        hits = util.semantic_search(query_emb, corpus_embeddings, top_k=top_k)
        if not hits or not hits[0]:
            return results
        for hit in hits[0]:
            idx = int(hit.get("corpus_id", 0))
            score = float(hit.get("score", 0.0))
            chunk_meta = corpus[idx]
            results.append(
                {
                    "text": chunk_meta["text"],
                    "source": chunk_meta.get("source"),
                    "chunk_id": chunk_meta.get("chunk_id"),
                    "score": score,
                }
            )
        return results
    else:
        # TF-IDF fallback path
        texts = [c["text"] for c in corpus]
        if not texts:
            return []
        if corpus_embeddings and isinstance(corpus_embeddings, dict):
            vectorizer = corpus_embeddings.get("vectorizer")
            doc_matrix = corpus_embeddings.get("doc_matrix")
            if vectorizer is None or doc_matrix is None:
                from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore

                vectorizer = TfidfVectorizer(stop_words="english", max_features=20000)
                doc_matrix = vectorizer.fit_transform(texts)
        else:
            from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore

            vectorizer = TfidfVectorizer(stop_words="english", max_features=20000)
            doc_matrix = vectorizer.fit_transform(texts)

        from sklearn.metrics.pairwise import cosine_similarity  # type: ignore

        q_vec = vectorizer.transform([query])
        sims = cosine_similarity(q_vec, doc_matrix).ravel()
        order = sims.argsort()[::-1][: max(1, top_k)]
        for idx in order:
            chunk_meta = corpus[int(idx)]
            results.append(
                {
                    "text": chunk_meta["text"],
                    "source": chunk_meta.get("source"),
                    "chunk_id": chunk_meta.get("chunk_id"),
                    "score": float(sims[int(idx)]),
                }
            )
        return results


# -------------------------
# Quick demo / usage example
# -------------------------
if __name__ == "__main__":
    # Safe demo runner: only executes if sentence-transformers stack is available.
    if not _SENTENCE_TRANSFORMERS_AVAILABLE:
        print(
            "sentence-transformers not available; skipping demo. "
            "Install with: pip install sentence-transformers transformers --upgrade"
        )
    else:
        docs = {
            "IT.txt": "The IT sector saw cloud spending increase this quarter. TCS and INFY reported higher margins.",
            "RealEstate.txt": "Residential demand rose in metro cities; interest rates impact mortgage demand.",
        }
        corpus_chunks = build_corpus_chunks(docs, max_words=60, overlap=12)
        corpus_chunks, embeddings = embed_corpus_chunks(
            corpus_chunks, cache_path="rag_cache.joblib"
        )
        q = "What is the outlook for cloud spending and its effect on IT earnings?"
        top = retrieve_context(q, corpus_chunks, corpus_embeddings=embeddings, top_k=4)
        print("Top results:")
        for r in top:
            print(
                f"- ({r['score']:.3f}) [{r['source']}#{r['chunk_id']}] {r['text'][:120]}..."
            )
