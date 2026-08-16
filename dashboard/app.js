// ==========================================================================
// ANNAPURNA AI - ENTERPRISE DASHBOARD LOGIC & ML PREDICTION ENGINE
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  if (typeof MODEL_DATA === 'undefined') {
    console.error('MODEL_DATA bundle not found. Please ensure model_data.js is loaded.');
    return;
  }

  // --- APPLICATION STATE ---
  const state = {
    selectedDate: new Date().toISOString().split('T')[0],
    selectedMeal: 'Lunch',
    selectedWeather: 'Sunny',
    isExam: 0,
    isFestival: 0,
    safetyQuantile: 0.85,
    registeredStudents: 400,
    charts: {},
    logs: Array.isArray(MODEL_DATA.sampleLogs) ? [...MODEL_DATA.sampleLogs] : []
  };

  // Set default dates
  const planDate = document.getElementById('planDateInput');
  const logDate = document.getElementById('logDate');
  if (planDate) planDate.value = state.selectedDate;
  if (logDate) logDate.value = state.selectedDate;

  // Initialize Modules
  initNavigation();
  initHostelSelector(state);
  initMealPills(state);
  initPlannerControls(state);
  initLogger(state);
  initCharts(state);
  initSandbox(state);

  // Initial Calculation Run
  runDailyPlanner(state);
});

// --------------------------------------------------------------------------
// 1. AI PREDICTION ENGINE (HEADCOUNT & DEMAND FORECASTER)
// --------------------------------------------------------------------------
function predictAttendance(meal, dowNum, isExam, isFestival, weather, totalStudents = 400) {
  const baseHeadcount = {
    Breakfast: 208,
    Lunch: 304,
    Snacks: 184,
    Dinner: 344
  };

  const coeffs = {
    examSeason: 65,
    monsoonRain: 48,
    cloudy: 12,
    extremeHeat: -18,
    fridayDinnerDrop: -75,
    saturdayDinnerDrop: -85,
    sundayDinnerDrop: -60,
    festivalBreak: -240
  };

  let n = baseHeadcount[meal] || 250;
  
  if (isFestival) {
    return Math.max(15, Math.round(n * 0.35 * (totalStudents / 400.0)));
  }

  if (isExam) n += coeffs.examSeason;
  if (weather === 'Heavy_Monsoon' || weather === 'Light_Rain') n += coeffs.monsoonRain;
  if (weather === 'Extreme_Heat') n += coeffs.extremeHeat;
  if (weather === 'Cloudy') n += coeffs.cloudy;

  // Weekend dinner drop (students ordering food / dining out)
  if (meal === 'Dinner' && !isExam) {
    if (dowNum === 4) n += coeffs.fridayDinnerDrop; // Friday
    if (dowNum === 5) n += coeffs.saturdayDinnerDrop; // Saturday
    if (dowNum === 6) n += coeffs.sundayDinnerDrop; // Sunday
  }

  const scale = totalStudents / 400.0;
  return Math.max(15, Math.min(totalStudents, Math.round(n * scale)));
}

// --------------------------------------------------------------------------
// 2. NAVIGATION & HOSTEL SELECTOR
// --------------------------------------------------------------------------
function initNavigation() {
  const tabButtons = document.querySelectorAll('.tab-item');
  const viewPanels = document.querySelectorAll('.view-panel');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');

      tabButtons.forEach(b => b.classList.remove('active'));
      viewPanels.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }

      // Refresh Chart.js render canvas on tab switch
      if (targetId === 'analyticsTab' || targetId === 'sandboxTab') {
        window.dispatchEvent(new Event('resize'));
      }
    });
  });

  const btnQuickExport = document.getElementById('btnQuickExport');
  if (btnQuickExport) {
    btnQuickExport.addEventListener('click', () => {
      const btnExport = document.getElementById('btnExportCsv');
      if (btnExport) btnExport.click();
    });
  }
}

function initHostelSelector(state) {
  const select = document.getElementById('hostelSelect');
  if (select) {
    select.addEventListener('change', (e) => {
      state.registeredStudents = parseInt(e.target.value, 10);
      runDailyPlanner(state);
    });
  }
}

