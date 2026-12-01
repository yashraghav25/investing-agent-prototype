"""
Central LLM client (OpenAI-compatible Chat Completions).

All LLM calls in ml_core go through `llm_qualitative_analysis`. Works with any
OpenAI-compatible provider - Groq (default, free tier) or xAI Grok - selected purely by
environment variables. The API key is never accepted from request payloads and never logged.

Env vars (first name wins, older names still accepted):
  LLM_API_KEY | XAI_API_KEY      key (without it keyword fallbacks are used)
  LLM_BASE_URL | XAI_BASE_URL    default https://api.groq.com/openai/v1
  LLM_MODEL | GROK_MODEL         default openai/gpt-oss-120b
  LLM_TIMEOUT_SECONDS | GROK_TIMEOUT_SECONDS   default 60
  LLM_MAX_RETRIES | GROK_MAX_RETRIES           default 4 (per model cycle)
  LLM_FALLBACK_MODELS            comma list tried on rate limits (limits are per model on Groq)
  LLM_MAX_TOKENS                 default 4096

Provider presets:
  Groq: base https://api.groq.com/openai/v1, model openai/gpt-oss-120b (or openai/gpt-oss-20b)
  xAI : base https://api.x.ai/v1,            model grok-4.20-non-reasoning
Request: POST {base}/chat/completions, `Authorization: Bearer <key>`,
body {model, messages, max_tokens, temperature}; reply at choices[0].message.content.
"""

import logging
import os
import time
from typing import Any, Dict, Optional

import requests

logger = logging.getLogger("ml_core.llm")

DEFAULT_BASE_URL = "https://api.groq.com/openai/v1"
DEFAULT_MODEL = "openai/gpt-oss-120b"


def _env(*names: str, default: str = "") -> str:
    for n in names:
        v = (os.getenv(n) or "").strip()
        if v:
            return v
    return default

SYSTEM_PROMPT = (
    "You are an investment research assistant. "
    "Provide concise, structured insights and highlight upside catalysts and risks "
    "with a lot of focus on query."
)


def _api_key() -> Optional[str]:
    return _env("LLM_API_KEY", "XAI_API_KEY") or None


def llm_available() -> bool:
    """True when an LLM API key is configured."""
    return _api_key() is not None


def llm_qualitative_analysis(
    prompt: str,
    model_name: Optional[str] = None,
    max_tokens: Optional[int] = None,
    temperature: float = 0.3,
) -> Dict[str, Any]:
    """
    Call the configured chat-completions endpoint. Returns {"impact": <text>, "reasoning": <note>}.
    With no key configured, returns the keyword-based heuristic fallback.
    On repeated failure returns an empty impact plus an error note (callers already
    handle empty output).

    Rate limits (e.g. Groq's free tier is per *model*): on 429/413/5xx the next model in
    LLM_FALLBACK_MODELS is tried immediately; we only sleep once every model was tried.
    """
    key = _api_key()
    if not key:
        logger.warning("LLM_API_KEY not set; using heuristic fallback analysis")
        from ml_core.predictors import _intelligent_fallback_analysis

        return _intelligent_fallback_analysis(prompt)

    base_url = _env("LLM_BASE_URL", "XAI_BASE_URL", default=DEFAULT_BASE_URL).rstrip("/")
    primary = model_name or _env("LLM_MODEL", "GROK_MODEL", default=DEFAULT_MODEL)
    fallbacks = [m.strip() for m in _env("LLM_FALLBACK_MODELS").split(",") if m.strip()]
    models = [primary] + [m for m in fallbacks if m != primary]
    timeout = float(_env("LLM_TIMEOUT_SECONDS", "GROK_TIMEOUT_SECONDS", default="60"))
    retries = int(_env("LLM_MAX_RETRIES", "GROK_MAX_RETRIES", default="4"))
    max_tokens = max_tokens or int(_env("LLM_MAX_TOKENS", default="4096"))
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}

    last_error: Optional[str] = None
    for attempt in range(retries * len(models)):
        model = models[attempt % len(models)]
        cycle_done = (attempt + 1) % len(models) == 0
        body = {
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        try:
            resp = requests.post(
                f"{base_url}/chat/completions", headers=headers, json=body, timeout=timeout
            )
            if resp.status_code in (400, 401, 403, 404, 422):
                # Client-side problem (xAI returns 400 for an invalid key; an unknown model is
                # 404). With several models a bad model name shouldn't abort the others.
                try:
                    detail = str(resp.json().get("error", ""))[:200]
                except Exception:
                    detail = ""
                last_error = f"HTTP {resp.status_code} ({model}): {detail}".strip()
                if resp.status_code in (404,) and len(models) > 1:
                    continue
                break
            if resp.status_code in (413, 429) or resp.status_code >= 500:
                last_error = f"HTTP {resp.status_code} ({model})"
                if cycle_done:
                    try:
                        wait = float(resp.headers.get("retry-after", ""))
                    except (ValueError, TypeError, AttributeError):
                        wait = min(1.0 * 2 ** (attempt // len(models)), 8)
                    time.sleep(min(wait, 30))
                continue
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"] or ""
            if not content.strip():
                last_error = f"empty response ({model})"
                continue
            return {"impact": content, "reasoning": "Generated by LLM."}
        except (requests.RequestException, KeyError, IndexError, ValueError) as e:
            # Log the exception type only; never log headers/request bodies.
            last_error = f"{type(e).__name__} ({model})"
            if cycle_done:
                time.sleep(min(0.5 * 2 ** (attempt // len(models)), 4))

    logger.error("LLM request failed: %s", last_error)
    return {"impact": "", "reasoning": f"LLM error after retries: {last_error}"}
