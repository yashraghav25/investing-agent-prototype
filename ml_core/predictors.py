"""
ml_core/predictors.py

Provides technical indicator calculation, ML-based price prediction, confidence scoring,
and sentiment heuristics. Accepts DataFrames with flexible column casing.
"""

import os
import time
import json
import warnings
from typing import Dict, Tuple, Optional, Any, List

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split

from ml_core.llm import llm_qualitative_analysis

warnings.filterwarnings("ignore")


def _intelligent_fallback_analysis(prompt: str) -> Dict[str, Any]:
    """
    Provide intelligent fallback analysis when the LLM is not available.
    Uses keyword matching and heuristics to provide meaningful sector weight analysis.
    """
    prompt_lower = prompt.lower()

    # Define sector keywords and their impact scores
    sector_keywords = {
        "Real Estate": {
            "keywords": [
                "real estate",
                "property",
                "housing",
                "mortgage",
                "construction",
                "reit",
                "land",
                "building",
            ],
            "base_weight": 0.1,
        },
        "Bond Interest Rates": {
            "keywords": [
                "interest rate",
                "bond",
                "treasury",
                "fed",
                "federal reserve",
                "inflation",
                "monetary policy",
                "yield",
            ],
            "base_weight": 0.1,
        },
        "IT": {
            "keywords": [
                "technology",
                "software",
                "ai",
                "artificial intelligence",
                "tech",
                "digital",
                "cyber",
                "cloud",
                "data",
            ],
            "base_weight": 0.1,
        },
        "Energy oil gas": {
            "keywords": [
                "oil",
                "gas",
                "energy",
                "petroleum",
                "crude",
                "fuel",
                "renewable",
                "solar",
                "wind",
                "coal",
            ],
            "base_weight": 0.1,
        },
        "Silver Gold": {
            "keywords": [
                "gold",
                "silver",
                "precious metal",
                "commodity",
                "mining",
                "bullion",
                "metal",
            ],
            "base_weight": 0.1,
        },
        "Foreign exchange": {
            "keywords": [
                "currency",
                "forex",
                "dollar",
                "euro",
                "yen",
                "exchange rate",
                "fx",
                "international",
            ],
            "base_weight": 0.1,
        },
    }

    # Calculate weights based on keyword matches
    sector_weights = {}
    total_matches = 0

    for sector, config in sector_keywords.items():
        matches = sum(1 for keyword in config["keywords"] if keyword in prompt_lower)
        if matches > 0:
            sector_weights[sector] = config["base_weight"] + (matches * 0.1)
            total_matches += matches

    # If no specific matches, check for general market sentiment
    if total_matches == 0:
        # Analyze sentiment and assign weights accordingly
        if any(
            word in prompt_lower
            for word in [
                "positive",
                "good",
                "growth",
                "bullish",
                "up",
                "rise",
                "increase",
            ]
        ):
            # Positive sentiment - slightly favor growth sectors
            sector_weights = {
                "Real Estate": 0.15,
                "Bond Interest Rates": 0.10,
                "IT": 0.20,
                "Energy oil gas": 0.15,
                "Silver Gold": 0.10,
                "Foreign exchange": 0.10,
            }
        elif any(
            word in prompt_lower
            for word in [
                "negative",
                "bad",
                "decline",
                "bearish",
                "down",
                "fall",
                "decrease",
                "crash",
            ]
        ):
            # Negative sentiment - favor defensive sectors
            sector_weights = {
                "Real Estate": 0.20,
                "Bond Interest Rates": 0.25,
                "IT": 0.10,
                "Energy oil gas": 0.15,
                "Silver Gold": 0.20,
                "Foreign exchange": 0.10,
            }
        else:
            # Neutral sentiment - equal weights
            sector_weights = {sector: 0.167 for sector in sector_keywords.keys()}

    # Normalize weights to sum to 1.0
    if sector_weights:
        total_weight = sum(sector_weights.values())
        sector_weights = {k: v / total_weight for k, v in sector_weights.items()}
    else:
        # Fallback to equal weights
        sector_weights = {sector: 0.167 for sector in sector_keywords.keys()}

    # Generate analysis text
    analysis_text = f"Based on keyword analysis of: '{prompt[:100]}...'\n\n"
    analysis_text += "Sector Impact Analysis:\n"
    for sector, weight in sorted(
        sector_weights.items(), key=lambda x: x[1], reverse=True
    ):
        analysis_text += f"- {sector}: {weight:.2f} impact weight\n"

    analysis_text += f"\nTotal keyword matches found: {total_matches}\n"
    analysis_text += "Note: This analysis uses keyword-based heuristics as no LLM API key is configured."

    return {
        "impact": analysis_text,
        "reasoning": "Intelligent fallback analysis using keyword matching and sentiment heuristics.",
        "sector_weights": sector_weights,
    }


