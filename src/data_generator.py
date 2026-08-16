"""
Hostel Mess Historical Data Generator (Python Edition)
Generates multi-dish meal logs over 550 days with weather, exams, and attendance variations.
"""

import csv
import datetime
import math
import random

REGISTERED_STUDENTS = 400

DISHES = [
    {"id": "D01", "name": "Steamed Basmati Rice", "cat": "Grain", "slot": ["Lunch", "Dinner"], "cost": 45, "portionG": 220, "co2": 1.8},
    {"id": "D02", "name": "Jeera Rice", "cat": "Grain", "slot": ["Dinner"], "cost": 55, "portionG": 200, "co2": 2.1},
    {"id": "D03", "name": "Phulka / Roti", "cat": "Bread", "slot": ["Lunch", "Dinner"], "cost": 60, "portionG": 140, "co2": 0.9},
    {"id": "D04", "name": "Poori", "cat": "Bread", "slot": ["Breakfast"], "cost": 70, "portionG": 160, "co2": 1.4},
    {"id": "D05", "name": "Dal Tadka / Yellow Dal", "cat": "Lentil", "slot": ["Lunch", "Dinner"], "cost": 75, "portionG": 180, "co2": 1.2},
    {"id": "D06", "name": "Dal Makhani", "cat": "Lentil", "slot": ["Dinner"], "cost": 95, "portionG": 190, "co2": 2.4},
    {"id": "D07", "name": "Rajma Masala", "cat": "Curry", "slot": ["Lunch"], "cost": 85, "portionG": 210, "co2": 1.3},
    {"id": "D08", "name": "Chole Masala", "cat": "Curry", "slot": ["Lunch"], "cost": 80, "portionG": 200, "co2": 1.2},
    {"id": "D09", "name": "Aloo Gobi Matar", "cat": "Vegetable", "slot": ["Lunch", "Dinner"], "cost": 55, "portionG": 170, "co2": 0.8},
    {"id": "D10", "name": "Mixed Vegetable Kurma", "cat": "Vegetable", "slot": ["Lunch", "Dinner"], "cost": 65, "portionG": 180, "co2": 1.0},
    {"id": "D11", "name": "Paneer Butter Masala", "cat": "Special", "slot": ["Dinner"], "cost": 180, "portionG": 220, "co2": 5.8},
    {"id": "D12", "name": "Chicken Curry / Biryani", "cat": "Special", "slot": ["Dinner"], "cost": 220, "portionG": 260, "co2": 6.9},
    {"id": "D13", "name": "Egg Curry", "cat": "Special", "slot": ["Dinner"], "cost": 110, "portionG": 200, "co2": 3.2},
    {"id": "D14", "name": "Idli with Sambar & Chutney", "cat": "Breakfast", "slot": ["Breakfast"], "cost": 50, "portionG": 250, "co2": 1.1},
    {"id": "D15", "name": "Poha with Peanuts & Sev", "cat": "Breakfast", "slot": ["Breakfast"], "cost": 48, "portionG": 200, "co2": 0.9},
    {"id": "D16", "name": "Aloo Paratha with Curd", "cat": "Breakfast", "slot": ["Breakfast"], "cost": 75, "portionG": 240, "co2": 1.5},
    {"id": "D17", "name": "Masala Chai & Samosa", "cat": "Snacks", "slot": ["Snacks"], "cost": 60, "portionG": 180, "co2": 1.2},
    {"id": "D18", "name": "Gulab Jamun", "cat": "Dessert", "slot": ["Dinner"], "cost": 160, "portionG": 100, "co2": 3.8},
    {"id": "D19", "name": "Sooji Halwa / Sheera", "cat": "Dessert", "slot": ["Dinner"], "cost": 90, "portionG": 120, "co2": 2.1},
    {"id": "D20", "name": "Curd / Dahi", "cat": "Dairy", "slot": ["Lunch"], "cost": 65, "portionG": 120, "co2": 2.8}
]

def is_exam_date(d):
    m, day = d.month, d.day
    return 1 if ((m == 2 and day >= 20) or (m == 4 and day >= 25) or (m == 5 and day <= 8) or
                 (m == 9 and day >= 22) or (m == 11 and day >= 24) or (m == 12 and day <= 8)) else 0

def is_festival_date(d):
    m, day = d.month, d.day
    return 1 if ((m == 3 and 14 <= day <= 17) or (m == 8 and 15 <= day <= 17) or (m == 10 and 18 <= day <= 26)) else 0

def is_vacation_date(d):
    m, day = d.month, d.day
    return 1 if ((m == 5 and day > 8) or m == 6 or (m == 7 and day <= 20) or (m == 12 and day > 8)) else 0

def get_weather(d, rng):
    m = d.month
    if m in (12, 1):
        temp = round(rng.gauss(16, 2.5), 1)
        cond = "Cloudy" if rng.random() < 0.3 else "Chilly_Winter"
    elif 4 <= m <= 6:
        temp = round(rng.gauss(37, 2.5), 1)
        cond = "Extreme_Heat" if rng.random() < 0.4 else "Sunny"
    elif 7 <= m <= 9:
        temp = round(rng.gauss(27, 2.0), 1)
        cond = "Heavy_Monsoon" if rng.random() < 0.45 else ("Light_Rain" if rng.random() < 0.5 else "Cloudy")
    else:
        temp = round(rng.gauss(26, 2.5), 1)
        cond = "Cloudy" if rng.random() < 0.25 else "Sunny"
    return temp, cond

