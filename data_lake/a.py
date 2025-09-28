import yfinance as yf
import pandas as pd
import os

ROOT = os.path.join(os.path.dirname(__file__), "..", "data_lake", "structured")
os.makedirs(ROOT, exist_ok=True)

# Tickers mapping: {filename: yfinance_ticker}
TICKERS = {
    "USDINR": "USDINR=X",
    "EURINR": "EURINR=X",
    "JPYINR": "JPYINR=X",
    "GOLD": "GC=F",
    "SILVER": "SI=F",
}

start = "2025-01-01"
end = "2025-09-30"

for name, ticker in TICKERS.items():
    print(f"Fetching {name} ({ticker})...")
    df = yf.download(ticker, start=start, end=end, interval="1d")
    df.reset_index(inplace=True)
    df.rename(
        columns={
            "Date": "date",
            "Open": "open",
            "High": "high",
            "Low": "low",
            "Close": "close",
            "Adj Close": "adj_close",
            "Volume": "volume",
        },
        inplace=True,
    )
    path = os.path.join(ROOT, f"{name}.csv")
    df.to_csv(path, index=False)
    print(f"Saved {path}, rows={len(df)}")
