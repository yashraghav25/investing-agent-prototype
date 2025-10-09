import os
import pandas as pd
from typing import Dict, List

DATA_LAKE_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "../data_lake")
)
STRUCTURED_PATH = os.path.join(DATA_LAKE_PATH, "structured")
UNSTRUCTURED_PATH = os.path.join(DATA_LAKE_PATH, "unstructured")

SECTOR_FILES = {
    "Real Estate": {
        "structured": ["GODREJPROP.csv", "NIFTYREALTY.csv"],
        "unstructured": ["REAL_ESTATE_2025.txt"],
    },
    "Bond Interest Rates": {
        "structured": [],
        "unstructured": ["bond_interest_rates.txt"],
    },
    "IT": {
        "structured": [
            "TCS.csv",
            "INFY.csv",
            "HCLTECH.csv",
            "WIPRO.csv",
            "NIFTYIT.csv",
        ],
        "unstructured": ["IT.txt"],
    },
    "Energy oil gas": {
        "structured": [
            "ONGC.csv",
            "GAIL.csv",
            "NTPC.csv",
            "RELIANCE.csv",
            "NIFTYENERGY.csv",
        ],
        "unstructured": ["energy_oil_gas.txt"],
    },
    "Silver Gold": {
        "structured": ["SILVER.csv", "GOLD.csv"],
        "unstructured": ["silver_gold.txt"],
    },
    "Foreign exchange": {
        "structured": ["USDINR.csv", "EURINR.csv", "JPYINR.csv"],
        "unstructured": ["foreign_exchange.txt"],
    },
}


def load_structured(sector: str) -> Dict[str, pd.DataFrame]:
    """Load structured CSVs for a sector. Returns dict: {filename: DataFrame}"""
    dfs: Dict[str, pd.DataFrame] = {}
    for fname in SECTOR_FILES.get(sector, {}).get("structured", []):
        fpath = os.path.join(STRUCTURED_PATH, fname)
        if os.path.exists(fpath):
            try:
                # Skip the first row (header) and second row (ticker info)
                df = pd.read_csv(fpath, skiprows=2)
                # Rename columns to standard names
                if len(df.columns) >= 6:
                    df.columns = ["Date", "Close", "High", "Low", "Open", "Volume"]
                # Ensure numeric columns are properly typed
                numeric_cols = ["Close", "High", "Low", "Open", "Volume"]
                for col in numeric_cols:
                    if col in df.columns:
                        df[col] = pd.to_numeric(df[col], errors="coerce")
                dfs[fname] = df
            except Exception as e:
                print(f"[Warning] Error loading {fpath}: {e}")
        else:
            print(f"[Warning] Structured file missing: {fpath}")
    return dfs


def load_unstructured(sector: str) -> Dict[str, str]:
    """Load unstructured text files for a sector. Returns dict: {filename: text}"""
    texts: Dict[str, str] = {}
    for fname in SECTOR_FILES.get(sector, {}).get("unstructured", []):
        fpath = os.path.join(UNSTRUCTURED_PATH, fname)
        if os.path.exists(fpath):
            with open(fpath, "r", encoding="utf-8") as f:
                texts[fname] = f.read()
        else:
            print(f"[Warning] Unstructured file missing: {fpath}")
    return texts


def load_sector_data(sector: str) -> Dict[str, Dict]:
    return {
        "structured": load_structured(sector),  # dict of {filename: DataFrame}
        "unstructured": load_unstructured(sector),  # dict of {filename: text}
    }


if __name__ == "__main__":
    # Quick smoke test
    for sector in SECTOR_FILES.keys():
        data = load_sector_data(sector)
        print(f"\n{sector}")
        print(f"Structured: {list(data['structured'].keys())}")
        print(f"Unstructured: {list(data['unstructured'].keys())}")