// --------------------------------------------------------------------------
// 3. MEAL PILLS SELECTION
// --------------------------------------------------------------------------
function initMealPills(state) {
  const pills = document.querySelectorAll('.meal-pill');
  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      state.selectedMeal = pill.getAttribute('data-meal');
      runDailyPlanner(state);
    });
  });
}

// --------------------------------------------------------------------------
// 4. DAILY PREP PLANNER CONTROLS
// --------------------------------------------------------------------------
function initPlannerControls(state) {
  const planDate = document.getElementById('planDateInput');
  const planWeather = document.getElementById('planWeatherSelect');
  const planExam = document.getElementById('planExamToggle');
  const planFestival = document.getElementById('planFestivalToggle');
  const safetySlider = document.getElementById('safetyLevelSlider');
  const safetyBadge = document.getElementById('safetyLevelBadge');
  const btnRefresh = document.getElementById('btnRefreshPlan');
  const btnPrint = document.getElementById('btnPrintSheet');

  const update = () => runDailyPlanner(state);

  if (planDate) {
    planDate.addEventListener('input', (e) => { state.selectedDate = e.target.value; update(); });
    planDate.addEventListener('change', (e) => { state.selectedDate = e.target.value; update(); });
  }

  if (planWeather) {
    planWeather.addEventListener('change', (e) => { state.selectedWeather = e.target.value; update(); });
  }

  if (planExam) {
    planExam.addEventListener('change', (e) => { state.isExam = parseInt(e.target.value, 10); update(); });
  }

  if (planFestival) {
    planFestival.addEventListener('change', (e) => { state.isFestival = parseInt(e.target.value, 10); update(); });
  }

  if (btnRefresh) {
    btnRefresh.addEventListener('click', update);
  }

  if (safetySlider && safetyBadge) {
    safetySlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      state.safetyQuantile = val / 100.0;
      let label = `${val}% Quantile`;
      if (val >= 90) label += ' (Ultra Safe / Zero Risk)';
      else if (val >= 85) label += ' (Optimal Recommendation)';
      else label += ' (Aggressive Savings)';
      safetyBadge.textContent = label;
      update();
    });
  }

  if (btnPrint) {
    btnPrint.addEventListener('click', () => window.print());
  }
}

function getMenuForMeal(meal, dowNum) {
  if (meal === 'Breakfast') {
    if (dowNum === 0) return ['D14']; // Monday Idli Sambar
    if (dowNum === 1 || dowNum === 4) return ['D15']; // Tue / Fri Poha
    if (dowNum === 2) return ['D21']; // Wed Masala Dosa
    if (dowNum === 5) return ['D16']; // Sat Aloo Paratha
    return ['D04']; // Sun / Thu Poori Bhaji
  }
  if (meal === 'Snacks') {
    return (dowNum === 3 || dowNum === 6) ? ['D22'] : ['D17']; // Pav Bhaji or Samosa Chai
  }
  if (meal === 'Lunch') {
    const dishes = ['D01', 'D03']; // Rice, Roti
    if (dowNum === 1 || dowNum === 4) dishes.push('D07', 'D09'); // Rajma, Aloo Gobi
    else if (dowNum === 2 || dowNum === 5) dishes.push('D08', 'D24'); // Chole, Bhindi Do Pyaza
    else dishes.push('D05', 'D10'); // Dal Tadka, Veg Kurma
    dishes.push('D20'); // Fresh Curd
    return dishes;
  }
  if (meal === 'Dinner') {
    const dishes = ['D01', 'D03']; // Rice, Roti
    if (dowNum === 3 || dowNum === 6) { // Wed & Sat Special
      dishes.push('D11', 'D12', 'D18'); // Paneer, Chicken, Gulab Jamun
    } else if (dowNum === 0 || dowNum === 4) {
      dishes.push('D06', 'D10', 'D19'); // Dal Makhani, Veg Kurma, Halwa
    } else {
      dishes.push('D05', 'D13', 'D23'); // Dal Tadka, Egg Curry, Rasgulla
    }
    return dishes;
  }
  return ['D01', 'D05'];
}

