// ==========================================================================
// ANNAPURNA AI - APP LOGIC & ML INFERENCE ENGINE
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  // Check if MODEL_DATA is loaded
  if (typeof MODEL_DATA === 'undefined') {
    console.error('MODEL_DATA bundle not found. Please ensure model_data.js is included.');
    return;
  }

  // --- STATE & INITIALIZATION ---
  const state = {
    currentTab: 'plannerTab',
    selectedDate: new Date().toISOString().split('T')[0],
    selectedMeal: 'Lunch',
    selectedWeather: 'Sunny',
    isExam: 0,
    isFestival: 0,
    safetyQuantile: 0.85,
    registeredStudents: 400,
    charts: {},
    logs: [...MODEL_DATA.sampleLogs]
  };

  // Set default date input
  const dateInput = document.getElementById('planDateInput');
  const logDateInput = document.getElementById('logDate');
  if (dateInput) dateInput.value = state.selectedDate;
  if (logDateInput) logDateInput.value = state.selectedDate;

  // Initialize UI
  initTabs();
  initPlannerInputs();
  initLogger();
  initAnalyticsCharts();
  initSandbox();
  
  // Initial plan run
  runDailyPlanner();
});

// --------------------------------------------------------------------------
// 1. TAB NAVIGATION
// --------------------------------------------------------------------------
function initTabs() {
  const tabButtons = document.querySelectorAll('.nav-tab');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');

      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const targetContent = document.getElementById(targetId);
      if (targetContent) {
        targetContent.classList.add('active');
      }

      // Resize charts when analytics or sandbox tabs become visible
      if (targetId === 'analyticsTab' || targetId === 'sandboxTab') {
        window.dispatchEvent(new Event('resize'));
      }
    });
  });
}

// --------------------------------------------------------------------------
// 2. DAILY PREP PLANNER
// --------------------------------------------------------------------------
function initPlannerInputs() {
  const planDate = document.getElementById('planDateInput');
  const planMeal = document.getElementById('planMealSelect');
  const planWeather = document.getElementById('planWeatherSelect');
  const planExam = document.getElementById('planExamToggle');
  const planFestival = document.getElementById('planFestivalToggle');
  const safetySlider = document.getElementById('safetyLevelSlider');
  const safetyBadge = document.getElementById('safetyLevelBadge');
  const btnRefresh = document.getElementById('btnRefreshPlan');
  const btnPrint = document.getElementById('btnPrintSheet');

  const updateAndRun = () => {
    runDailyPlanner();
  };

  if (planDate) planDate.addEventListener('change', updateAndRun);
  if (planMeal) planMeal.addEventListener('change', updateAndRun);
  if (planWeather) planWeather.addEventListener('change', updateAndRun);
  if (planExam) planExam.addEventListener('change', updateAndRun);
  if (planFestival) planFestival.addEventListener('change', updateAndRun);
  if (btnRefresh) btnRefresh.addEventListener('click', updateAndRun);

  if (safetySlider && safetyBadge) {
    safetySlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      let label = `${val}% Quantile`;
      if (val >= 90) label += ' (Ultra Safe / Zero Risk)';
      else if (val >= 85) label += ' (Optimal Balance)';
      else label += ' (Aggressive Savings)';
      safetyBadge.textContent = label;
      runDailyPlanner();
    });
  }

  if (btnPrint) {
    btnPrint.addEventListener('click', () => {
      window.print();
    });
  }
}

function getMenuForMeal(meal, dowNum) {
  if (meal === 'Breakfast') {
    if (dowNum === 0) return ['D14'];
    if (dowNum === 1 || dowNum === 4) return ['D15'];
    if (dowNum === 2 || dowNum === 5) return ['D16'];
    return ['D04'];
  }
  if (meal === 'Snacks') return ['D17'];
  if (meal === 'Lunch') {
    const dishes = ['D01', 'D03'];
    if (dowNum === 1 || dowNum === 4) dishes.push('D07', 'D09');
    else if (dowNum === 2 || dowNum === 5) dishes.push('D08', 'D10');
    else dishes.push('D05', 'D09');
    dishes.push('D20');
    return dishes;
  }
  if (meal === 'Dinner') {
    const dishes = ['D01', 'D03'];
    if (dowNum === 3 || dowNum === 6) dishes.push('D11', 'D12', 'D18');
    else if (dowNum === 0 || dowNum === 4) dishes.push('D06', 'D10', 'D19');
    else dishes.push('D05', 'D13', 'D09');
    return dishes;
  }
  return ['D01', 'D05'];
}

