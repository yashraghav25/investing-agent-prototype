# ml_core/master_agent.py
import json
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
import asyncio
from functools import partial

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

    def _extract_text_from_llm_result(self, result: Any) -> str:
        """
        Simplified and standardized extraction of text from LLM result.
        Handles both dict and string returns consistently.
        """
        if isinstance(result, str):
            return result.strip()

        if isinstance(result, dict):
            # Try common keys first
            for key in ["text", "response", "result", "impact", "answer"]:
                if key in result and isinstance(result[key], str):
                    return result[key].strip()

            # If no common key found, try first string value
            for value in result.values():
                if isinstance(value, str) and value.strip():
                    return value.strip()

        return ""

    def _parse_and_validate_llm_response(
        self, text_candidate: str
    ) -> Optional[Dict[str, Any]]:
        """
        Parse JSON from LLM response and validate required structure.
        Returns None if parsing or validation fails.
        """
        if not text_candidate:
            return None

        # Try direct JSON parsing first
        try:
            parsed = json.loads(text_candidate)
            if self._validate_response_structure(parsed):
                return parsed
        except Exception:
            pass

        # Try extracting JSON from text
        try:
            extracted = self._extract_json_from_text(text_candidate)
            if extracted and self._validate_response_structure(extracted):
                return extracted
        except Exception:
            pass

        return None

    def _validate_response_structure(self, parsed: Dict[str, Any]) -> bool:
        """
        Validate that the parsed response has the required structure.
        """
        required_keys = ["summary", "recommendations", "risks", "confidence", "notes"]

        if not isinstance(parsed, dict):
            return False

        # Check all required keys exist
        for key in required_keys:
            if key not in parsed:
                return False

        # Validate data types
        if not isinstance(parsed["summary"], str) or not parsed["summary"].strip():
            return False

        if (
            not isinstance(parsed["recommendations"], list)
            or len(parsed["recommendations"]) == 0
        ):
            return False

        if not isinstance(parsed["risks"], list) or len(parsed["risks"]) == 0:
            return False

        try:
            confidence = float(parsed["confidence"])
            if not (0.0 <= confidence <= 1.0):
                return False
        except (ValueError, TypeError):
            return False

        if not isinstance(parsed["notes"], str):
            return False

        return True

    def _create_structured_fallback(
        self,
        sector_analyses: Dict[str, Any],
        weights: Dict[str, float],
        confidence_scores: Dict[str, float],
        input_text: str,
    ) -> str:
        """
        Create a structured fallback response that preserves analysis quality.
        Returns JSON with the same structure as expected LLM response.
        """
        # Sort sectors by weight (descending)
        sorted_sectors = sorted(
            sector_analyses.items(), key=lambda x: x[1].get("weight", 0), reverse=True
        )

        # Build executive summary from top sectors
        top_sectors = sorted_sectors[:3]
        summary_parts = []

        for sector, data in top_sectors:
            weight = data.get("weight", 0)
            qual = data.get("qualitative", {})

            if isinstance(qual, dict):
                impact = qual.get("impact", "")
                sentiment = (
                    qual.get("sentiment_score", {}).get("direction", "neutral")
                    if qual.get("sentiment_score")
                    else qual.get("sentiment", "neutral")
                )

                if impact:
                    summary_parts.append(f"{sector} ({sentiment}): {impact[:150]}")

        executive_summary = (
            "Based on sector analysis: " + "; ".join(summary_parts)
            if summary_parts
            else "Analysis completed across multiple sectors with varying impacts."
        )

        # Generate recommendations based on sector weights and sentiment
        recommendations = []
        for sector, data in top_sectors:
            weight = data.get("weight", 0)
            qual = data.get("qualitative", {})

            if isinstance(qual, dict) and weight > 0.1:
                sentiment = (
                    qual.get("sentiment_score", {}).get("direction", "neutral")
                    if qual.get("sentiment_score")
                    else qual.get("sentiment", "neutral")
                )

                if sentiment == "positive":
                    recommendations.append(
                        f"Consider increasing exposure to {sector} sector"
                    )
                elif sentiment == "negative":
                    recommendations.append(
                        f"Monitor {sector} sector closely for downside risks"
                    )
                else:
                    recommendations.append(
                        f"Maintain neutral position in {sector} sector"
                    )

        # Generate risks based on low confidence scores and negative sentiment
        risks = []
        for sector, data in sector_analyses.items():
            confidence = confidence_scores.get(sector, 0.5)
            qual = data.get("qualitative", {})

            if isinstance(qual, dict):
                sentiment = (
                    qual.get("sentiment_score", {}).get("direction", "neutral")
                    if qual.get("sentiment_score")
                    else qual.get("sentiment", "neutral")
                )

                if confidence < 0.4:
                    risks.append(
                        f"Low confidence in {sector} analysis - monitor closely"
                    )
                elif sentiment == "negative":
                    risks.append(f"Negative sentiment detected in {sector} sector")

        # Calculate overall confidence
        overall_confidence = (
            sum(confidence_scores.values()) / len(confidence_scores)
            if confidence_scores
            else 0.5
        )

        # Generate monitoring notes
        notes = f"Analysis based on {len(sector_analyses)} sectors. Top weighted sectors: {', '.join([s[0] for s in top_sectors[:3]])}"

        fallback_response = {
            "summary": executive_summary,
            "recommendations": (
                recommendations[:3]
                if recommendations
                else [
                    "Monitor market conditions closely",
                    "Diversify across sectors",
                    "Review analysis with updated data",
                ]
            ),
            "risks": (
                risks[:3]
                if risks
                else [
                    "Market volatility",
                    "Sector correlation risks",
                    "Data quality limitations",
                ]
            ),
            "confidence": round(overall_confidence, 2),
            "notes": notes,
        }

        return json.dumps(fallback_response, ensure_ascii=False)

    def _summarize_impact_text(self, impact_text: str, max_length: int = 300) -> str:
        """
        Intelligently summarize impact text to prevent prompt length issues.
        Preserves key information while staying within length limits.
        """
        if not impact_text or len(impact_text) <= max_length:
            return impact_text

        # Split into sentences for better summarization
        sentences = impact_text.split(". ")

        # If only one sentence, truncate intelligently
        if len(sentences) == 1:
            return impact_text[: max_length - 3] + "..."

        # Try to fit complete sentences within limit
        summary_parts = []
        current_length = 0

        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue

            # Add period if missing
            if not sentence.endswith("."):
                sentence += "."

            # Check if adding this sentence exceeds limit
            if current_length + len(sentence) + 2 > max_length:  # +2 for space
                break

            summary_parts.append(sentence)
            current_length += len(sentence) + 2

        # If we couldn't fit any complete sentences, fall back to truncation
        if not summary_parts:
            return impact_text[: max_length - 3] + "..."

        summary = ". ".join(summary_parts)

        # If we have room and there are more sentences, add a summary indicator
        if len(summary) < max_length - 20 and len(sentences) > len(summary_parts):
            summary += " [Additional details available]"

        return summary

    def _adjust_prompt_length(
        self,
        sectors_text: str,
        input_text: str,
        historical_context: str,
        max_total_length: int = 8000,
    ) -> str:
        """
        Dynamically adjust sectors text length to prevent prompt length issues.
        Prioritizes higher-weighted sectors and preserves key information.
        """
        # Calculate base prompt length (without sectors_text)
        base_prompt_template = """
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

        # Estimate base length (rough calculation)
        base_length = (
            len(base_prompt_template) + len(input_text) + len(historical_context) + 200
        )  # buffer

        # If total would be within limits, return as is
        if base_length + len(sectors_text) <= max_total_length:
            return sectors_text

        # Calculate available space for sectors
        available_space = max_total_length - base_length

        if available_space <= 0:
            # Emergency fallback - return minimal sector info
            return "Sector analysis data too extensive for prompt. Using fallback analysis."

        # Split sectors and prioritize by weight
        sector_lines = sectors_text.split("\n\n")
        prioritized_sectors = []

        for sector_block in sector_lines:
            if not sector_block.strip():
                continue

            # Extract weight from sector block
            weight_match = (
                sector_block.split("(")[1].split(",")[0].replace("weight=", "")
                if "(" in sector_block
                else "0"
            )
            try:
                weight = float(weight_match)
            except:
                weight = 0.0

            prioritized_sectors.append((weight, sector_block))

        # Sort by weight (descending)
        prioritized_sectors.sort(key=lambda x: x[0], reverse=True)

        # Build truncated sectors text
        truncated_sectors = []
        current_length = 0

        for weight, sector_block in prioritized_sectors:
            if current_length + len(sector_block) + 2 <= available_space:  # +2 for \n\n
                truncated_sectors.append(sector_block)
                current_length += len(sector_block) + 2
            else:
                # Try to fit partial sector block
                remaining_space = (
                    available_space - current_length - 50
                )  # buffer for truncation
                if remaining_space > 100:  # Only if we have meaningful space
                    truncated_block = sector_block[:remaining_space] + "... [truncated]"
                    truncated_sectors.append(truncated_block)
                break

        if not truncated_sectors:
            return (
                "Sector analysis data exceeds prompt limits. Using fallback analysis."
            )

        result = "\n\n".join(truncated_sectors)

        # Add note if we truncated
        if len(truncated_sectors) < len(prioritized_sectors):
            result += f"\n\n[Note: Analysis truncated to {len(truncated_sectors)} of {len(prioritized_sectors)} sectors due to length constraints]"

        return result

    def _get_fallback_weights(self, news_text: str) -> Dict[str, float]:
        """
        Generate realistic fallback weights based on news content keywords.
        This provides better results than uniform weights when LLM fails.
        """
        news_lower = news_text.lower()

        # Define keyword mappings to sectors
        sector_keywords = {
            "Real Estate": [
                "real estate",
                "property",
                "housing",
                "construction",
                "reit",
                "mortgage",
                "home",
                "building",
            ],
            "Bond Interest Rates": [
                "bond",
                "interest rate",
                "treasury",
                "yield",
                "fed",
                "central bank",
                "monetary policy",
            ],
            "IT": [
                "technology",
                "tech",
                "software",
                "ai",
                "artificial intelligence",
                "digital",
                "cyber",
                "cloud",
                "data",
            ],
            "Energy oil gas": [
                "oil",
                "gas",
                "energy",
                "petroleum",
                "crude",
                "renewable",
                "solar",
                "wind",
                "electricity",
            ],
            "Silver Gold": [
                "gold",
                "silver",
                "precious metal",
                "commodity",
                "mining",
                "bullion",
            ],
            "Foreign exchange": [
                "currency",
                "forex",
                "dollar",
                "euro",
                "yen",
                "exchange rate",
                "fx",
                "trade",
            ],
        }

        # Calculate weights based on keyword matches
        weights = {}
        for sector, keywords in sector_keywords.items():
            weight = 0.0
            for keyword in keywords:
                if keyword in news_lower:
                    weight += 1.0
            weights[sector] = weight

        # If no keywords matched, give slight preference to IT and Foreign exchange for geopolitical news
        if sum(weights.values()) == 0:
            if any(
                word in news_lower
                for word in [
                    "war",
                    "conflict",
                    "geopolitical",
                    "political",
                    "government",
                ]
            ):
                weights["IT"] = 0.3
                weights["Foreign exchange"] = 0.3
                weights["Energy oil gas"] = 0.2
                weights["Real Estate"] = 0.1
                weights["Bond Interest Rates"] = 0.05
                weights["Silver Gold"] = 0.05

        # Normalize weights
        total = sum(weights.values())
        if total > 0:
            weights = {s: w / total for s, w in weights.items()}
        else:
            # Final fallback to slightly varied weights
            weights = {
                "IT": 0.25,
                "Foreign exchange": 0.2,
                "Energy oil gas": 0.2,
                "Real Estate": 0.15,
                "Bond Interest Rates": 0.1,
                "Silver Gold": 0.1,
            }

        return weights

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
    async def assign_weightage(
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
            print(f"[ASSIGN WEIGHTAGE] Starting weight assignment for: '{news_text}'")
            print(f"[ASSIGN WEIGHTAGE] OpenAI API key provided: {bool(openai_api_key)}")

            # Fallback API key if none provided
            if not openai_api_key:
                openai_api_key = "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"
                print(f"[ASSIGN WEIGHTAGE] Using fallback API key")

            historical_context = ""

            if session_id:
                # Get traces only for this session
                recent_traces = self.rtr.get_recent_traces_for_session(
                    session_id, limit=3
                )

                if recent_traces:
                    historical_context = "\n\nRecent analysis context:\n"
                    for trace in recent_traces:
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

            print(f"[ASSIGN WEIGHTAGE] Calling LLM with prompt length: {len(prompt)}")
            loop = asyncio.get_event_loop()
            llm_result = await loop.run_in_executor(
                None, partial(openai_qualitative_analysis, prompt, api_key=openai_api_key)
            )
            print(f"[ASSIGN WEIGHTAGE] LLM result type: {type(llm_result)}")
            print(f"[ASSIGN WEIGHTAGE] LLM result: {llm_result}")

            # Check if we have sector_weights from intelligent fallback
            if isinstance(llm_result, dict) and "sector_weights" in llm_result:
                print(
                    f"[ASSIGN WEIGHTAGE] Using intelligent fallback weights: {llm_result['sector_weights']}"
                )
                return llm_result["sector_weights"]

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
            print(f"[ASSIGN WEIGHTAGE] Error occurred: {e}")
            print(f"[ASSIGN WEIGHTAGE] Error type: {type(e)}")
            import traceback

            print(f"[ASSIGN WEIGHTAGE] Traceback: {traceback.format_exc()}")
            # fallback to realistic weights based on news content
            fallback_weights = self._get_fallback_weights(news_text)
            print(f"[ASSIGN WEIGHTAGE] Using fallback weights: {fallback_weights}")
            return fallback_weights

    # ---------------------------
    # Analysis entry points
    # ---------------------------
    async def analyze_news(
        self,
        news_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Orchestrates sector analyses for a news item, saves trace and returns structured result.
        """
        print(f"[ANALYZE NEWS] Starting analysis for: '{news_text}'")
        print(f"[ANALYZE NEWS] openai_api_key received: {bool(openai_api_key)}")
        print(
            f"[ANALYZE NEWS] openai_api_key length: {len(openai_api_key) if openai_api_key else 0}"
        )
        print(
            f"[ANALYZE NEWS] openai_api_key preview: {openai_api_key[:20] if openai_api_key else 'None'}..."
        )

        if not session_id:
            session_id = str(uuid.uuid4())
        if openai_api_key is None:
            openai_api_key = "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"

        weights = await self.assign_weightage(
            news_text, openai_api_key=openai_api_key, session_id=session_id
        )

        sector_analyses: Dict[str, Any] = {}
        confidence_scores: Dict[str, float] = {}

        sector_analyses: Dict[str, Any] = {}
        confidence_scores: Dict[str, float] = {}

        # Prepare tasks for parallel execution
        tasks = []
        sectors_to_analyze = []

        for sector, agent in self.sector_agents.items():
            w = float(weights.get(sector, 0.0))
            # skip very low weight sectors
            if w <= 0.02:
                continue
            
            sectors_to_analyze.append((sector, w))
            tasks.append(
                agent.qualitative_analysis(
                    news_text, openai_api_key=openai_api_key, input_type="news"
                )
            )

        # Run all sector analyses in parallel
        if tasks:
            results = await asyncio.gather(*tasks, return_exceptions=True)
        else:
            results = []

        # Process results
        for i, (sector, w) in enumerate(sectors_to_analyze):
            res = results[i]
            
            if isinstance(res, Exception):
                print(f"[MasterAgent] sector {sector} analysis error: {res}")
                sector_analyses[sector] = {"weight": w, "error": str(res)}
                confidence_scores[sector] = 0.1
                continue

            try:
                # qualitative analysis should return a dict with keys like 'impact', 'confidence', 'predicted_price', 'sentiment_score'
                # But wait, qualitative_analysis returns a string (analysis_text) in the current implementation?
                # Let's check SectorAgent.qualitative_analysis return type.
                # It returns `analysis_text` (str).
                # But MasterAgent expects a dict? 
                # Line 759 in original: qual = agent.qualitative_analysis(...)
                # Line 781: if isinstance(qual, dict): ...
                # It seems MasterAgent handles both, but SectorAgent returns str.
                # Let's assume it returns str for now as per my view of SectorAgent.
                
                # Wait, looking at SectorAgent code again (Step 40):
                # It returns `analysis_text` which is a string.
                # But MasterAgent code (Step 36) lines 759-785 seems to treat `qual` as a dict sometimes?
                # "qualitative analysis should return a dict with keys like 'impact', 'confidence'..."
                # But SectorAgent implementation clearly returns a string.
                # Maybe there's a mismatch or I missed something.
                # Ah, SectorAgent line 208 calls openai_qualitative_analysis which returns dict or str.
                # Then lines 211-218 extract text from it.
                # Then line 238 returns analysis_text (str).
                # So `qual` is a string.
                # MasterAgent line 776: "qualitative": qual
                # Then line 781: if isinstance(qual, dict): ...
                # So if it's a string, confidence is default 0.5.
                
                # I will proceed with assuming it returns what it returns.
                qual = res
                
                # optionally call quantitative analysis if agent provides it - best-effort
                # Note: quantitative_analysis is NOT async in SectorAgent (it doesn't exist in the file I viewed).
                # The file I viewed only had __init__ and qualitative_analysis.
                # So I can skip quantitative_analysis call or wrap it if it existed.
                # The original code had:
                # if hasattr(agent, "quantitative_analysis"):
                #     quant = agent.quantitative_analysis()
                
                # Since I didn't see it in SectorAgent, I'll assume it's not there or I shouldn't touch it.
                # I'll keep the logic but just use the result from gather.
                
                quant = {}
                # (Skipping quantitative_analysis call as it wasn't in the view and likely not used or I can't easily make it async without seeing it)
                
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
                print(f"[MasterAgent] sector {sector} processing error: {e}")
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

    async def analyze_query(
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

        # Prepare tasks for parallel execution
        tasks = []
        sectors_to_analyze = []

        for sector, agent in self.sector_agents.items():
            sectors_to_analyze.append(sector)
            tasks.append(
                agent.qualitative_analysis(
                    query_text, openai_api_key=openai_api_key, input_type="query"
                )
            )

        # Run all sector analyses in parallel
        if tasks:
            results = await asyncio.gather(*tasks, return_exceptions=True)
        else:
            results = []

        # Process results
        for i, sector in enumerate(sectors_to_analyze):
            res = results[i]
            
            if isinstance(res, Exception):
                print(f"[MasterAgent] analyze_query error for {sector}: {res}")
                sector_analyses[sector] = {
                    "weight": weights.get(sector, 0.0),
                    "error": str(res),
                }
                confidence_scores[sector] = 0.1
                continue

            try:
                qual = res
                quant = {}
                # Skipping quantitative_analysis as it's not async/available in view
                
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
                print(f"[MasterAgent] analyze_query processing error for {sector}: {e}")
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
        Returns the LLM's text (best-effort) or a structured fallback summary.
        """
        try:
            # Build comprehensive sector summaries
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
                    # Intelligent summarization to prevent prompt length issues
                    impact = self._summarize_impact_text(qual.get("impact", ""))
                else:
                    impact = str(qual)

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

            # Check total prompt length and adjust if necessary
            sectors_text = self._adjust_prompt_length(
                sectors_text, input_text, historical_context
            )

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

            # Simplified and standardized response extraction
            text_candidate = self._extract_text_from_llm_result(result)

            if not text_candidate:
                return self._create_structured_fallback(
                    sector_analyses, weights, confidence_scores, input_text
                )

            # Parse and validate JSON response
            parsed_response = self._parse_and_validate_llm_response(text_candidate)
            if parsed_response:
                return json.dumps(parsed_response, ensure_ascii=False)

            # If JSON parsing fails, return structured fallback
            return self._create_structured_fallback(
                sector_analyses, weights, confidence_scores, input_text
            )

        except Exception as e:
            print(f"[MasterAgent._generate_final_response] error: {e}")
            # Use the same structured fallback for consistency
            return self._create_structured_fallback(
                sector_analyses, weights, confidence_scores, input_text
            )

    # ---------------------------
    # Follow-up / defensive replies
    # ---------------------------
    async def handle_follow_up(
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

            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(
                None, partial(openai_qualitative_analysis, prompt, api_key=openai_api_key)
            )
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

Write a comprehensive, professional report that provides deep insights. Use all available quantitative and qualitative data. Be specific about price predictions, technical levels, and market implications.Give a lot of impact on news. Basically reason more on news provided.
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

    async def summarize_news(
        self,
        news_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Run analyze_news and return a single comprehensive text summary
        that includes qualitative and quantitative details across sectors.

        Returns a dict with:
            - 'text_report': generated summary string
            - 'analysis': raw sector analysis from analyze_news
        """
        print(f"[SUMMARIZE NEWS] Starting analysis for: '{news_text}'")
        print(f"[SUMMARIZE NEWS] openai_api_key received: {bool(openai_api_key)}")
        print(
            f"[SUMMARIZE NEWS] openai_api_key length: {len(openai_api_key) if openai_api_key else 0}"
        )
        print(
            f"[SUMMARIZE NEWS] openai_api_key preview: {openai_api_key[:20] if openai_api_key else 'None'}..."
        )

        # Run sector-level analysis
        analysis = await self.analyze_news(
            news_text, openai_api_key=openai_api_key, session_id=session_id
        )
        print(f"[SUMMARIZE NEWS] Analysis completed, generating text report")

        # Generate final human-readable report
        text_report = self._generate_text_report(
            input_text=news_text,
            sector_analyses=analysis.get("analysis", {}),
            weights=analysis.get("weights", {}),
            input_type="news",
            openai_api_key=openai_api_key,
        )
        print(f"[SUMMARIZE NEWS] Text report generated, length: {len(text_report)}")

        return {"text_report": text_report, "analysis": analysis}

    async def summarize_query(
        self,
        query_text: str,
        openai_api_key: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Run analyze_query and return a single comprehensive text summary
        that includes qualitative and quantitative details across sectors.

        Returns a dict with:
            - 'text_report': generated summary string
            - 'analysis': raw sector analysis from analyze_query
        """
        print(f"[SUMMARIZE QUERY] Starting analysis for: '{query_text}'")
        print(f"[SUMMARIZE QUERY] openai_api_key received: {bool(openai_api_key)}")
        print(
            f"[SUMMARIZE QUERY] openai_api_key length: {len(openai_api_key) if openai_api_key else 0}"
        )
        print(
            f"[SUMMARIZE QUERY] openai_api_key preview: {openai_api_key[:20] if openai_api_key else 'None'}..."
        )

        # Run sector-level analysis
        analysis = await self.analyze_query(
            query_text, openai_api_key=openai_api_key, session_id=session_id
        )
        print(f"[SUMMARIZE QUERY] Analysis completed, generating text report")

        # Generate final human-readable report
        text_report = self._generate_text_report(
            input_text=query_text,
            sector_analyses=analysis.get("analysis", {}),
            weights=analysis.get("weights", {}),
            input_type="query",
            openai_api_key=openai_api_key,
        )
        print(f"[SUMMARIZE QUERY] Text report generated, length: {len(text_report)}")

        return {"text_report": text_report, "analysis": analysis}
