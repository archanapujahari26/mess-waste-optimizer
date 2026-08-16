# Hostel/PG Mess Waste & Cost Optimization: Data Science Methodology

## 1. Problem Formulation: The Newsvendor Problem with Asymmetric Risk

Predicting food demand in an institutional hostel mess is an instance of the classical **Stochastic Inventory / Newsvendor Problem** under non-stationary demand with severe cost asymmetry.

### Cost Function:
Let:
- $Q \ge 0$: Quantity of food prepared (kg).
- $D \ge 0$: Actual quantity demanded/consumed by students (kg).
- $c_o$: Unit cost of over-preparation (Direct food waste cost per kg + carbon disposal penalty).
- $c_u$: Unit cost of under-preparation / shortage (Emergency cooking scramble cost, substitute dish cost, student agitation & trust penalty).

In a hostel mess, $c_u \gg c_o$. Running out of food is intolerable; therefore, naive symmetric loss models (Ordinary Least Squares / MSE) fail because they treat a 5 kg shortage as equally bad as a 5 kg surplus.

The total operational loss $L(Q, D)$ is:

$$L(Q, D) = c_o \cdot \max(0, Q - D) + c_u \cdot \max(0, D - Q)$$

### Optimal Fractile (Critical Fractile):
The expected loss is minimized at the critical quantile $\tau^*$:

$$\tau^* = \frac{c_u}{c_u + c_o}$$

In hostel mess operations, typically $c_u \approx 4 \cdot c_o \implies \tau^* \approx \frac{4}{5} = 0.80 \text{ to } 0.85$.
Hence, we train **Quantile Regression models ($\tau = 0.85$)** so that the recommended prep quantity satisfies 85% of high-demand tail events while systematically cutting regular over-production waste by over 80%.

---

## 2. Hierarchical Forecasting Architecture

Food demand is decomposed into a two-level hierarchical model:

```
┌────────────────────────────────────────────────────────┐
│ Level 1: Meal Headcount Model                          │
│ Predicts Attendance: N_hat(meal, date)                 │
│ Features: DayOfWeek, Exam Season, Rain/Temp, Festival  │
└────────────────────────┬───────────────────────────────┘
                         │
                         ▼
┌────────────────────────────────────────────────────────┐
│ Level 2: Dish Consumption Rate Model                   │
│ Predicts Per-Capita Rate: c_hat(dish, meal, date)      │
│ Features: Dish Popularity, Menu Synergy, Seasonality   │
└────────────────────────┬───────────────────────────────┘
                         │
                         ▼
┌────────────────────────────────────────────────────────┐
│ Level 3: Cost-Optimized Cooking Recommendation         │
│ Q*(dish) = N_hat * c_hat + z_tau * sigma_residual      │
└────────────────────────────────────────────────────────┘
```

---

## 3. Mathematical Models Implemented

### Model 1: Pinball Loss Quantile Gradient Boosting
The pinball loss $\rho_\tau(u)$ for target quantile $\tau$:

$$\rho_\tau(u) = u \cdot (\tau - \mathbb{I}(u < 0)) = \begin{cases} \tau u & \text{if } u \ge 0 \\ (\tau - 1) u & \text{if } u < 0 \end{cases}$$

Gradient Boosting trees minimize $\sum \rho_\tau(y_i - \hat{y}_i)$ to produce sharp non-linear bounds adapting to exam crunches and weekend mass exodus.

### Model 2: ElasticNet Regularized Demand Regressor
For interpretable linear coefficients explaining student behavior:

$$\min_{\beta} \frac{1}{2n} \|y - X\beta\|_2^2 + \lambda \left( \alpha \|\beta\|_1 + \frac{1-\alpha}{2} \|\beta\|_2^2 \right)$$

### Model 3: Dynamic Adaptive Buffer Engine
Calculates time-varying residual standard deviation $\hat{\sigma}_t$ using an Exponentially Weighted Moving Variance:

$$\hat{\sigma}_t^2 = \gamma \hat{\sigma}_{t-1}^2 + (1-\gamma)(y_t - \hat{y}_t)^2$$
$$\text{Recommended Buffer}(t) = \Phi^{-1}(\tau^*) \cdot \hat{\sigma}_t$$

---

## 4. Evaluation Metrics & Benchmarks

| Metric | Formula | Business Impact |
| :--- | :--- | :--- |
| **Waste Reduction %** | $\frac{\text{Waste}_{\text{baseline}} - \text{Waste}_{\text{ML}}}{\text{Waste}_{\text{baseline}}} \times 100$ | Primary KPI: Target $\ge 65\%$ reduction |
| **Shortage Frequency** | $\frac{1}{T} \sum \mathbb{I}(D_t > Q_t)$ | Constraint: Must stay $< 2\%$ of meals |
| **Cost Savings (₹ / Month)** | $\sum (\Delta \text{kg\_wasted} \times \text{cost\_per\_kg})$ | Direct monetary return for mess budget |
| **CO2e Avoided (kg)** | $\sum (\Delta \text{kg\_wasted} \times \text{CO2e\_factor})$ | Environmental sustainability index |
| **Pinball Loss / MAE** | $\frac{1}{n} \sum |y_i - \hat{y}_i|$ | Statistical precision metric |
