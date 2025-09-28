# Flask/FastAPI server to expose ML endpoints
# from fastapi import FastAPI
# from pydantic import BaseModel
# from master_agent import analyze_news, analyze_query

# app = FastAPI()

# class Input(BaseModel):
#     text: str

# @app.post("/analyze/news")
# def analyze_news_api(data: Input):
#     return analyze_news(data.text)

# @app.post("/analyze/query")
# def analyze_query_api(data: Input):
#     return analyze_query(data.text)