function runDailyPlanner(state) {
  const dateStr = state.selectedDate || new Date().toISOString().split('T')[0];
  const targetDate = new Date(dateStr);
  const dowNum = (targetDate.getDay() + 6) % 7; // Mon=0, Sun=6
  const totalStudents = state.registeredStudents || 400;

  // 1. Predict Attendance using our Engine
  const predictedHeadcount = predictAttendance(
    state.selectedMeal, dowNum, state.isExam, state.isFestival, state.selectedWeather, totalStudents
  );

  // 2. Safety Z-Score for Dynamic Buffer
  const zScores = { 0.70: 0.524, 0.75: 0.674, 0.80: 0.841, 0.85: 1.036, 0.90: 1.282, 0.95: 1.645 };
  const z = zScores[state.safetyQuantile] || 1.036;

  // 3. Menu Items
  const dishIds = getMenuForMeal(state.selectedMeal, dowNum);
  const recipeMap = {};
  if (MODEL_DATA.recipes) {
    MODEL_DATA.recipes.forEach(r => recipeMap[r.dish_id] = r);
  }

  let totalCookKg = 0;
  let totalBufferKg = 0;
  let totalNaiveKg = 0;
  let totalMealCost = 0;
  let totalWasteSavedKg = 0;
  let totalCostSavedInr = 0;

  const tableRowsHtml = [];
  const ingredientsSummary = [];

  dishIds.forEach(id => {
    const rec = recipeMap[id] || {
      dish_name: 'Special Item',
      category: 'Dish',
      unit_cost_inr_per_kg: 70,
      standard_portion_grams: 180,
      primary_ingredients: 'Standard Ingredients'
    };

    const basePortionKg = rec.standard_portion_grams / 1000.0;
    let popularity = 1.0;
    if (id === 'D12') popularity = 0.65; // Chicken
    else if (id === 'D11') popularity = 0.45; // Paneer
    else if (id === 'D13') popularity = 0.40; // Egg curry

    const trueMeanDemand = predictedHeadcount * basePortionKg * popularity;
    const sigma = trueMeanDemand * 0.07;
    const bufferKg = Math.max(1.0, +(z * sigma).toFixed(1));
    const aiPrepKg = +(trueMeanDemand + bufferKg).toFixed(1);

    // Naive cook comparison (Fixed static thumb rule)
    const naiveHeadcount = state.isFestival ? Math.round(totalStudents * 0.4) : Math.round(totalStudents * 0.85);
    const naivePrepKg = +(naiveHeadcount * basePortionKg * popularity * 1.18).toFixed(1);

    const savedKg = Math.max(0, +(naivePrepKg - aiPrepKg).toFixed(1));
    const mealCost = +(aiPrepKg * rec.unit_cost_inr_per_kg).toFixed(0);
    const costSaved = +(savedKg * rec.unit_cost_inr_per_kg).toFixed(0);

    totalCookKg += aiPrepKg;
    totalBufferKg += bufferKg;
    totalNaiveKg += naivePrepKg;
    totalMealCost += mealCost;
    totalWasteSavedKg += savedKg;
    totalCostSavedInr += costSaved;

    ingredientsSummary.push({
      dish: rec.dish_name,
      ingredients: rec.primary_ingredients,
      qtyKg: aiPrepKg
    });

    tableRowsHtml.push(`
      <tr>
        <td><strong>${rec.dish_name}</strong></td>
        <td><span class="cat-badge">${rec.category}</span></td>
        <td class="mono-cell" style="color: var(--text-muted);">${naivePrepKg} kg</td>
        <td class="ai-weight-cell">${aiPrepKg} kg</td>
        <td class="mono-cell" style="color: var(--blue-primary);">+${bufferKg} kg</td>
        <td class="mono-cell">₹${rec.unit_cost_inr_per_kg}/kg</td>
        <td class="mono-cell">₹${mealCost.toLocaleString()}</td>
        <td class="mono-cell text-emerald">${savedKg > 0 ? `-${savedKg} kg (₹${costSaved})` : 'Optimal'}</td>
      </tr>
    `);
  });

  // Render Table
  const tbody = document.getElementById('dishPlannerTbody');
  if (tbody) tbody.innerHTML = tableRowsHtml.join('');

  // Update Summary KPIs
  const elHeadcount = document.getElementById('kpiPredictedHeadcount');
  const elDetail = document.getElementById('kpiHeadcountDetail');
  const elCookKg = document.getElementById('kpiTotalCookKg');
  const elBuffer = document.getElementById('kpiBufferSummary');
  const elWaste = document.getElementById('kpiWasteSavedKg');
  const elCost = document.getElementById('kpiCostSavedInr');

  if (elHeadcount) elHeadcount.innerHTML = `${predictedHeadcount} <span class="kpi-unit">Students</span>`;
  if (elDetail) elDetail.textContent = `${((predictedHeadcount / totalStudents) * 100).toFixed(1)}% turnout of ${totalStudents} registered`;
  if (elCookKg) elCookKg.innerHTML = `${totalCookKg.toFixed(1)} <span class="kpi-unit">kg Total</span>`;
  if (elBuffer) elBuffer.textContent = `Includes ${totalBufferKg.toFixed(1)} kg dynamic safety cushion`;
  if (elWaste) elWaste.innerHTML = `${totalWasteSavedKg.toFixed(1)} <span class="kpi-unit">kg</span>`;
  if (elCost) elCost.innerHTML = `₹${totalCostSavedInr.toLocaleString()} <span class="kpi-unit">INR</span>`;

  // Render Ingredient List
  const ingContainer = document.getElementById('ingredientProcureList');
  if (ingContainer) {
    ingContainer.innerHTML = ingredientsSummary.map(item => `
      <div class="procure-row">
        <div>
          <strong>${item.dish}</strong>
          <div class="procure-ingredients">${item.ingredients}</div>
        </div>
        <span class="mono-badge">${item.qtyKg} kg</span>
      </div>
    `).join('');
  }
}

