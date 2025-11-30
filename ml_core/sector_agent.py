# ml_core/sector_agent.py
from ml_core.loader import load_sector_data
from ml_core.predictors import (
    openai_qualitative_analysis,
    predict_price,
    predict_news_impact_price,
    confidence_score,
    get_market_sentiment_score,
)
from ml_core.vector_index import get_vector_index
import asyncio
from functools import partial


class SectorAgent:
    def __init__(self, sector_name: str):
        self.sector_name = sector_name
        self.data = load_sector_data(sector_name)

        # Define primary representative stock/asset for each sector
        self.sector_representatives = {
            "Real Estate": "DLF",
            "Bond Interest Rates": "NTPC",  # Using NTPC as bond proxy
            "IT": "TCS",
            "Energy oil gas": "RELIANCE",
            "Silver Gold": "GOLD",
            "Foreign exchange": "USDINR",
        }

        # Get the representative stock for this sector
        self.representative_stock = self.sector_representatives.get(sector_name, None)

    async def qualitative_analysis(
        self, news_text: str, openai_api_key: str = None, input_type: str = "news"
    ):
        """
        Enhanced analysis combining qualitative and quantitative insights.
        Uses TF-IDF retriever for RAG over unstructured sector docs and
        basic predictors for quantitative signals.

        Args:
            news_text: The input text (news or query)
            openai_api_key: OpenAI API key for LLM calls
            input_type: "news" or "query" - determines if news impact should be applied
        """
        # RAG context using TF-IDF vector index
        vector_index = get_vector_index()
        rag_results = vector_index.search(
            news_text, top_k=5, sector_filter=self.sector_name
        )
        context_chunks = [r.get("text", "") for r in rag_results]
        context = "\n---\n".join(context_chunks) if context_chunks else ""

        # Quantitative signals from specific representative stock/asset
        dfs = self.data.get("structured", {})
        baseline_price = 0.0
        news_impacted_price = 0.0
        conf = 0.5
        technical_indicators = {}
        sentiment_score = {"sentiment": 0.5, "strength": 0.5, "direction": "neutral"}
        analysis_stock = "N/A"

        if dfs and self.representative_stock:
            # Use the specific representative stock for this sector
            if self.representative_stock in dfs:
                analysis_stock = self.representative_stock
                first_df = dfs[self.representative_stock]
            else:
                # Fallback to first available if representative not found
                first_df_key = list(dfs.keys())[0]
                analysis_stock = first_df_key
                first_df = dfs[first_df_key]
        elif dfs:
            # Fallback if no representative defined
            first_df_key = list(dfs.keys())[0]
            analysis_stock = first_df_key
            first_df = dfs[first_df_key]

        # Process quantitative analysis if we have data
        if dfs and "first_df" in locals() and first_df is not None:
            try:
                if input_type == "news":
                    # For news: get both baseline and news-impacted prices
                    loop = asyncio.get_event_loop()
                    baseline_price, news_impacted_price, technical_indicators = (
                        await loop.run_in_executor(
                            None,
                            partial(
                                predict_news_impact_price,
                                first_df,
                                news_text,
                                self.sector_name,
                                openai_api_key,
                            ),
                        )
                    )
                else:
                    # For queries: get only baseline price (no news impact)
                    baseline_price, technical_indicators = predict_price(first_df)
                    news_impacted_price = baseline_price  # Same as baseline for queries

                conf = confidence_score(first_df, technical_indicators)
                sentiment_score = get_market_sentiment_score(technical_indicators)
            except Exception as e:
                print(
                    f"[SectorAgent] Error in quantitative analysis for {self.sector_name}: {e}"
                )
                # Keep default values
                pass

        # Guard against NaNs
        if baseline_price is None or (
            isinstance(baseline_price, float) and baseline_price != baseline_price
        ):
            baseline_price = 0.0
        if news_impacted_price is None or (
            isinstance(news_impacted_price, float)
            and news_impacted_price != news_impacted_price
        ):
            news_impacted_price = baseline_price
        if conf is None or (isinstance(conf, float) and conf != conf):
            conf = 0.5

        # Calculate price change due to news
        price_change_percent = 0.0
        if baseline_price > 0:
            price_change_percent = (
                (news_impacted_price - baseline_price) / baseline_price
            ) * 100

        # Build quantitative analysis section based on input type
        if input_type == "news":
            quantitative_section = f"""
		Quantitative Analysis (Based on {analysis_stock}):
		- Representative Stock/Asset: {analysis_stock}
		- Baseline Price (no news): {baseline_price:.2f}
		- News-Impacted Price: {news_impacted_price:.2f}
		- Price Change from News: {price_change_percent:+.2f}%
		- Confidence Score: {conf:.2f}
		- Market Sentiment: {sentiment_score['direction']} ({sentiment_score['sentiment']:.2f})
		- RSI: {technical_indicators.get('rsi', 50):.1f}
		- MACD: {technical_indicators.get('macd', 0):.2f}
		- Support: {technical_indicators.get('support', 0):.2f}
		- Resistance: {technical_indicators.get('resistance', 0):.2f}
		- News Impact Confidence: {technical_indicators.get('news_impact_confidence', 0.5):.2f}
            """
        else:
            quantitative_section = f"""
		Quantitative Analysis (Based on {analysis_stock}):
		- Representative Stock/Asset: {analysis_stock}
		- Predicted Price: {baseline_price:.2f}
		- Confidence Score: {conf:.2f}
		- Market Sentiment: {sentiment_score['direction']} ({sentiment_score['sentiment']:.2f})
		- RSI: {technical_indicators.get('rsi', 50):.1f}
		- MACD: {technical_indicators.get('macd', 0):.2f}
		- Support: {technical_indicators.get('support', 0):.2f}
		- Resistance: {technical_indicators.get('resistance', 0):.2f}
            """

        prompt = f"""
		You are a senior sector analyst writing a comprehensive market analysis . Create a detailed, professional report that is AT LEAST 500 words long.

		Sector: {self.sector_name}
		Representative Stock/Asset for Analysis: {analysis_stock}
		Input: {news_text}
		Input Type: {input_type}
        If input type is news than give whole analysis that what will change according to the input news text and when you are on  query then give insights. This is most impotant line of this prompt.

		Retrieved Market Context:
		{context}

{quantitative_section}

		Write a comprehensive analysis that includes:

		1. EXECUTIVE SUMMARY (2-3 paragraphs)
		   - Overall sector outlook and key implications
		   - Primary market drivers and their expected impact
		   - Summary of price predictions and confidence levels

		2. QUANTITATIVE ANALYSIS (Based on {analysis_stock})
		   - Detailed technical analysis with specific price levels for {analysis_stock}
		   - Market sentiment indicators (RSI, MACD, support/resistance) for {analysis_stock}
		   - Price predictions with clear explanation of methodology for {analysis_stock}
		   - Confidence assessment based on technical factors for {analysis_stock}

		3. QUALITATIVE ASSESSMENT
		   - Market context from retrieved information
		   - Key catalysts and their expected timeline
		   - Risk factors with potential impact assessment
		   - Cross-sector implications and second-order effects

		4. INVESTMENT IMPLICATIONS
		   - Specific recommendations with clear rationale
		   - Entry/exit strategies with price targets
		   - Risk management considerations
		   - Timeline expectations

		5. MONITORING & NEXT STEPS
		   - Key metrics to track
		   - Upcoming catalysts or events
		   - Scenario analysis and contingency plans

		Requirements:
		- Write AT LEAST 500 words
        - If input type is news than give whole analysis that what will change according to the input news text and when you are on  query then give insights. This is most important line of this prompt.
		- Be specific about price levels, percentages, and timeframes for {analysis_stock}
		- Combine quantitative data with qualitative insights seamlessly
		- Provide actionable investment advice based on {analysis_stock} analysis
		- Use professional financial analysis language
		- Reference specific technical indicators and their implications for {analysis_stock}
		- Clearly mention that quantitative analysis is based on {analysis_stock} as sector representative

		Return ONLY the comprehensive analysis text - no bullet points, no separate sections, just one flowing narrative.

		"""

        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(
            None, partial(openai_qualitative_analysis, prompt, openai_api_key)
        )

        # Extract the analysis text
        analysis_text = ""
        if isinstance(result, dict):
            for k in ("impact", "text", "response", "result"):
                if k in result and isinstance(result[k], str):
                    analysis_text = result[k]
                    break
        elif isinstance(result, str):
            analysis_text = result

        #         # If no analysis generated, create a fallback
        #         if not analysis_text or len(analysis_text.strip()) < 100:
        #             analysis_text = f"""
        # Sector Analysis: {self.sector_name}

        # Based on the current market conditions and available data, the {self.sector_name} sector shows {sentiment_score.get('direction', 'neutral')} sentiment with a confidence level of {conf:.2f}.

        # Technical indicators suggest {f'a baseline price prediction of {baseline_price:.2f}' if baseline_price else 'mixed technical signals'}{f' with a news-adjusted prediction of {news_impacted_price:.2f} representing a {price_change_percent:+.2f}% change' if input_type == 'news' and news_impacted_price and price_change_percent else ''}.

        # The RSI at {technical_indicators.get('rsi', 50):.1f} indicates {f'overbought conditions' if technical_indicators.get('rsi', 50) > 70 else f'oversold conditions' if technical_indicators.get('rsi', 50) < 30 else 'neutral momentum'}. Support and resistance levels are identified at {technical_indicators.get('support', 0):.2f} and {technical_indicators.get('resistance', 0):.2f} respectively.

        # Market context suggests {context[:200] if context else 'limited additional information available'}. Key considerations include {f'potential price volatility due to news impact' if input_type == 'news' else 'technical momentum factors'} and overall market sentiment trends.

        # Investment implications center around {f'taking advantage of news-driven price movements' if input_type == 'news' and price_change_percent else 'positioning based on technical levels'}. Risk management should focus on the identified support/resistance levels with appropriate stop-loss positioning.

        # Continued monitoring of technical indicators, market sentiment, and {f'news flow impact' if input_type == 'news' else 'sector-specific developments'} is recommended for optimal positioning.
        # """

        return analysis_text