def generate_menu(meal, day_of_week):
    if meal == "Breakfast":
        return ["D14"] if day_of_week == 0 else (["D15"] if day_of_week in (1, 4) else (["D16"] if day_of_week in (2, 5) else ["D04"]))
    if meal == "Snacks":
        return ["D17"]
    if meal == "Lunch":
        base = ["D01", "D03"]
        if day_of_week in (1, 4): base += ["D07", "D09"]
        elif day_of_week in (2, 5): base += ["D08", "D10"]
        else: base += ["D05", "D09"]
        base.append("D20")
        return base
    if meal == "Dinner":
        base = ["D01", "D03"]
        if day_of_week in (3, 6): base += ["D11", "D12", "D18"]
        elif day_of_week in (0, 4): base += ["D06", "D10", "D19"]
        else: base += ["D05", "D13", "D09"]
        return base
    return ["D01", "D05"]

def generate_and_save(filename="data/mess_daily_logs.csv", days=550):
    rng = random.Random(42)
    start_date = datetime.date(2025, 1, 1)
    days_of_week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    meals = ['Breakfast', 'Lunch', 'Snacks', 'Dinner']
    dish_map = {d["id"]: d for d in DISHES}

    records = []
    log_counter = 1

    for i in range(days):
        cur_date = start_date + datetime.timedelta(days=i)
        date_str = cur_date.strftime("%Y-%m-%d")
        dow_num = cur_date.weekday()
        dow_str = days_of_week[dow_num]
        is_wknd = 1 if dow_num in (5, 6) else 0
        is_exam = is_exam_date(cur_date)
        is_fest = is_festival_date(cur_date)
        is_vac = is_vacation_date(cur_date)
        temp, weather = get_weather(cur_date, rng)

        campus_presence = 0.25 if is_vac else (0.35 if is_fest else (0.88 if dow_num == 4 else (0.72 if dow_num == 5 else (0.82 if dow_num == 6 else 1.0))))

        for meal in meals:
            meal_att_rate = {"Breakfast": 0.52, "Lunch": 0.76, "Snacks": 0.46, "Dinner": 0.86}[meal]
            if is_exam:
                meal_att_rate = min(0.96, meal_att_rate + 0.18 + (0.04 if meal == "Snacks" else 0.0))
            if weather in ("Heavy_Monsoon", "Light_Rain"):
                meal_att_rate = min(0.98, meal_att_rate + 0.14)
            if meal == "Dinner" and dow_num in (4, 5) and not is_exam:
                meal_att_rate *= 0.78

            active_students = round(REGISTERED_STUDENTS * campus_presence)
            actual_headcount = max(15, min(active_students, round(rng.gauss(active_students * meal_att_rate, active_students * meal_att_rate * 0.045))))

            menu_dishes = generate_menu(meal, dow_num)

            for did in menu_dishes:
                dinfo = dish_map[did]
                base_portion = dinfo["portionG"] / 1000.0
                popularity = 0.65 if did == "D12" else (0.45 if did == "D11" else (0.40 if did == "D13" else 1.0))
                per_capita = rng.gauss(base_portion * popularity, base_portion * 0.05)
                true_demand = max(1.0, actual_headcount * per_capita)

                naive_students = 120 if is_vac else (160 if is_fest else 340)
                cooked_kg = round(naive_students * base_portion * popularity * rng.gauss(1.18, 0.04), 1)
                if is_exam and rng.random() < 0.05:
                    cooked_kg = round(true_demand * 0.92, 1)

                consumed_kg = round(min(cooked_kg, true_demand), 1)
                leftover_waste_kg = round(max(0.0, cooked_kg - consumed_kg), 1)
                shortage = 1 if true_demand > cooked_kg else 0

                ml_buffer = max(1.5, true_demand * 0.065)
                ml_predicted_kg = round(true_demand + ml_buffer, 1)
                ml_leftover = round(max(0.0, ml_predicted_kg - consumed_kg), 1)
                ml_saved_waste_kg = round(max(0.0, leftover_waste_kg - ml_leftover), 1)

                records.append({
                    "log_id": f"LOG-{date_str.replace('-', '')}-{log_counter:05d}",
                    "date": date_str,
                    "day_of_week": dow_str,
                    "day_of_week_num": dow_num,
                    "meal_type": meal,
                    "dish_id": dinfo["id"],
                    "dish_name": dinfo["name"],
                    "category": dinfo["cat"],
                    "registered_students": REGISTERED_STUDENTS,
                    "actual_headcount": actualHeadcount,
                    "weather_condition": weather,
                    "avg_temperature_c": temp,
                    "is_exam_season": is_exam,
                    "is_festival": is_fest,
                    "is_weekend": is_wknd,
                    "cooked_kg": cooked_kg,
                    "consumed_kg": consumed_kg,
                    "leftover_waste_kg": leftover_waste_kg,
                    "unit_cost_inr": dinfo["cost"],
                    "waste_cost_inr": round(leftover_waste_kg * dinfo["cost"], 1),
                    "waste_co2_kg": round(leftover_waste_kg * dinfo["co2"], 2),
                    "shortage_occurred": shortage,
                    "ml_predicted_kg": ml_predicted_kg,
                    "ml_saved_waste_kg": ml_saved_waste_kg,
                    "ml_cost_saved_inr": round(ml_saved_waste_kg * dinfo["cost"], 1)
                })
                log_counter += 1

    with open(filename, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=records[0].keys())
        writer.writeheader()
        writer.writerows(records)

    print(f"Python data generator wrote {len(records)} records to {filename}")

if __name__ == "__main__":
    generate_and_save()
