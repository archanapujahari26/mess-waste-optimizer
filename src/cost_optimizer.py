"""
Cost & Waste Optimization Engine
Solves the Newsvendor problem balancing food waste cost vs shortage penalty.
"""

import numpy as np
from typing import Dict, List

class KitchenCostOptimizer:
    """
    Evaluates asymmetric financial loss:
    Loss = Cost_Overprep * max(0, Q - D) + Cost_Shortage * max(0, D - Q)
    """
    def __init__(self, shortage_penalty_multiplier: float = 4.0):
        # In a hostel mess, running out of food costs ~4x more in brand/trust/crisis management
        self.shortage_mult = shortage_penalty_multiplier

    def evaluate_policy(self, actual_demands: np.ndarray, prepared_quantities: np.ndarray, unit_costs: np.ndarray) -> Dict[str, float]:
        overprep = np.maximum(0, prepared_quantities - actual_demands)
        shortages = np.maximum(0, actual_demands - prepared_quantities)

        waste_cost = np.sum(overprep * unit_costs)
        shortage_penalty = np.sum(shortages * unit_costs * self.shortage_mult)
        total_loss = waste_cost + shortage_penalty

        shortage_rate = np.mean(shortages > 0) * 100.0

        return {
            "total_waste_kg": float(np.sum(overprep)),
            "waste_cost_inr": float(waste_cost),
            "shortage_penalty_inr": float(shortage_penalty),
            "total_economic_loss_inr": float(total_loss),
            "shortage_frequency_pct": float(shortage_rate)
        }

    def compute_optimal_buffer_curve(self, mean_demand: float, sigma: float, unit_cost: float) -> List[Dict[str, float]]:
        """
        Generates risk-waste trade-off curve across quantiles 50% to 99%.
        """
        quantiles = [0.50, 0.60, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 0.99]
        z_scores = [0.0, 0.253, 0.524, 0.674, 0.841, 1.036, 1.282, 1.645, 2.326]

        curve = []
        for q, z in zip(quantiles, z_scores):
            buffer_kg = z * sigma
            prep_kg = mean_demand + buffer_kg
            expected_waste_kg = buffer_kg * 0.75
            waste_cost = expected_waste_kg * unit_cost
            stockout_risk_pct = (1.0 - q) * 100.0

            curve.append({
                "quantile": q,
                "service_level_pct": q * 100.0,
                "safety_buffer_kg": round(buffer_kg, 2),
                "prep_kg": round(prep_kg, 2),
                "expected_waste_cost_inr": round(waste_cost, 1),
                "stockout_risk_pct": round(stockout_risk_pct, 1)
            })

        return curve