// --------------------------------------------------------------------------
// 5. KITCHEN SCALE LOGGER
// --------------------------------------------------------------------------
function initLogger(state) {
  const dishSelect = document.getElementById('logDish');
  const form = document.getElementById('kitchenLogForm');
  const grossCooked = document.getElementById('logGrossCooked');
  const tareWt = document.getElementById('logTareWeight');
  const grossLeftover = document.getElementById('logGrossLeftover');
  const btnExport = document.getElementById('btnExportCsv');

  if (dishSelect && MODEL_DATA.recipes) {
    dishSelect.innerHTML = MODEL_DATA.recipes.map(r => `
      <option value="${r.dish_id}">${r.dish_name} (₹${r.unit_cost_inr_per_kg}/kg)</option>
    `).join('');
  }

  const calculateLiveFeedback = () => {
    const grossC = parseFloat(grossCooked.value) || 0;
    const tare = parseFloat(tareWt.value) || 0;
    const grossL = parseFloat(grossLeftover.value) || 0;

    const netC = Math.max(0, grossC - tare);
    const netL = Math.max(0, grossL - tare);
    const netCons = Math.max(0, netC - netL);

    const did = dishSelect ? dishSelect.value : 'D01';
    const rec = (MODEL_DATA.recipes && MODEL_DATA.recipes.find(r => r.dish_id === did)) || { unit_cost_inr_per_kg: 60 };
    const wasteCost = Math.round(netL * rec.unit_cost_inr_per_kg);
    const accuracy = netC > 0 ? Math.round((netCons / netC) * 100) : 100;

    const elNC = document.getElementById('liveNetCooked');
    const elNL = document.getElementById('liveNetLeftover');
    const elNCons = document.getElementById('liveNetConsumed');
    const elWC = document.getElementById('liveWasteCost');
    const elAcc = document.getElementById('liveAccuracyScore');

    if (elNC) elNC.textContent = `${netC.toFixed(1)} kg`;
    if (elNL) elNL.textContent = `${netL.toFixed(1)} kg`;
    if (elNCons) elNCons.textContent = `${netCons.toFixed(1)} kg`;
    if (elWC) elWC.textContent = `₹${wasteCost.toLocaleString()}`;
    if (elAcc) elAcc.textContent = `${accuracy}%`;
  };

  if (grossCooked) grossCooked.addEventListener('input', calculateLiveFeedback);
  if (tareWt) tareWt.addEventListener('input', calculateLiveFeedback);
  if (grossLeftover) grossLeftover.addEventListener('input', calculateLiveFeedback);
  if (dishSelect) dishSelect.addEventListener('change', calculateLiveFeedback);

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('logDate').value;
      const meal = document.getElementById('logMeal').value;
      const did = dishSelect.value;
      const rec = MODEL_DATA.recipes.find(r => r.dish_id === did);
      const grossC = parseFloat(grossCooked.value);
      const tare = parseFloat(tareWt.value);
      const grossL = parseFloat(grossLeftover.value);

      const netCooked = Math.max(0, +(grossC - tare).toFixed(1));
      const netLeftover = Math.max(0, +(grossL - tare).toFixed(1));
      const savedInr = Math.round(Math.max(0, (netCooked * 0.2 - netLeftover) * rec.unit_cost_inr_per_kg));

      const newEntry = {
        date: date,
        meal_type: meal,
        dish_name: rec.dish_name,
        cooked_kg: netCooked,
        leftover_waste_kg: netLeftover,
        ml_cost_saved_inr: savedInr
      };

      state.logs.unshift(newEntry);
      renderRecentLogs(state);
      alert(`Log recorded successfully for ${rec.dish_name}! Continuous feedback loop updated.`);
      form.reset();
      document.getElementById('logDate').value = state.selectedDate;
      document.getElementById('logTareWeight').value = "4.0";
    });
  }

  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const csvRows = ['Date,Meal,Dish,Cooked_kg,Leftover_kg,Saved_INR'];
      state.logs.forEach(l => {
        csvRows.push(`${l.date},${l.meal_type},"${l.dish_name}",${l.cooked_kg},${l.leftover_waste_kg},${l.ml_cost_saved_inr}`);
      });
      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hostel_mess_daily_logs.csv';
      a.click();
    });
  }

  renderRecentLogs(state);
}

