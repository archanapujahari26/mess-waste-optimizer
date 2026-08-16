# Mess Daily Logs Data Dictionary

| Column Name | Data Type | Units | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `log_id` | String | Unique ID | Primary identifier for the log record | `LOG-20250105-01` |
| `date` | Date (YYYY-MM-DD) | Date | Date of food preparation and service | `2025-01-05` |
| `day_of_week` | String | Day | Monday, Tuesday, ..., Sunday | `Sunday` |
| `day_of_week_num`| Integer | 0 to 6 | 0 = Monday, 6 = Sunday | `6` |
| `meal_type` | String | Categorical | `Breakfast`, `Lunch`, `Snacks`, `Dinner` | `Dinner` |
| `dish_id` | String | Foreign Key | Reference to `recipes_and_costs.csv` | `D11` |
| `dish_name` | String | Text | Common name of the served dish | `Paneer Butter Masala` |
| `category` | String | Categorical | `Grain`, `Bread`, `Lentil`, `Curry`, `Vegetable`, `Special`, `Dessert`, `Breakfast`, `Snacks`, `Dairy` | `Special` |
| `registered_students` | Integer | Count | Total active residents paying mess fees | `400` |
| `actual_headcount` | Integer | Count | Actual students attending the meal | `365` |
| `weather_condition`| String | Categorical | `Sunny`, `Cloudy`, `Light_Rain`, `Heavy_Monsoon`, `Extreme_Heat`, `Chilly_Winter` | `Heavy_Monsoon` |
| `avg_temperature_c`| Float | °Celsius | Daily average temperature | `24.5` |
| `is_exam_season` | Integer | Binary (0/1)| 1 if within Mid-Sem or End-Sem examination period | `1` |
| `is_festival` | Integer | Binary (0/1)| 1 if religious festival or national long weekend | `0` |
| `is_weekend` | Integer | Binary (0/1)| 1 if Saturday or Sunday | `1` |
| `semester_phase` | String | Categorical | `Start`, `Regular`, `Mid_Sem`, `Pre_Finals`, `End_Sem`, `Vacation` | `Mid_Sem` |
| `cooked_kg` | Float | Kilograms | Net weight of food cooked by kitchen | `82.5` |
| `consumed_kg` | Float | Kilograms | Net weight of food eaten by students & staff | `77.2` |
| `leftover_waste_kg`| Float | Kilograms | Unconsumed food remaining in pots / discarded | `5.3` |
| `unit_cost_inr` | Float | ₹ / kg | Unit preparation cost from recipe database | `180.0` |
| `waste_cost_inr` | Float | ₹ (INR) | Financial loss calculated as `leftover_waste_kg * unit_cost_inr` | `954.0` |
| `waste_co2_kg` | Float | kg CO2e | Greenhouse emissions as `leftover_waste_kg * co2_factor` | `30.74` |
| `shortage_occurred`| Integer | Binary (0/1)| 1 if kitchen ran out of food before meal ended | `0` |
| `ml_predicted_kg`| Float | Kilograms | Target recommended quantity produced by ML optimizer | `79.1` |
| `ml_saved_waste_kg`| Float | Kilograms | Potential waste prevented: `cooked_kg - ml_predicted_kg` | `3.4` |
| `ml_cost_saved_inr`| Float | ₹ (INR) | Potential money saved for hostel budget | `612.0` |
