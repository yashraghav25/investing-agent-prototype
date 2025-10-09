"""
ml_core/vector_index.py

Lightweight TF-IDF based retriever with persistence.
Public API:
 - VectorIndex.build_index(sectors: List[str])
 - VectorIndex.search(query: str, top_k: int = 10, sector_filter: str = None) -> List[Dict]
 - get_vector_index()
 - build_vector_index(sectors: List[str])
"""

import os
import pickle
import threading
from typing import List, Dict, Any, Optional, Union

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

from ml_core.loader import load_unstructured

# persistence file names
_INDEX_DIR = os.path.join(os.path.dirname(__file__), "index_data")
_VECTORIZER_FILE = os.path.join(_INDEX_DIR, "tfidf_vectorizer.pkl")
_DOCS_FILE = os.path.join(_INDEX_DIR, "tfidf_documents.pkl")
_METADATA_FILE = os.path.join(_INDEX_DIR, "tfidf_metadata.pkl")


class VectorIndex:
    """
    TF-IDF retriever that indexes unstructured text across sectors.
    Stores:
      - fitted TfidfVectorizer
      - document-term matrix (implicitly via vectorizer + docs)
      - metadata list aligned with docs list
    """

    def __init__(self, persist: bool = True):
        self.vectorizer: Optional[TfidfVectorizer] = None
        self.doc_matrix = None  # sparse matrix from vectorizer.transform(documents)
        self.metadata: List[Dict[str, Any]] = []
        self.documents: List[str] = []
        self.index = None  # compatibility flag
        self._persist = persist
        self._lock = threading.Lock()
        os.makedirs(_INDEX_DIR, exist_ok=True)
        if persist:
            self._load_index()

    # -------------------------
    # Chunking utilities
    # -------------------------
    def _chunk_text(
        self, text: str, max_words: int = 80, overlap: int = 16
    ) -> List[str]:
        """Chunk on word boundaries. Returns list of chunk strings."""
        if not text:
            return []
        words = text.split()
        if not words:
            return []
        chunks = []
        i = 0
        n = len(words)
        while i < n:
            j = min(n, i + max_words)
            chunk = " ".join(words[i:j]).strip()
            if chunk:
                chunks.append(chunk)
            if j == n:
                break
            i = max(0, j - overlap)
        return chunks

    # -------------------------
    # Persistence
    # -------------------------
    def _save_index(self) -> None:
        """Persist vectorizer, documents and metadata to disk (joblib/pickle)."""
        try:
            if self._persist:
                with open(_VECTORIZER_FILE, "wb") as f:
                    pickle.dump(self.vectorizer, f, protocol=pickle.HIGHEST_PROTOCOL)
                with open(_DOCS_FILE, "wb") as f:
                    pickle.dump(self.documents, f, protocol=pickle.HIGHEST_PROTOCOL)
                with open(_METADATA_FILE, "wb") as f:
                    pickle.dump(self.metadata, f, protocol=pickle.HIGHEST_PROTOCOL)
        except Exception as e:
            print(f"[VectorIndex] error saving index: {e}")

    def _load_index(self) -> None:
        """Load persisted vectorizer/documents/metadata if present; rebuild doc_matrix."""
        try:
            if (
                os.path.exists(_VECTORIZER_FILE)
                and os.path.exists(_DOCS_FILE)
                and os.path.exists(_METADATA_FILE)
            ):
                with open(_VECTORIZER_FILE, "rb") as f:
                    self.vectorizer = pickle.load(f)
                with open(_DOCS_FILE, "rb") as f:
                    self.documents = pickle.load(f)
                with open(_METADATA_FILE, "rb") as f:
                    self.metadata = pickle.load(f)
                if self.documents and self.vectorizer:
                    self.doc_matrix = self.vectorizer.transform(self.documents)
                    self.index = "tfidf"
                    # print info
                    print(
                        f"[VectorIndex] Loaded persisted TF-IDF index ({len(self.documents)} docs)."
                    )
            else:
                # nothing to load
                self.vectorizer = None
                self.documents = []
                self.metadata = []
                self.doc_matrix = None
                self.index = None
        except Exception as e:
            print(f"[VectorIndex] error loading persisted index: {e}")
            self.vectorizer = None
            self.documents = []
            self.metadata = []
            self.doc_matrix = None
            self.index = None

    # -------------------------
    # Build / Rebuild
    # -------------------------
    def build_index(
        self, sectors: List[str], max_words: int = 80, overlap: int = 16
    ) -> None:
        """Build TF-IDF index across provided sectors' unstructured docs."""
        with self._lock:
            all_docs: List[str] = []
            all_meta: List[Dict[str, Any]] = []

            for sector in sectors:
                docs = load_unstructured(sector)
                # load_unstructured may return list or dict; handle both
                if isinstance(docs, dict):
                    docs_list = list(docs.values())
                else:
                    docs_list = list(docs or [])

                for doc_idx, doc in enumerate(docs_list):
                    if not isinstance(doc, str) or not doc.strip():
                        continue
                    chunks = self._chunk_text(doc, max_words=max_words, overlap=overlap)
                    for chunk_idx, chunk in enumerate(chunks):
                        all_docs.append(chunk)
                        all_meta.append(
                            {
                                "sector": sector,
                                "document_index": doc_idx,
                                "chunk_index": chunk_idx,
                                "text": chunk,
                            }
                        )

            if not all_docs:
                # clear index if nothing found
                print(
                    "[VectorIndex] No unstructured documents found across sectors; clearing index."
                )
                self.vectorizer = None
                self.documents = []
                self.metadata = []
                self.doc_matrix = None
                self.index = None
                self._save_index()
                return

            print(f"[VectorIndex] Building TF-IDF for {len(all_docs)} chunks...")
            self.vectorizer = TfidfVectorizer(stop_words="english", max_features=20000)
            self.doc_matrix = self.vectorizer.fit_transform(all_docs)
            self.documents = all_docs
            self.metadata = all_meta
            self.index = "tfidf"
            self._save_index()
            print(
                f"[VectorIndex] Built TF-IDF index: {len(all_docs)} chunks across {len(sectors)} sectors."
            )

    def clear_index(self) -> None:
        """Remove in-memory and persisted index files."""
        with self._lock:
            self.vectorizer = None
            self.documents = []
            self.metadata = []
            self.doc_matrix = None
            self.index = None
            for path in (_VECTORIZER_FILE, _DOCS_FILE, _METADATA_FILE):
                try:
                    if os.path.exists(path):
                        os.remove(path)
                except Exception:
                    pass

    # -------------------------
    # Search
    # -------------------------
    def search(
        self, query: str, top_k: int = 10, sector_filter: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Return top_k metadata entries with similarity_score.
        sector_filter is matched case-insensitively against metadata['sector'].
        """
        if not query:
            return []

        # ensure index available
        if self.vectorizer is None or self.doc_matrix is None:
            # attempt load if persisted
            self._load_index()

        if self.vectorizer is None or self.doc_matrix is None or not self.metadata:
            return []

        try:
            q_vec = self.vectorizer.transform([query])
            sims = cosine_similarity(q_vec, self.doc_matrix).ravel()  # shape (n_docs,)
            if sims.size == 0:
                return []

            # get top indices quickly
            top_k = max(1, top_k)
            # argsort descending
            ranked = np.argsort(-sims)
            results: List[Dict[str, Any]] = []
            target = top_k
            # fetch more to allow sector filtering
            for idx in ranked[: top_k * 5]:
                meta = dict(self.metadata[idx])  # copy
                score = float(sims[idx])
                # sector filter (case-insensitive)
                if sector_filter:
                    if (
                        not meta.get("sector")
                        or str(meta.get("sector")).lower() != sector_filter.lower()
                    ):
                        continue
                meta["similarity_score"] = score
                results.append(meta)
                if len(results) >= target:
                    break
            return results
        except Exception as e:
            print(f"[VectorIndex] search error: {e}")
            return []


# -------------------------
# Global helpers (compat)
# -------------------------
_vector_index_instance: Optional[VectorIndex] = None
_vector_index_lock = threading.Lock()


def get_vector_index() -> VectorIndex:
    global _vector_index_instance
    with _vector_index_lock:
        if _vector_index_instance is None:
            _vector_index_instance = VectorIndex(persist=True)
    return _vector_index_instance


def build_vector_index(sectors: List[str]) -> VectorIndex:
    global _vector_index_instance
    with _vector_index_lock:
        _vector_index_instance = VectorIndex(persist=True)
        _vector_index_instance.build_index(sectors)
    return _vector_index_instance