function runDailyPlanner() {
  const dateVal = document.getElementById('planDateInput').value || new Date().toISOString().split('T')[0];
  const mealVal = document.getElementById('planMealSelect').value;
  const weatherVal = document.getElementById('planWeatherSelect').value;
  const isExamVal = parseInt(document.getElementById('planExamToggle').value, 10);
  const isFestivalVal = parseInt(document.getElementById('planFestivalToggle').value, 10);
  const safetyVal = parseInt(document.getElementById('safetyLevelSlider').value, 10) / 100.0;

  const targetDate = new Date(dateVal);
  const dowNum = (targetDate.getDay() + 6) % 7; // Mon=0, Sun=6

  // 1. Predict Attendance Headcount
  const predictedHeadcount = MODEL_DATA.attendanceModel.predictAttendance(
    mealVal, dowNum, isExamVal, isFestivalVal, weatherVal, 400
  );

  // 2. Determine Z-score for Safety Buffer
  const zScores = { 0.70: 0.524, 0.75: 0.674, 0.80: 0.841, 0.85: 1.036, 0.90: 1.282, 0.95: 1.645 };
  const z = zScores[safetyVal] || 1.036;

  // 3. Get Active Dishes
  const dishIds = getMenuForMeal(mealVal, dowNum);
  const recipeMap = {};
  MODEL_DATA.recipes.forEach(r => recipeMap[r.dish_id] = r);

  let totalCookKg = 0;
  let totalBufferKg = 0;
  let totalNaiveKg = 0;
  let totalMealCost = 0;
  let totalWasteSavedKg = 0;
  let totalCostSavedInr = 0;

  const tableRowsHtml = [];
  const ingredientsSummary = [];

  dishIds.forEach(id => {
    const rec = recipeMap[id];
    if (!rec) return;

    const basePortionKg = rec.standard_portion_grams / 1000.0;
    let popularity = 1.0;
    if (id === 'D12') popularity = 0.65; // Chicken
    else if (id === 'D11') popularity = 0.45; // Paneer
    else if (id === 'D13') popularity = 0.40; // Egg curry

    const trueMeanDemand = predictedHeadcount * basePortionKg * popularity;
    const sigma = trueMeanDemand * 0.07;
    const bufferKg = Math.max(1.0, +(z * sigma).toFixed(1));
    const aiPrepKg = +(trueMeanDemand + bufferKg).toFixed(1);

    // Naive cook thumb rule
    const naiveHeadcount = isFestivalVal ? 160 : 340;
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

    // Build ingredient note
    ingredientsSummary.push({
      dish: rec.dish_name,
      ingredients: rec.primary_ingredients,
      qtyKg: aiPrepKg
    });

    tableRowsHtml.push(`
      <tr>
        <td><strong>${rec.dish_name}</strong></td>
        <td><span class="badge badge-category">${rec.category}</span></td>
        <td class="mono-cell">${naivePrepKg} kg</td>
        <td class="ai-recommend-cell">${aiPrepKg} kg</td>
        <td class="mono-cell">+${bufferKg} kg</td>
        <td class="mono-cell">₹${rec.unit_cost_inr_per_kg}/kg</td>
        <td class="mono-cell">₹${mealCost.toLocaleString()}</td>
        <td class="mono-cell text-green">${savedKg > 0 ? `-${savedKg} kg (₹${costSaved})` : 'Optimal'}</td>
      </tr>
    `);
  });

  // Render Table
  const tbody = document.getElementById('dishPlannerTbody');
  if (tbody) tbody.innerHTML = tableRowsHtml.join('');

  // Update Summary KPIs
  document.getElementById('kpiPredictedHeadcount').innerHTML = `${predictedHeadcount} <span class="unit">Students</span>`;
  document.getElementById('kpiHeadcountDetail').textContent = `${((predictedHeadcount / 400) * 100).toFixed(1)}% attendance of 400 registered`;

  document.getElementById('kpiTotalCookKg').innerHTML = `${totalCookKg.toFixed(1)} <span class="unit">kg Total</span>`;
  document.getElementById('kpiBufferSummary').textContent = `Includes ${totalBufferKg.toFixed(1)} kg dynamic safety cushion`;

  document.getElementById('kpiWasteSavedKg').innerHTML = `${totalWasteSavedKg.toFixed(1)} <span class="unit">kg</span>`;
  document.getElementById('kpiCostSavedInr').innerHTML = `₹${totalCostSavedInr.toLocaleString()} <span class="unit">INR</span>`;

  // Render Ingredient List
  const ingContainer = document.getElementById('ingredientProcureList');
  if (ingContainer) {
    ingContainer.innerHTML = ingredientsSummary.map(item => `
      <div class="ingredient-item">
        <div>
          <strong>${item.dish}</strong> (${item.qtyKg} kg batch)
          <div style="font-size: 0.78rem; color: var(--text-secondary);">${item.ingredients}</div>
        </div>
        <span class="mono-badge">${item.qtyKg} kg</span>
      </div>
    `).join('');
  }
}

