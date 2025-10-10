# ml_core/master_agent.py
import json
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from ml_core.sector_agent import SectorAgent
from ml_core.predictors import openai_qualitative_analysis
from ml_core.rtr import get_rtr, AnalysisTrace
from ml_core.vector_index import get_vector_index, build_vector_index

SECTORS = [
    "Real Estate",
    "Bond Interest Rates",
    "IT",
    "Energy oil gas",
    "Silver Gold",
    "Foreign exchange",
]


class MasterAgent:
    """
    Orchestrates sector agents, assigns weights using an LLM wrapper (openai_qualitative_analysis),
    runs sector-level analyses, stores traces in RTR and composes final responses.
    """

    def __init__(self) -> None:
        # instantiate sector agents (SectorAgent must accept just sector name or handle its own loading)
        self.sector_agents: Dict[str, SectorAgent] = {
            sector: SectorAgent(sector) for sector in SECTORS
        }
        self.rtr = get_rtr()
        self.vector_index = get_vector_index()

        # Initialize vector index if not exists
        if getattr(self.vector_index, "index", None) is None:
            print("Building vector index...")
            build_vector_index(SECTORS)
            self.vector_index = get_vector_index()

    # ---------------------------
    # Helpers
    # ---------------------------
    def _extract_json_from_text(self, text: str) -> Dict[str, float]:
        """
        Try to extract and parse a JSON object from a possibly noisy LLM response string.
        Returns an empty dict on failure.
        """
        if not text:
            return {}

        # If the text already looks like a dict in Python/JSON, attempt parse
        try:
            parsed = json.loads(text)
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass

        # Attempt to find the first '{' and last '}' and parse substring
        start = text.find("{")
        end = text.rfind("}")
        if 0 <= start < end:
            snippet = text[start : end + 1]
            # Replace single quotes with double quotes for naive cases, but be careful
            # (this is a best-effort fallback)
            try:
                parsed = json.loads(snippet)
                if isinstance(parsed, dict):
                    return parsed
            except Exception:
                try:
                    parsed = json.loads(snippet.replace("'", '"'))
                    if isinstance(parsed, dict):
                        return parsed
                except Exception:
                    pass

        # Last resort: try to parse key:value pairs like "IT:0.8, Real Estate:0.2"
        out: Dict[str, float] = {}
        try:
            # split by commas and look for "key: value" tokens
            parts = [p.strip() for p in text.split(",")]
            for p in parts:
                if ":" in p:
                    k, v = p.split(":", 1)
                    k = k.strip().strip('"').strip("'")
                    v_raw = v.strip()
                    # remove trailing non-numeric chars
                    v_num = ""
                    for ch in v_raw:
                        if ch.isdigit() or ch in ".-eE":
                            v_num += ch
                        else:
                            break
                    if v_num:
                        out[k] = float(v_num)
        except Exception:
            pass

        return out

    def _normalize_weights(
        self, weights: Dict[str, float], floor: float = 0.01
    ) -> Dict[str, float]:
        """
        Ensure every sector has a weight and normalize to sum=1.0.
        Apply a floor to avoid zeros for all sectors.
        """
        normed = {}
        # populate defaults
        for s in SECTORS:
            val = (
                float(weights.get(s, 0.0))
                if isinstance(weights.get(s, 0.0), (float, int))
                else 0.0
            )
            normed[s] = max(val, 0.0)

        # if all zeros, assign uniform weights
        total = sum(normed.values())
        if total == 0.0:
            normed = {s: 1.0 / len(SECTORS) for s in SECTORS}
            return normed

        # apply floor and renormalize
        with_floor = {s: max(v, floor) for s, v in normed.items()}
        total_floor = sum(with_floor.values())
        return {s: v / total_floor for s, v in with_floor.items()}

    # ---------------------------
    # Weight assignment
    # ---------------------------
    def assign_weightage(
        self,
        news_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, float]:
        """
        Use the LLM helper (openai_qualitative_analysis) to get sector relevance.
        Returns normalized weights for all sectors (sum == 1.0).
        """
        try:
            historical_context = ""
            if session_id:
                recent_traces = self.rtr.get_recent_traces(limit=3)
                if recent_traces:
                    historical_context = "\n\nRecent analysis context:\n"
                    for trace in recent_traces:
                        # trace.input_text may be long—truncate for the prompt
                        snippet = trace.input_text[:200].replace("\n", " ")
                        historical_context += f"- {trace.input_type}: {snippet}...\n"

            sector_descriptions = {
                "Real Estate": "Property development, REITs, construction, housing market",
                "Bond Interest Rates": "Government & corporate bonds, interest-rate-sensitive instruments",
                "IT": "Technology services, software, IT consulting, digital transformation",
                "Energy oil gas": "Oil & gas producers, utilities, renewable energy, energy infrastructure",
                "Silver Gold": "Precious metals, commodity hedges, gold/silver price drivers",
                "Foreign exchange": "Currency pairs, forex markets, trade & capital flows",
            }

            sector_info = "\n".join(
                [f"- {s}: {desc}" for s, desc in sector_descriptions.items()]
            )

            prompt = f"""
You are an expert financial analyst. Given the news text and short historical context, return ONLY a JSON object mapping sector names to relevance scores (0.0 - 1.0).

{historical_context}

Available Sectors:
{sector_info}

News/Query:
{news_text}

Return JSON like: {{"IT": 0.8, "Real Estate": 0.1, ...}}
Consider: direct mentions, indirect impacts, market-wide implications, and historical patterns. Think a lot about the news and the context and dont overkill if no impact then no impact but think if you can make a reasonable impact.
            """

            llm_result = openai_qualitative_analysis(prompt, api_key=openai_api_key)
            # openai_qualitative_analysis may return dict with different keys; try to extract the text
            text_candidate = ""
            if isinstance(llm_result, dict):
                # common keys used by wrappers
                for k in ("impact", "text", "result", "response"):
                    if k in llm_result and isinstance(llm_result[k], str):
                        text_candidate = llm_result[k]
                        break
                # if not found, try the first value that's a string
                if not text_candidate:
                    for v in llm_result.values():
                        if isinstance(v, str):
                            text_candidate = v
                            break
            elif isinstance(llm_result, str):
                text_candidate = llm_result

            weights_raw = self._extract_json_from_text(text_candidate)
            weights = self._normalize_weights(weights_raw, floor=0.01)
            return weights

        except Exception as e:
            print(f"[MasterAgent.assign_weightage] error: {e}")
            # fallback uniform weights
            return {s: 1.0 / len(SECTORS) for s in SECTORS}

    # ---------------------------
    # Analysis entry points
    # ---------------------------
    def analyze_news(
        self,
        news_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Orchestrates sector analyses for a news item, saves trace and returns structured result.
        """
        if not session_id:
            session_id = str(uuid.uuid4())

        weights = self.assign_weightage(
            news_text, openai_api_key=openai_api_key, session_id=session_id
        )

        sector_analyses: Dict[str, Any] = {}
        confidence_scores: Dict[str, float] = {}

        for sector, agent in self.sector_agents.items():
            w = float(weights.get(sector, 0.0))
            # skip very low weight sectors
            if w <= 0.02:
                continue

            try:
                # qualitative analysis should return a dict with keys like 'impact', 'confidence', 'predicted_price', 'sentiment_score'
                qual = agent.qualitative_analysis(
                    news_text, openai_api_key=openai_api_key, input_type="news"
                )
                # optionally call quantitative analysis if agent provides it - best-effort
                quant = {}
                try:
                    if hasattr(agent, "quantitative_analysis"):
                        quant = agent.quantitative_analysis()
                except Exception as _e:
                    # non-fatal; keep qualitative
                    print(
                        f"[MasterAgent] quantitative_analysis error for {sector}: {_e}"
                    )

                combined = {
                    "weight": w,
                    "qualitative": qual,
                    "quantitative": quant,
                }
                sector_analyses[sector] = combined
                # derive confidence
                conf = 0.5
                if isinstance(qual, dict):
                    conf = float(
                        qual.get("confidence", qual.get("confidence_score", 0.5))
                    )
                confidence_scores[sector] = max(0.0, min(conf, 1.0))
            except Exception as e:
                print(f"[MasterAgent] sector {sector} analysis error: {e}")
                sector_analyses[sector] = {"weight": w, "error": str(e)}
                confidence_scores[sector] = 0.1

        final_response = self._generate_final_response(
            input_text=news_text,
            sector_analyses=sector_analyses,
            weights=weights,
            confidence_scores=confidence_scores,
            input_type="news",
            openai_api_key=openai_api_key,
        )

        # Store analysis trace
        trace = AnalysisTrace(
            session_id=session_id,
            timestamp=datetime.utcnow().isoformat(),
            input_type="news",
            input_text=news_text,
            master_weights=weights,
            sector_analyses=sector_analyses,
            final_response=final_response,
            confidence_scores=confidence_scores,
        )
        trace_id = self.rtr.store_analysis_trace(trace)

        return {
            "session_id": session_id,
            "trace_id": trace_id,
            "analysis": sector_analyses,
            "final_response": final_response,
            "weights": weights,
            "confidence_scores": confidence_scores,
        }

    def analyze_query(
        self,
        query_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        For user queries, run a broader analysis (equal weights) and use recent chat as context.
        """
        if not session_id:
            session_id = str(uuid.uuid4())

        # chat history context (last few exchanges)
        chat_history = self.rtr.get_session_chat_history(session_id)
        historical_context = ""
        if chat_history:
            historical_context = "\n\nPrevious conversation:\n"
            for chat in chat_history[-3:]:
                q = chat.get("question", "")[:200].replace("\n", " ")
                a = chat.get("answer", "")[:200].replace("\n", " ")
                historical_context += f"Q: {q}\nA: {a}\n"

        weights = {s: 1.0 / len(SECTORS) for s in SECTORS}
        sector_analyses: Dict[str, Any] = {}
        confidence_scores: Dict[str, float] = {}

        for sector, agent in self.sector_agents.items():
            try:
                qual = agent.qualitative_analysis(
                    query_text, openai_api_key=openai_api_key, input_type="query"
                )
                quant = {}
                try:
                    if hasattr(agent, "quantitative_analysis"):
                        quant = agent.quantitative_analysis()
                except Exception as _e:
                    print(
                        f"[MasterAgent] quantitative_analysis error for {sector}: {_e}"
                    )

                sector_analyses[sector] = {
                    "weight": weights.get(sector, 0.0),
                    "qualitative": qual,
                    "quantitative": quant,
                }
                conf = 0.5
                if isinstance(qual, dict):
                    conf = float(
                        qual.get("confidence", qual.get("confidence_score", 0.5))
                    )
                confidence_scores[sector] = max(0.0, min(conf, 1.0))
            except Exception as e:
                print(f"[MasterAgent] analyze_query error for {sector}: {e}")
                sector_analyses[sector] = {
                    "weight": weights.get(sector, 0.0),
                    "error": str(e),
                }
                confidence_scores[sector] = 0.1

        final_response = self._generate_final_response(
            input_text=query_text,
            sector_analyses=sector_analyses,
            weights=weights,
            confidence_scores=confidence_scores,
            input_type="query",
            historical_context=historical_context,
            openai_api_key=openai_api_key,
        )

        trace = AnalysisTrace(
            session_id=session_id,
            timestamp=datetime.utcnow().isoformat(),
            input_type="query",
            input_text=query_text,
            master_weights=weights,
            sector_analyses=sector_analyses,
            final_response=final_response,
            confidence_scores=confidence_scores,
        )
        trace_id = self.rtr.store_analysis_trace(trace)

        return {
            "session_id": session_id,
            "trace_id": trace_id,
            "analysis": sector_analyses,
            "final_response": final_response,
            "weights": weights,
            "confidence_scores": confidence_scores,
        }

    # ---------------------------
    # Composition + LLM summarization
    # ---------------------------
    def _generate_final_response(
        self,
        input_text: str,
        sector_analyses: Dict[str, Any],
        weights: Dict[str, float],
        confidence_scores: Dict[str, float],
        input_type: str,
        historical_context: str = "",
        openai_api_key: Optional[str] = None,
    ) -> str:
        """
        Ask the LLM to synthesize sector analyses into a single final response.
        Returns the LLM's text (best-effort) or a fallback summary string.
        """
        try:
            # Build concise sector summaries
            sector_summaries = []
            for sector, data in sector_analyses.items():
                w = data.get("weight", 0.0)
                qual = data.get("qualitative", {})
                baseline_price = None
                news_impacted_price = None
                price_change_percent = None
                sentiment = "neutral"
                if isinstance(qual, dict):
                    baseline_price = qual.get("baseline_price", None)
                    news_impacted_price = qual.get("news_impacted_price", None)
                    price_change_percent = qual.get("price_change_percent", None)
                    sentiment = (
                        qual.get("sentiment_score", {}).get("direction", "neutral")
                        if qual.get("sentiment_score")
                        else qual.get("sentiment", "neutral")
                    )
                    impact = qual.get("impact", "")[:400]
                else:
                    impact = str(qual)[:400]

                price_info = ""
                if baseline_price is not None and news_impacted_price is not None:
                    price_info = f"- Baseline Price: {baseline_price:.2f}\n- News-Impacted Price: {news_impacted_price:.2f}"
                    if price_change_percent is not None:
                        price_info += f"\n- Price Change: {price_change_percent:+.2f}%"
                elif baseline_price is not None:
                    price_info = f"- Predicted Price: {baseline_price:.2f}"

                sector_summaries.append(
                    f"{sector} (weight={w:.2f}, conf={confidence_scores.get(sector, 0.5):.2f})\n- Impact: {impact}\n{price_info}\n- Sentiment: {sentiment}\n"
                )

            sectors_text = "\n\n".join(sector_summaries)

            prompt = f"""
You are a senior investment analyst. Synthesize the following sector analyses into a concise, actionable market briefing with:
1) One-paragraph executive summary
2) Top 3 actionable recommendations (bullet points)
3) Top 3 risks (bullet points)
4) Confidence and suggested monitoring steps

Context (input_type={input_type}):
{historical_context}

Original Input:
{input_text}

Sector Analyses:
{sectors_text}

Note: Baseline Price = predicted price if no news had come. News-Impacted Price = predicted price considering the news impact. Price Change shows the quantitative impact of the news.

Produce JSON with keys: 'summary' (string), 'recommendations' (list of strings), 'risks' (list of strings), 'confidence' (0-1 float), 'notes' (string).
Return only JSON.
            """.strip()

            result = openai_qualitative_analysis(prompt, api_key=openai_api_key)
            # attempt to get string
            text_candidate = ""
            if isinstance(result, dict):
                for k in ("impact", "text", "result", "response"):
                    if k in result and isinstance(result[k], str):
                        text_candidate = result[k]
                        break
                if not text_candidate:
                    # try flattening
                    for v in result.values():
                        if isinstance(v, str):
                            text_candidate = v
                            break
            elif isinstance(result, str):
                text_candidate = result

            # parse JSON
            try:
                parsed = json.loads(text_candidate)
                return json.dumps(parsed, ensure_ascii=False)
            except Exception:
                # try to extract JSON and parse
                parsed = self._extract_json_from_text(text_candidate)
                if parsed:
                    return json.dumps(parsed, ensure_ascii=False)
                # fallback: return raw text_candidate or small stitched summary
                fallback = " | ".join(
                    [s.split("\n", 1)[0] for s in sector_summaries[:5]]
                )
                return text_candidate or fallback

        except Exception as e:
            print(f"[MasterAgent._generate_final_response] error: {e}")
            # fallback combined human-readable summary
            small = []
            for sector, data in sector_analyses.items():
                kval = data.get("qualitative", {})
                impact = kval.get("impact", "") if isinstance(kval, dict) else str(kval)
                small.append(f"{sector}: {impact[:200]}")
            return " | ".join(small)

    # ---------------------------
    # Follow-up / defensive replies
    # ---------------------------
    def handle_follow_up(
        self, session_id: str, question: str, openai_api_key: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Use stored traces and chat history to defend or update previous analysis in response to a follow-up question.
        """
        try:
            traces = self.rtr.get_session_traces(session_id)
            if not traces:
                return {"error": "No previous analysis found for this session"}

            latest_trace = traces[0]  # assume traces are sorted by recency

            chat_history = self.rtr.get_session_chat_history(session_id)

            defensive_context = (
                f"Original Analysis Context:\n- Input Type: {latest_trace.input_type}\n"
                f"- Input Text (truncated): {latest_trace.input_text[:500]}\n"
                f"- Analysis Timestamp: {latest_trace.timestamp}\n\n"
                f"Sector Weights Used: {latest_trace.master_weights}\n\n"
                "Previous Analysis Results:\n"
            )

            for sector, analysis in (latest_trace.sector_analyses or {}).items():
                if isinstance(analysis, dict):
                    impact = ""
                    if "analysis" in analysis and isinstance(
                        analysis["analysis"], dict
                    ):
                        impact = analysis["analysis"].get("impact", "")[:300]
                    elif "qualitative" in analysis and isinstance(
                        analysis["qualitative"], dict
                    ):
                        impact = analysis["qualitative"].get("impact", "")[:300]
                    defensive_context += f"\n- {sector}: {impact}"

            prompt = f"""
You are defending your previous investment analysis. Use the defensive context below and the chat history to answer the follow-up question.

{defensive_context}

Chat History:
{self._format_chat_history(chat_history)}

Follow-up Question:
{question}

Please reference your previous analysis, use evidence, and be explicit about assumptions and limitations. Return a concise but thorough answer.
            """

            result = openai_qualitative_analysis(prompt, api_key=openai_api_key)
            answer = ""
            if isinstance(result, dict):
                for k in ("impact", "text", "response", "answer"):
                    if k in result and isinstance(result[k], str):
                        answer = result[k]
                        break
                if not answer:
                    # try first string value
                    for v in result.values():
                        if isinstance(v, str):
                            answer = v
                            break
            elif isinstance(result, str):
                answer = result

            if not answer:
                answer = "I reviewed the previous analysis and cannot produce a detailed defensive answer at this time."

            # store chat interaction
            try:
                self.rtr.store_chat_interaction(
                    session_id,
                    question,
                    answer,
                    getattr(latest_trace, "trace_id", None),
                )
            except Exception as e:
                print(f"[MasterAgent] error storing chat interaction: {e}")

            return {
                "session_id": session_id,
                "question": question,
                "answer": answer,
                "trace_id": getattr(latest_trace, "trace_id", None),
            }

        except Exception as e:
            return {"error": f"Error handling follow-up: {str(e)}"}

    def _format_chat_history(self, chat_history: List[Dict[str, Any]]) -> str:
        if not chat_history:
            return "No previous conversation."
        formatted = []
        for chat in chat_history[-5:]:
            q = chat.get("question", "")
            a = chat.get("answer", "")
            formatted.append(f"Q: {q}\nA: {a[:400]}")
        return "\n\n".join(formatted)

    # ---------------------------
    # Plain-text summary generation
    # ---------------------------
    def _generate_text_report(
        self,
        input_text: str,
        sector_analyses: Dict[str, Any],
        weights: Dict[str, float],
        input_type: str,
        *,
        openai_api_key: Optional[str] = None,
        synthesize_with_llm: bool = True,
    ) -> str:
        """
        Build a comprehensive, human-readable text report summarizing qualitative
        and quantitative insights across all sectors. Avoids additional LLM calls
        to guarantee a deterministic, detailed output.
        """
        lines: List[str] = []
        lines.append(f"Input Type: {input_type}")
        lines.append("Original Input:")
        lines.append(input_text.strip())
        lines.append("")
        lines.append("Overall Sector Weights (descending):")
        try:
            for sector, w in sorted(
                weights.items(), key=lambda kv: kv[1], reverse=True
            ):
                lines.append(f"- {sector}: {w:.2f}")
        except Exception:
            pass

        lines.append("")
        lines.append("Detailed Sector Analyses:")
        for sector, data in sorted(
            sector_analyses.items(), key=lambda kv: kv[1].get("weight", 0), reverse=True
        ):
            weight = float(data.get("weight", 0.0))
            qual = data.get("qualitative", {})
            if not isinstance(qual, dict):
                qual = {"impact": str(qual)}

            impact = str(qual.get("impact", "")).strip()
            confidence = float(
                qual.get("confidence", qual.get("confidence_score", 0.5))
            )
            sentiment_dict = (
                qual.get("sentiment_score", {})
                if isinstance(qual.get("sentiment_score", {}), dict)
                else {}
            )
            sentiment = sentiment_dict.get(
                "direction", qual.get("sentiment", "neutral")
            )

            baseline_price = qual.get(
                "baseline_price", qual.get("predicted_price", None)
            )
            news_impacted_price = qual.get("news_impacted_price", None)
            price_change_percent = qual.get("price_change_percent", None)

            tech = (
                qual.get("technical_indicators", {})
                if isinstance(qual.get("technical_indicators", {}), dict)
                else {}
            )

            lines.append("")
            lines.append(f"=== {sector} ===")
            lines.append(
                f"Weight: {weight:.2f} | Confidence: {max(0.0, min(1.0, confidence)):.2f} | Sentiment: {sentiment}"
            )

            # Quantitative block differs for news vs query
            if input_type == "news":
                if baseline_price is not None:
                    lines.append(
                        f"Technical Price Prediction (if no news): {baseline_price:.2f}"
                    )
                if news_impacted_price is not None:
                    lines.append(
                        f"News-Adjusted Price Prediction: {news_impacted_price:.2f}"
                    )
                if price_change_percent is not None:
                    lines.append(
                        f"Expected Price Impact from News: {price_change_percent:+.2f}%"
                    )
            else:
                if baseline_price is not None:
                    lines.append(f"Technical Price Prediction: {baseline_price:.2f}")

            # Key technical indicators (only a few highlights to keep readable)
            try:
                rsi = tech.get("rsi", None)
                macd = tech.get("macd", None)
                support = tech.get("support", None)
                resistance = tech.get("resistance", None)
                bb_pos = tech.get("bb_position", None)
                tech_parts: List[str] = []
                if rsi is not None:
                    tech_parts.append(f"RSI: {float(rsi):.1f}")
                if macd is not None:
                    tech_parts.append(f"MACD: {float(macd):.2f}")
                if support is not None:
                    tech_parts.append(f"Support: {float(support):.2f}")
                if resistance is not None:
                    tech_parts.append(f"Resistance: {float(resistance):.2f}")
                if bb_pos is not None:
                    tech_parts.append(f"BB Position: {float(bb_pos):.2f}")
                if tech_parts:
                    lines.append("Technical Highlights: " + "; ".join(tech_parts))
            except Exception:
                pass

            if impact:
                lines.append("Impact Summary:")
                lines.append(impact)

        base_report = "\n".join(lines)

        # Optional final LLM synthesis into a comprehensive long-form narrative (500+ words)
        if synthesize_with_llm and openai_api_key:
            try:
                synthesis_prompt = f"""
You are a senior investment analyst writing a comprehensive market research report. Create a detailed, professional analysis that is AT LEAST 500 words long.

Structure your report with these sections:
1. EXECUTIVE SUMMARY (3-4 paragraphs)
   - Key market implications and overall outlook
   - Primary sector impacts and cross-sector effects
   - Expected price movements and confidence levels

2. SECTOR-BY-SECTOR ANALYSIS (detailed subsections)
   - For each relevant sector, provide:
     * Current technical position and market sentiment
     * Specific price predictions (baseline vs news-impacted for news inputs)
     * Key catalysts and risk factors
     * Investment implications

3. TECHNICAL ANALYSIS SUMMARY
   - Overall market technical indicators
   - Support/resistance levels
   - Momentum and trend analysis

4. RISK ASSESSMENT
   - 5-7 key risks with detailed explanations
   - Downside scenarios and probability estimates

5. MONITORING & NEXT STEPS
   - Key metrics to watch
   - Timeline for expected developments
   - Recommended actions

Input Type: {input_type}
Original Input:
{input_text}

Structured Analysis Data:
{base_report}

Write a comprehensive, professional report that provides deep insights. Use all available quantitative and qualitative data. Be specific about price predictions, technical levels, and market implications.
""".strip()

                llm_out = openai_qualitative_analysis(
                    synthesis_prompt, api_key=openai_api_key
                )
                if isinstance(llm_out, dict):
                    for k in ("impact", "text", "response", "result"):
                        v = llm_out.get(k)
                        if isinstance(v, str) and v.strip():
                            return v.strip()
                elif isinstance(llm_out, str) and llm_out.strip():
                    return llm_out.strip()
            except Exception as _e:
                # If synthesis fails, fall back to base report
                pass

        return base_report

    def summarize_news(
        self,
        news_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> str:
        """
        Run analyze_news and return a single comprehensive text summary
        that includes qualitative and quantitative details across sectors.
        """
        analysis = self.analyze_news(
            news_text, openai_api_key=openai_api_key, session_id=session_id
        )
        return self._generate_text_report(
            input_text=news_text,
            sector_analyses=analysis.get("analysis", {}),
            weights=analysis.get("weights", {}),
            input_type="news",
            openai_api_key=openai_api_key,
        )

    def summarize_query(
        self,
        query_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> str:
        """
        Run analyze_query and return a single comprehensive text summary
        that includes qualitative and quantitative details across sectors.
        """
        analysis = self.analyze_query(
            query_text, openai_api_key=openai_api_key, session_id=session_id
        )
        return self._generate_text_report(
            input_text=query_text,
            sector_analyses=analysis.get("analysis", {}),
            weights=analysis.get("weights", {}),
            input_type="query",
            openai_api_key=openai_api_key,
        )
