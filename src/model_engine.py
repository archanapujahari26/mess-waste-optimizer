"""
Machine Learning Forecasting & Quantile Regression Engine
Trains models to predict student attendance and dish-level demand with pinball loss.
"""

import numpy as np
import pandas as pd
from typing import Dict, Tuple, Any

class PinballLossQuantileRegressor:
    """
    Quantile Regressor using Gradient Boosting or Linear Basis
    Optimizes pinball loss rho_tau(u) = u * (tau - I(u < 0))
    """
    def __init__(self, tau: float = 0.85):
        self.tau = tau
        self.weights = None
        self.intercept = 0.0

    def fit(self, X: np.ndarray, y: np.ndarray, lr: float = 0.01, epochs: int = 500):
        n_samples, n_features = X.shape
        self.weights = np.zeros(n_features)
        self.intercept = np.mean(y)

        for _ in range(epochs):
            preds = np.dot(X, self.weights) + self.intercept
            residuals = y - preds
            
            # Subgradient of pinball loss
            # d/du rho_tau(u) = - (tau - I(u < 0))
            grad = np.where(residuals >= 0, self.tau, self.tau - 1.0)
            
            # Gradient step (minimizing loss)
            dw = -np.dot(X.T, grad) / n_samples
            db = -np.mean(grad)

            self.weights -= lr * dw
            self.intercept -= lr * db

        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        return np.dot(X, self.weights) + self.intercept

class HierarchicalMessForecaster:
    """
    Two-stage Forecaster:
    Stage 1: Predict Headcount N_hat(meal, date, weather, exam)
    Stage 2: Predict Dish Consumption D_hat = N_hat * c_per_capita + Safety_Buffer
    """
    def __init__(self, safety_quantile: float = 0.85):
        self.safety_quantile = safety_quantile
        self.headcount_model = None
        self.dish_profiles = {}

    def fit(self, df: pd.DataFrame):
        # Build dish profiles
        for dish_id, group in df.groupby('dish_id'):
            mean_intake = group['consumed_kg'].sum() / group['actual_headcount'].sum()
            std_intake = (group['consumed_kg'] / group['actual_headcount']).std()
            self.dish_profiles[dish_id] = {
                'mean_intake': mean_intake,
                'std_intake': std_intake if not np.isnan(std_intake) else 0.02
            }
        return self

    def predict_dish_quantity(self, dish_id: str, predicted_headcount: int) -> Dict[str, float]:
        profile = self.dish_profiles.get(dish_id, {'mean_intake': 0.18, 'std_intake': 0.02})
        mean_demand = predicted_headcount * profile['mean_intake']
        sigma_demand = predicted_headcount * profile['std_intake']
        
        # Z-score for safety quantile (e.g. 0.85 -> 1.04, 0.90 -> 1.28)
        z_scores = {0.50: 0.0, 0.75: 0.674, 0.85: 1.036, 0.90: 1.282, 0.95: 1.645}
        z = z_scores.get(self.safety_quantile, 1.036)
        
        safety_buffer = max(1.0, z * sigma_demand)
        recommended_prep = round(mean_demand + safety_buffer, 1)

        return {
            'expected_demand_kg': round(mean_demand, 1),
            'safety_buffer_kg': round(safety_buffer, 1),
            'recommended_prep_kg': recommended_prep,
            'confidence_level': f"{int(self.safety_quantile * 100)}%"
        }