# -------------------------
# Utilities
# -------------------------
def _normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy of df with normalized lowercase column names and index reset."""
    if df is None:
        return pd.DataFrame()
    df = df.copy().reset_index(drop=True)
    df.columns = [c.lower() for c in df.columns]
    return df


def _safe_col(
    df: pd.DataFrame, col: str, default: Optional[pd.Series] = None
) -> pd.Series:
    """Return df[col] if exists (case-insensitive), else default or zeros."""
    col = col.lower()
    if col in df.columns:
        return df[col]
    if default is not None:
        return default
    return pd.Series([0.0] * len(df))


# -------------------------
# Technical indicators
# -------------------------
def calculate_technical_indicators(df: pd.DataFrame) -> Dict[str, float]:
    """
    Calculate a set of technical indicators from a price DataFrame.

    Accepts DataFrames with columns like: date, open, high, low, close, volume (case-insensitive).
    Returns a dictionary of indicator name -> latest value.
    """
    df = _normalize_columns(df)
    out: Dict[str, float] = {}

    if df.empty or "close" not in df.columns:
        return out

    close = _safe_col(df, "close")
    high = _safe_col(df, "high", close)
    low = _safe_col(df, "low", close)
    volume = _safe_col(df, "volume", pd.Series([1.0] * len(df)))

    n = len(close)

    # Moving averages
    out["sma_5"] = (
        float(close.rolling(5).mean().iloc[-1]) if n >= 5 else float(close.iloc[-1])
    )
    out["sma_20"] = (
        float(close.rolling(20).mean().iloc[-1]) if n >= 20 else float(close.iloc[-1])
    )
    out["sma_50"] = (
        float(close.rolling(50).mean().iloc[-1]) if n >= 50 else float(close.iloc[-1])
    )

    # EMA
    out["ema_12"] = (
        float(close.ewm(span=12, adjust=False).mean().iloc[-1])
        if n >= 2
        else float(close.iloc[-1])
    )
    out["ema_26"] = (
        float(close.ewm(span=26, adjust=False).mean().iloc[-1])
        if n >= 2
        else float(close.iloc[-1])
    )

    # MACD
    out["macd"] = out["ema_12"] - out["ema_26"]
    out["macd_signal"] = (
        float(close.ewm(span=9, adjust=False).mean().iloc[-1])
        if n >= 9
        else out["macd"]
    )
    out["macd_histogram"] = out["macd"] - out["macd_signal"]

    # RSI
    if n >= 15:
        delta = close.diff()
        gain = delta.where(delta > 0, 0.0).rolling(14).mean()
        loss = -delta.where(delta < 0, 0.0).rolling(14).mean()
        # Avoid division by zero
        loss = loss.replace(0, np.nan)
        rs = gain / loss
        rs_val = (
            float(rs.iloc[-1])
            if not rs.isna().all() and not np.isnan(rs.iloc[-1])
            else 1.0
        )
        # Ensure rs_val is positive to avoid division by zero
        rs_val = max(0.001, rs_val)
        out["rsi"] = float(100 - (100 / (1 + rs_val)))
    else:
        out["rsi"] = 50.0

    # Bollinger Bands
    if n >= 20:
        sma20 = close.rolling(20).mean()
        std20 = close.rolling(20).std().fillna(0)
        out["bb_upper"] = float((sma20 + 2 * std20).iloc[-1])
        out["bb_lower"] = float((sma20 - 2 * std20).iloc[-1])
        denom = (
            out["bb_upper"] - out["bb_lower"]
            if (out["bb_upper"] - out["bb_lower"]) != 0
            else 1e-9
        )
        out["bb_position"] = float((close.iloc[-1] - out["bb_lower"]) / denom)
    else:
        out["bb_position"] = 0.5

    # Volume
    out["volume_sma"] = (
        float(volume.rolling(20).mean().iloc[-1]) if n >= 20 else float(volume.iloc[-1])
    )
    out["volume_ratio"] = (
        float(volume.iloc[-1] / out["volume_sma"]) if out["volume_sma"] > 0 else 1.0
    )

    # Momentum
    out["momentum_5"] = (
        float((close.iloc[-1] / close.shift(5).iloc[-1] - 1) * 100) if n > 5 else 0.0
    )
    out["momentum_20"] = (
        float((close.iloc[-1] / close.shift(20).iloc[-1] - 1) * 100) if n > 20 else 0.0
    )

    # Volatility (std / mean)
    if n >= 20:
        mean_20 = close.rolling(20).mean().iloc[-1]
        if mean_20 != 0 and not np.isnan(mean_20):
            out["volatility"] = float(close.rolling(20).std().iloc[-1] / mean_20)
        else:
            out["volatility"] = 0.0
    else:
        out["volatility"] = 0.0

    # Support / resistance
    if n >= 20:
        out["resistance"] = float(high.rolling(20).max().iloc[-1])
        out["support"] = float(low.rolling(20).min().iloc[-1])
    else:
        out["resistance"] = float(close.iloc[-1] * 1.05)
        out["support"] = float(close.iloc[-1] * 0.95)

    # current price helper
    out["current_price"] = float(close.iloc[-1])

    return out


# -------------------------
# Prediction
# -------------------------
def predict_price(df: pd.DataFrame) -> Tuple[float, Dict[str, float]]:
    """
    Predict next price (point estimate) and return indicators.
    Uses a small ensemble of LinearRegression and RandomForest if enough history exists,
    otherwise returns a simple trend-based fallback (last price or linear extrapolation).
    """

    df = _normalize_columns(df)
    indicators = calculate_technical_indicators(df)
    if not indicators:
        return 0.0, {}

    close = _safe_col(df, "close")
    n = len(close)

    # Feature vector for prediction (latest)
    features = [
        indicators.get("current_price", float(close.iloc[-1] if n > 0 else 0.0)),
        indicators.get("sma_5", 0.0),
        indicators.get("sma_20", 0.0),
        indicators.get("rsi", 50.0),
        indicators.get("macd", 0.0),
        indicators.get("bb_position", 0.5),
        indicators.get("momentum_5", 0.0),
        indicators.get("momentum_20", 0.0),
        indicators.get("volatility", 0.0),
        indicators.get("volume_ratio", 1.0),
    ]

    predicted_price = float(indicators.get("current_price", 0.0))

    # Train ensemble when there is enough historical data
    # Build sliding-window features
    X: List[List[float]] = []
    y: List[float] = []

    # window_size sets how many historical points we use to construct features
    window_size = 20
    if n >= window_size + 5:
        for i in range(window_size, n - 1):
            window_df = df.iloc[i - window_size : i + 1]
            w_ind = calculate_technical_indicators(window_df)
            if not w_ind:
                continue
            row = [
                w_ind.get("current_price", 0.0),
                w_ind.get("sma_5", 0.0),
                w_ind.get("sma_20", 0.0),
                w_ind.get("rsi", 50.0),
                w_ind.get("macd", 0.0),
                w_ind.get("bb_position", 0.5),
                w_ind.get("momentum_5", 0.0),
                w_ind.get("momentum_20", 0.0),
                w_ind.get("volatility", 0.0),
                w_ind.get("volume_ratio", 1.0),
            ]
            X.append(row)
            # label = next day's close
            y.append(float(df["close"].iloc[i + 1]))

    if len(X) >= 10:
        X_arr = np.array(X)
        y_arr = np.array(y)

        # models
        models = {
            "linear": LinearRegression(),
            "rf": RandomForestRegressor(n_estimators=80, random_state=42, max_depth=6),
        }

        preds = []
        scores = []
        for name, model in models.items():
            try:
                model.fit(X_arr, y_arr)
                p = float(model.predict([features])[0])
                preds.append(p)
                yhat = model.predict(X_arr)
                score = float(max(0.0, min(1.0, r2_score(y_arr, yhat))))
                scores.append(score)
            except Exception as e:
                print(f"[predict_price] model {name} failed: {e}")
                preds.append(predicted_price)
                scores.append(0.5)

        if sum(scores) > 0:
            weights = np.array(scores) / sum(scores)
            predicted_price = float(sum(p * w for p, w in zip(preds, weights)))
        else:
            predicted_price = float(np.mean(preds))
    else:
        # small-data fallback: linear extrapolation of recent closes
        if n >= 3:
            recent = close.tail(min(10, n)).values
            x = np.arange(len(recent))
            slope = np.polyfit(x, recent, 1)[0]
            predicted_price = float(close.iloc[-1] + slope)
        else:
            predicted_price = float(close.iloc[-1])

    # Bound predictions to a reasonable range (±20%)
    current_price = indicators.get("current_price", predicted_price)
    low_bound = current_price * 0.8
    high_bound = current_price * 1.2
    predicted_price = max(low_bound, min(high_bound, predicted_price))

    return float(predicted_price), indicators


def predict_news_impact_price(
    df: pd.DataFrame, news_text: str, sector: str
) -> Tuple[float, float, Dict[str, float]]:
    """
    Predict price with and without news impact.

    Returns:
        - baseline_price: Price prediction if no news had come (existing logic)
        - news_impacted_price: Price prediction considering news impact
        - indicators: Technical indicators
    """

    # Get baseline price prediction (existing logic)
    baseline_price, indicators = predict_price(df)

    if not news_text or not news_text.strip():
        return baseline_price, baseline_price, indicators

    # Use LLM to estimate news impact on price
    try:
        current_price = indicators.get("current_price", baseline_price)
        volatility = indicators.get("volatility", 0.1)
        rsi = indicators.get("rsi", 50.0)
        momentum_5 = indicators.get("momentum_5", 0.0)

        prompt = f"""