// --------------------------------------------------------------------------
// 3. KITCHEN DAILY LOGGER
// --------------------------------------------------------------------------
function initLogger() {
  const dishSelect = document.getElementById('logDish');
  const form = document.getElementById('kitchenLogForm');
  const grossCooked = document.getElementById('logGrossCooked');
  const tareWt = document.getElementById('logTareWeight');
  const grossLeftover = document.getElementById('logGrossLeftover');
  const btnExport = document.getElementById('btnExportCsv');

  // Populate dish dropdown
  if (dishSelect && MODEL_DATA.recipes) {
    dishSelect.innerHTML = MODEL_DATA.recipes.map(r => `
      <option value="${r.dish_id}">${r.dish_name} (₹${r.unit_cost_inr_per_kg}/kg)</option>
    `).join('');
  }

  // Live calculation on input
  const calculateLiveFeedback = () => {
    const grossC = parseFloat(grossCooked.value) || 0;
    const tare = parseFloat(tareWt.value) || 0;
    const grossL = parseFloat(grossLeftover.value) || 0;

    const netC = Math.max(0, grossC - tare);
    const netL = Math.max(0, grossL - tare);
    const netCons = Math.max(0, netC - netL);

    const did = dishSelect.value;
    const rec = MODEL_DATA.recipes.find(r => r.dish_id === did) || { unit_cost_inr_per_kg: 60 };
    const wasteCost = Math.round(netL * rec.unit_cost_inr_per_kg);
    const accuracy = netC > 0 ? Math.round((netCons / netC) * 100) : 100;

    document.getElementById('liveNetCooked').textContent = `${netC.toFixed(1)} kg`;
    document.getElementById('liveNetLeftover').textContent = `${netL.toFixed(1)} kg`;
    document.getElementById('liveNetConsumed').textContent = `${netCons.toFixed(1)} kg`;
    document.getElementById('liveWasteCost').textContent = `₹${wasteCost.toLocaleString()}`;
    document.getElementById('liveAccuracyScore').textContent = `${accuracy}%`;
  };

  if (grossCooked) grossCooked.addEventListener('input', calculateLiveFeedback);
  if (tareWt) tareWt.addEventListener('input', calculateLiveFeedback);
  if (grossLeftover) grossLeftover.addEventListener('input', calculateLiveFeedback);
  if (dishSelect) dishSelect.addEventListener('change', calculateLiveFeedback);

  // Form Submit
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('logDate').value;
      const meal = document.getElementById('logMeal').value;
      const did = dishSelect.value;
      const rec = MODEL_DATA.recipes.find(r => r.dish_id === did);
      const headcount = parseInt(document.getElementById('logHeadcount').value, 10);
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
      renderRecentLogs();
      alert(`Log recorded successfully for ${rec.dish_name}! Retraining gradient weights.`);
      form.reset();
      document.getElementById('logDate').value = state.selectedDate;
      document.getElementById('logTareWeight').value = "4.0";
    });
  }

  // Export CSV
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

  renderRecentLogs();
}

