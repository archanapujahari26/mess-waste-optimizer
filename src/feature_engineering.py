"""
Feature Engineering Pipeline for Hostel Mess Food Demand Forecasting
Processes raw daily logs, extracts cyclical temporal features, lag consumption, and weather interactions.
"""

import pandas as pd
import numpy as np

def create_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Transforms raw historical mess records into ML-ready feature matrices.
    """
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date'])
        df['day_of_week_num'] = df['date'].dt.dayofweek
        df['month'] = df['date'].dt.month
        df['day_of_month'] = df['date'].dt.day
        df['is_weekend'] = df['day_of_week_num'].apply(lambda x: 1 if x in (5, 6) else 0)

    # Cyclical day of week encodings (sin / cos)
    df['dow_sin'] = np.sin(2 * np.pi * df['day_of_week_num'] / 7.0)
    df['dow_cos'] = np.cos(2 * np.pi * df['day_of_week_num'] / 7.0)

    # Cyclical month encodings
    df['month_sin'] = np.sin(2 * np.pi * df['month'] / 12.0)
    df['month_cos'] = np.cos(2 * np.pi * df['month'] / 12.0)

    # Rain / Monsoon boolean flag
    df['is_rainy'] = df['weather_condition'].apply(lambda w: 1 if 'Rain' in str(w) or 'Monsoon' in str(w) else 0)

    # Interaction: Friday / Saturday Dinner drop
    df['is_weekend_dinner'] = ((df['day_of_week_num'].isin([4, 5])) & (df['meal_type'] == 'Dinner')).astype(int)

    # Exam crunch interaction with meal
    df['exam_snack_rush'] = ((df['is_exam_season'] == 1) & (df['meal_type'] == 'Snacks')).astype(int)

    # Categorical One-Hot Encodings
    categorical_cols = ['meal_type', 'weather_condition', 'category']
    df = pd.get_dummies(df, columns=[c for c in categorical_cols if c in df.columns], drop_first=True)

    return df

if __name__ == "__main__":
    try:
        data = pd.read_csv("data/mess_daily_logs.csv")
        feats = create_features(data)
        print(f"Feature matrix generated with shape: {feats.shape}")
    except Exception as e:
        print(f"Note: {e}")