You are a quantitative financial analyst. Given the news and current market conditions, estimate the percentage price change impact.

Sector: {sector}
Current Price: {current_price:.2f}
News: {news_text}

Current Market Conditions:
- RSI: {rsi:.1f}
- 5-day Momentum: {momentum_5:.2f}%
- Volatility: {volatility:.3f}
- Baseline Predicted Price (no news): {baseline_price:.2f}

Consider:
1. Direct impact on the sector/company
2. Market sentiment changes
3. Current technical conditions (RSI, momentum)
4. Historical volatility patterns
5. Market-wide implications

Return ONLY a JSON object with:
{{
    "price_impact_percent": <float between -20.0 and +20.0>,
    "confidence": <float between 0.0 and 1.0>,
    "reasoning": "<brief explanation of the impact>"
}}

Be conservative and realistic. Most news impacts are between -5% and +5%.
        """

        result = llm_qualitative_analysis(prompt)

        # Extract price impact from LLM response
        impact_data = {}
        if isinstance(result, dict):
            for k in ("impact", "text", "result", "response"):
                if k in result and isinstance(result[k], str):
                    try:
                        # Try to parse JSON from the response
                        import json

                        impact_data = json.loads(result[k])
                        break
                    except:
                        # Try to extract JSON from text
                        text = result[k]
                        start = text.find("{")
                        end = text.rfind("}")
                        if start >= 0 and end > start:
                            try:
                                impact_data = json.loads(text[start : end + 1])
                                break
                            except:
                                pass

        # Calculate news-impacted price
        price_impact_percent = 0.0
        if impact_data and "price_impact_percent" in impact_data:
            price_impact_percent = float(impact_data["price_impact_percent"])
            # Bound the impact to reasonable limits
            price_impact_percent = max(-20.0, min(20.0, price_impact_percent))

        news_impacted_price = baseline_price * (1 + price_impact_percent / 100.0)

        # Add news impact info to indicators
        indicators["news_impact_percent"] = price_impact_percent
        indicators["news_impact_confidence"] = impact_data.get("confidence", 0.5)
        indicators["news_impact_reasoning"] = impact_data.get(
            "reasoning", "No reasoning provided"
        )

        return baseline_price, news_impacted_price, indicators

    except Exception as e:
        print(f"[predict_news_impact_price] Error: {e}")
        # Fallback to baseline price if news impact calculation fails
        return baseline_price, baseline_price, indicators


# -------------------------
# Confidence & Sentiment
# -------------------------
def confidence_score(
    df: pd.DataFrame, indicators: Optional[Dict[str, float]] = None
) -> float:
    """
    Produce a confidence score in [0.1, 0.95] using data coverage, volatility, RSI, volume and trend consistency.
    """
    df = _normalize_columns(df)
    if df.empty:
        return 0.5

    if indicators is None:
        indicators = calculate_technical_indicators(df)

    n = len(df)
    data_quality = min(1.0, n / 100.0)

    volatility = indicators.get("volatility", 0.1)
    volatility_factor = max(0.1, min(1.0, 1.0 / (1.0 + volatility * 10)))

    rsi = indicators.get("rsi", 50.0)
    rsi_factor = 1.0 - abs(rsi - 50) / 50.0

    volume_ratio = indicators.get("volume_ratio", 1.0)
    volume_factor = max(0.5, min(1.0, 1.0 / (1.0 + abs(volume_ratio - 1.0))))

    momentum_5 = indicators.get("momentum_5", 0.0)
    momentum_20 = indicators.get("momentum_20", 0.0)
    trend_consistency = 1.0 - min(1.0, abs(momentum_5 - momentum_20) / 100.0)
    trend_consistency = max(0.1, trend_consistency)

    bb_position = indicators.get("bb_position", 0.5)
    bb_factor = 1.0 - abs(bb_position - 0.5) * 2.0

    factors = [
        data_quality,
        volatility_factor,
        rsi_factor,
        volume_factor,
        trend_consistency,
        bb_factor,
    ]
    weights = [0.2, 0.15, 0.15, 0.15, 0.2, 0.15]
    final = sum(f * w for f, w in zip(factors, weights))
    return float(max(0.1, min(0.95, final)))


def get_market_sentiment_score(indicators: Dict[str, float]) -> Dict[str, Any]:
    """
    Heuristic conversion of technical indicators into a sentiment score dict:
      - 'sentiment' (0-1), 'strength' (0-1), 'direction' ('bullish'/'bearish'/'neutral')
    """
    if not indicators:
        return {"sentiment": 0.5, "strength": 0.0, "direction": "neutral"}

    vals = []
    # RSI
    rsi = indicators.get("rsi", 50.0)
    if rsi > 70:
        vals.append(-0.3)
    elif rsi < 30:
        vals.append(0.3)
    else:
        vals.append((rsi - 50) / 50.0 * 0.2)

    # MACD
    macd = indicators.get("macd", 0.0)
    macd_signal = indicators.get("macd_signal", 0.0)
    vals.append(0.2 if macd > macd_signal else -0.2)

    # Moving avg
    current_price = indicators.get("current_price", 0.0)
    sma_20 = indicators.get("sma_20", current_price)
    vals.append(0.2 if current_price > sma_20 else -0.2)

    # momentum
    momentum = indicators.get("momentum_5", 0.0)
    vals.append(np.tanh(momentum / 10.0) * 0.25)

    # bollinger
    bb_pos = indicators.get("bb_position", 0.5)
    vals.append((bb_pos - 0.5) * 0.4)

    overall = sum(vals) / max(1, len(vals))
    overall = max(-1.0, min(1.0, overall))
    sentiment_score = float((overall + 1.0) / 2.0)
    strength = float(abs(overall))
    if sentiment_score > 0.6:
        direction = "bullish"
    elif sentiment_score < 0.4:
        direction = "bearish"
    else:
        direction = "neutral"

    return {"sentiment": sentiment_score, "strength": strength, "direction": direction}


# -------------------------
# Small demo / sanity check
# -------------------------
if __name__ == "__main__":
    # Create a small synthetic series to demo the module
    dates = pd.date_range(end=pd.Timestamp.today(), periods=120, freq="D")
    prices = 100 + np.cumsum(np.random.normal(0, 1, size=len(dates)))
    df_demo = pd.DataFrame(
        {
            "Date": dates,
            "Open": prices + np.random.normal(0, 0.5, size=len(dates)),
            "High": prices + np.random.uniform(0.0, 1.0, size=len(dates)),
            "Low": prices - np.random.uniform(0.0, 1.0, size=len(dates)),
            "Close": prices,
            "Volume": np.random.randint(10000, 200000, size=len(dates)),
        }
    )

    pred, inds = predict_price(df_demo)
    conf = confidence_score(df_demo, inds)
    sent = get_market_sentiment_score(inds)

    print("Predicted price:", pred)
    print("Indicators sample:", {k: inds[k] for k in list(inds)[:6]})
    print("Confidence:", conf)
    print("Sentiment:", sent)