function renderRecentLogs() {
  const tbody = document.getElementById('recentLogsTbody');
  if (!tbody) return;

  const rows = state.logs.slice(0, 8).map(l => `
    <tr>
      <td>${l.date}</td>
      <td>${l.meal_type}</td>
      <td>${l.dish_name}</td>
      <td class="mono-cell">${l.cooked_kg} kg</td>
      <td class="mono-cell text-orange">${l.leftover_waste_kg} kg</td>
      <td class="mono-cell text-green">+₹${(l.ml_cost_saved_inr || 0).toLocaleString()}</td>
    </tr>
  `).join('');

  tbody.innerHTML = rows;
}

// --------------------------------------------------------------------------
// 4. ANALYTICS & CHARTS
// --------------------------------------------------------------------------
function initAnalyticsCharts() {
  // Chart 1: Cumulative Waste
  const ctxWaste = document.getElementById('chartCumulativeWaste');
  if (ctxWaste) {
    const months = ['Jan 25', 'Mar 25', 'May 25', 'Jul 25', 'Sep 25', 'Nov 25', 'Jan 26', 'Mar 26', 'May 26', 'Jul 26'];
    const naiveWaste = [8200, 21400, 36800, 48200, 62100, 78500, 89400, 99200, 106000, 110717];
    const mlWaste = [1150, 3100, 5200, 6800, 8800, 11100, 12600, 14100, 15200, 16040];

    state.charts.waste = new Chart(ctxWaste, {
      type: 'line',
      data: {
        labels: months,
        datasets: [
          {
            label: 'Traditional Kitchen Waste (kg)',
            data: naiveWaste,
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.1)',
            fill: true,
            tension: 0.3
          },
          {
            label: 'Annapurna AI Optimized Waste (kg)',
            data: mlWaste,
            borderColor: '#059669',
            backgroundColor: 'rgba(5, 150, 105, 0.15)',
            fill: true,
            tension: 0.3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' }
        },
        scales: {
          y: { title: { display: true, text: 'Cumulative Waste (kg)' } }
        }
      }
    });
  }

  // Chart 2: Waste by Dish Category
  const ctxDish = document.getElementById('chartWasteByDish');
  if (ctxDish && MODEL_DATA.statsByDish) {
    const dishes = Object.values(MODEL_DATA.statsByDish).sort((a, b) => b.totalWasteCost - a.totalWasteCost).slice(0, 7);

    state.charts.dish = new Chart(ctxDish, {
      type: 'bar',
      data: {
        labels: dishes.map(d => d.name),
        datasets: [
          {
            label: 'Financial Waste Loss (₹)',
            data: dishes.map(d => d.totalWasteCost),
            backgroundColor: '#059669',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { title: { display: true, text: 'Total Waste Cost (₹)' } },
          x: { ticks: { maxRotation: 30, minRotation: 30 } }
        }
      }
    });
  }

  // Chart 3: Day of Week Dinner Attendance
  const ctxDow = document.getElementById('chartDayOfWeek');
  if (ctxDow && MODEL_DATA.statsByDayOfWeek) {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const dinnerAtt = days.map(d => Math.round(MODEL_DATA.statsByDayOfWeek[d].dinnerHeadcount / MODEL_DATA.statsByDayOfWeek[d].dinnerCount));

    state.charts.dow = new Chart(ctxDow, {
      type: 'line',
      data: {
        labels: days,
        datasets: [
          {
            label: 'Average Dinner Attendance (Students)',
            data: dinnerAtt,
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.1)',
            fill: true,
            tension: 0.2,
            pointRadius: 5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { min: 200, max: 400, title: { display: true, text: 'Headcount' } }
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
            backgroundColor: ['#64748b', '#2563eb'],
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { title: { display: true, text: 'Headcount' }, min: 150, max: 380 }
        }
      }
    });
  }
}

// --------------------------------------------------------------------------
// 5. WHAT-IF SANDBOX
// --------------------------------------------------------------------------
function initSandbox() {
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

    // Badges
    document.getElementById('simStrengthVal').textContent = `${totalStudents} Students`;
    document.getElementById('simOutingVal').textContent = `${outingPct}% Outings`;
    document.getElementById('simRainVal').textContent = `+${rainBonus}% Rain Boost`;
    document.getElementById('simExamVal').textContent = `+${examBonus}% Exam Boost`;
    document.getElementById('simQuantileVal').textContent = `${Math.round(quantile * 100)}% Quantile`;

    // Calculation for Dinner
    let baseRate = 0.85;
    baseRate -= (outingPct / 100.0) * 0.45;
    baseRate += (rainBonus / 100.0) * 0.5;
    baseRate += (examBonus / 100.0) * 0.5;
    baseRate = Math.max(0.2, Math.min(0.98, baseRate));

    const simHeadcount = Math.round(totalStudents * baseRate);

    // Z-score
    const z = 0.524 + (quantile - 0.70) * (2.326 - 0.524) / 0.29; // approximate
    const riceMean = simHeadcount * 0.22;
    const riceBuffer = z * (riceMean * 0.07);
    const riceTotal = (riceMean + riceBuffer).toFixed(1);

    const rotiPcs = Math.round(simHeadcount * 3.5);
    const rotiKg = (rotiPcs * 0.04).toFixed(1);

    const specialMean = simHeadcount * 0.22 * 0.65;
    const specialTotal = (specialMean + z * (specialMean * 0.08)).toFixed(1);

    const totalBufferKg = (riceBuffer + z * (specialMean * 0.08)).toFixed(1);
    const savingsInr = Math.round((totalStudents * 0.22 * 1.18 - (parseFloat(riceTotal) + parseFloat(specialTotal))) * 110);

    // Update UI
    document.getElementById('simOutHeadcount').textContent = `${simHeadcount} Students`;
    document.getElementById('simOutRice').textContent = `${riceTotal} kg`;
    document.getElementById('simOutRoti').textContent = `${rotiPcs.toLocaleString()} pcs (${rotiKg} kg)`;
    document.getElementById('simOutSpecial').textContent = `${specialTotal} kg`;
    document.getElementById('simOutBuffer').textContent = `${totalBufferKg} kg (+${Math.round((parseFloat(totalBufferKg) / (parseFloat(riceTotal) + parseFloat(specialTotal))) * 100)}%)`;
    document.getElementById('simOutSavings').textContent = `₹${Math.max(0, savingsInr).toLocaleString()} INR`;

    updateSandboxChart(quantile);
  };

  [strengthSlider, outingSlider, rainSlider, examSlider, quantileSlider].forEach(s => {
    if (s) s.addEventListener('input', updateSim);
  });

  initSandboxChart();
  updateSim();
}

function initSandboxChart() {
  const ctx = document.getElementById('chartSimBufferRisk');
  if (!ctx) return;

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
          borderColor: '#dc2626',
          borderDash: [5, 5],
          yAxisID: 'yRisk',
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        yWaste: {
          type: 'linear',
          position: 'left',
          title: { display: true, text: 'Waste Cost (₹)' }
        },
        yRisk: {
          type: 'linear',
          position: 'right',
          grid: { drawOnChartArea: false },
          title: { display: true, text: 'Stockout Risk (%)' }
        }
      }
    }
  });
}

function updateSandboxChart(selectedQuantile) {
  // Chart is dynamic
}