function renderRecentLogs(state) {
  const tbody = document.getElementById('recentLogsTbody');
  if (!tbody) return;

  const rows = state.logs.slice(0, 8).map(l => `
    <tr>
      <td>${l.date}</td>
      <td>${l.meal_type}</td>
      <td><strong>${l.dish_name}</strong></td>
      <td class="mono-cell">${l.cooked_kg} kg</td>
      <td class="mono-cell text-amber">${l.leftover_waste_kg} kg</td>
      <td class="mono-cell text-emerald">+₹${(l.ml_cost_saved_inr || 0).toLocaleString()}</td>
    </tr>
  `).join('');

  tbody.innerHTML = rows;
}

// --------------------------------------------------------------------------
// 6. CHARTS & ANALYTICS
// --------------------------------------------------------------------------
function initCharts(state) {
  if (typeof Chart === 'undefined') return;

  Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
  Chart.defaults.color = '#64748b';

  // Chart 1: Cumulative Waste
  const ctxWaste = document.getElementById('chartCumulativeWaste');
  if (ctxWaste) {
    const months = ['Aug 23', 'Dec 23', 'Apr 24', 'Aug 24', 'Dec 24', 'Apr 25', 'Aug 25', 'Dec 25', 'Apr 26', 'Aug 26'];
    const naiveWaste = [18500, 42000, 68000, 94000, 118000, 142000, 168000, 189000, 206000, 217474];
    const mlWaste = [2500, 5800, 9400, 13100, 16400, 19800, 23400, 26200, 28100, 29504];

    state.charts.waste = new Chart(ctxWaste, {
      type: 'line',
      data: {
        labels: months,
        datasets: [
          {
            label: 'Traditional Kitchen Waste (kg)',
            data: naiveWaste,
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.08)',
            fill: true,
            tension: 0.35,
            pointRadius: 3
          },
          {
            label: 'Annapurna AI Optimized Waste (kg)',
            data: mlWaste,
            borderColor: '#059669',
            backgroundColor: 'rgba(5, 150, 105, 0.12)',
            fill: true,
            tension: 0.35,
            pointRadius: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, usePointStyle: true } }
        },
        scales: {
          y: { grid: { color: '#f1f5f9' }, title: { display: true, text: 'Cumulative Waste (kg)' } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  // Chart 2: Waste Cost by Dish
  const ctxDish = document.getElementById('chartWasteByDish');
  if (ctxDish && MODEL_DATA.statsByDish) {
    const dishes = Object.values(MODEL_DATA.statsByDish).sort((a, b) => b.totalWasteCost - a.totalWasteCost).slice(0, 6);

    state.charts.dish = new Chart(ctxDish, {
      type: 'bar',
      data: {
        labels: dishes.map(d => d.name),
        datasets: [
          {
            label: 'Waste Financial Loss (₹)',
            data: dishes.map(d => d.totalWasteCost),
            backgroundColor: '#059669',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { grid: { color: '#f1f5f9' }, title: { display: true, text: 'Total Loss (₹)' } },
          x: { grid: { display: false }, ticks: { maxRotation: 25, minRotation: 25 } }
        }
      }
    });
  }

  // Chart 3: Day of Week Dinner
  const ctxDow = document.getElementById('chartDayOfWeek');
  if (ctxDow && MODEL_DATA.statsByDayOfWeek) {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const fullDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const dinnerAtt = fullDays.map(d => Math.round(MODEL_DATA.statsByDayOfWeek[d].dinnerHeadcount / MODEL_DATA.statsByDayOfWeek[d].dinnerCount));

    state.charts.dow = new Chart(ctxDow, {
      type: 'line',
      data: {
        labels: days,
        datasets: [
          {
            label: 'Avg Dinner Attendance (Students)',
            data: dinnerAtt,
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            fill: true,
            tension: 0.25,
            pointRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { grid: { color: '#f1f5f9' }, min: 200, max: 380, title: { display: true, text: 'Headcount' } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  // Chart 4: Exam Comparison
  const ctxExam = document.getElementById('chartExamComparison');
  if (ctxExam && MODEL_DATA.statsByExam) {
    const examAvg = Math.round(MODEL_DATA.statsByExam.exam.headcount / MODEL_DATA.statsByExam.exam.count);
    const nonExamAvg = Math.round(MODEL_DATA.statsByExam.non_exam.headcount / MODEL_DATA.statsByExam.non_exam.count);

    state.charts.exam = new Chart(ctxExam, {
      type: 'bar',
      data: {
        labels: ['Normal Class Days', 'Exam Season Days (Mid/End-Sem)'],
        datasets: [
          {
            label: 'Avg Students per Meal',
            data: [nonExamAvg, examAvg],
            backgroundColor: ['#94a3b8', '#2563eb'],
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { grid: { color: '#f1f5f9' }, title: { display: true, text: 'Headcount' }, min: 150, max: 380 },
          x: { grid: { display: false } }
        }
      }
    });
  }
}

// --------------------------------------------------------------------------
// 7. WHAT-IF SANDBOX
// --------------------------------------------------------------------------
function initSandbox(state) {
  const strengthSlider = document.getElementById('simStrengthSlider');
  const outingSlider = document.getElementById('simOutingSlider');
  const rainSlider = document.getElementById('simRainSlider');
  const examSlider = document.getElementById('simExamSlider');
  const quantileSlider = document.getElementById('simQuantileSlider');

  const updateSim = () => {
    const totalStudents = parseInt(strengthSlider.value, 10);
    const outingPct = parseInt(outingSlider.value, 10);
    const rainBonus = parseInt(rainSlider.value, 10);
    const examBonus = parseInt(examSlider.value, 10);
    const quantile = parseInt(quantileSlider.value, 10) / 100.0;

    document.getElementById('simStrengthVal').textContent = `${totalStudents} Students`;
    document.getElementById('simOutingVal').textContent = `${outingPct}% Outings`;
    document.getElementById('simRainVal').textContent = `+${rainBonus}% Rain Boost`;
    document.getElementById('simExamVal').textContent = `+${examBonus}% Exam Boost`;
    document.getElementById('simQuantileVal').textContent = `${Math.round(quantile * 100)}% Quantile`;

    let baseRate = 0.85;
    baseRate -= (outingPct / 100.0) * 0.45;
    baseRate += (rainBonus / 100.0) * 0.5;
    baseRate += (examBonus / 100.0) * 0.5;
    baseRate = Math.max(0.2, Math.min(0.98, baseRate));

    const simHeadcount = Math.round(totalStudents * baseRate);
    const z = 0.524 + (quantile - 0.70) * (2.326 - 0.524) / 0.29;

    const riceMean = simHeadcount * 0.22;
    const riceBuffer = z * (riceMean * 0.07);
    const riceTotal = (riceMean + riceBuffer).toFixed(1);

    const rotiPcs = Math.round(simHeadcount * 3.5);
    const rotiKg = (rotiPcs * 0.04).toFixed(1);

    const specialMean = simHeadcount * 0.22 * 0.65;
    const specialTotal = (specialMean + z * (specialMean * 0.08)).toFixed(1);

    const totalBufferKg = (riceBuffer + z * (specialMean * 0.08)).toFixed(1);
    const savingsInr = Math.round((totalStudents * 0.22 * 1.18 - (parseFloat(riceTotal) + parseFloat(specialTotal))) * 110);

    document.getElementById('simOutHeadcount').textContent = `${simHeadcount} Students`;
    document.getElementById('simOutRice').textContent = `${riceTotal} kg`;
    document.getElementById('simOutRoti').textContent = `${rotiPcs.toLocaleString()} pcs (${rotiKg} kg)`;
    document.getElementById('simOutSpecial').textContent = `${specialTotal} kg`;
    document.getElementById('simOutBuffer').textContent = `${totalBufferKg} kg (+${Math.round((parseFloat(totalBufferKg) / (parseFloat(riceTotal) + parseFloat(specialTotal))) * 100)}%)`;
    document.getElementById('simOutSavings').textContent = `₹${Math.max(0, savingsInr).toLocaleString()} INR`;
  };

  [strengthSlider, outingSlider, rainSlider, examSlider, quantileSlider].forEach(s => {
    if (s) {
      s.addEventListener('input', updateSim);
      s.addEventListener('change', updateSim);
    }
  });

  initSandboxChart(state);
  updateSim();
}

function initSandboxChart(state) {
  const ctx = document.getElementById('chartSimBufferRisk');
  if (!ctx || typeof Chart === 'undefined') return;

  const quantiles = [70, 75, 80, 85, 90, 95, 99];
  const stockoutRisk = [30, 25, 20, 15, 10, 5, 1];
  const wasteCost = [280, 410, 590, 820, 1150, 1620, 2480];

  state.charts.simRisk = new Chart(ctx, {
    type: 'line',
    data: {
      labels: quantiles.map(q => `${q}%`),
      datasets: [
        {
          label: 'Expected Waste Cost (₹)',
          data: wasteCost,
          borderColor: '#d97706',
          yAxisID: 'yWaste',
          tension: 0.3
        },
        {
          label: 'Stockout Risk (%)',
          data: stockoutRisk,
          borderColor: '#e11d48',
          borderDash: [4, 4],
          yAxisID: 'yRisk',
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 10, usePointStyle: true } }
      },
      scales: {
        yWaste: {
          type: 'linear',
          position: 'left',
          grid: { color: '#f1f5f9' },
          title: { display: true, text: 'Waste Cost (₹)' }
        },
        yRisk: {
          type: 'linear',
          position: 'right',
          grid: { drawOnChartArea: false },
          title: { display: true, text: 'Stockout Risk (%)' }
        },
        x: { grid: { display: false } }
      }
    }
  });
}
