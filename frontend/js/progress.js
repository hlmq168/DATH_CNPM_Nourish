// ==========================================
// UC-09 - REVIEW NUTRITION PROGRESS
// Weekly summary and chart: GET /api/nutrition/progress?from&to
// Day detail: GET /api/food-records?date
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const summaryView = document.getElementById("summaryView");
const chartView = document.getElementById("chartView");
const detailView = document.getElementById("detailView");

const previousWeekButton = document.getElementById("previousWeekButton");
const nextWeekButton = document.getElementById("nextWeekButton");
const selectedWeekLabel = document.getElementById("selectedWeekLabel");
const selectedWeekDescription = document.getElementById("selectedWeekDescription");
const progressLoading = document.getElementById("progressLoading");
const progressError = document.getElementById("progressError");
const progressErrorText = document.getElementById("progressErrorText");
const retryButton = document.getElementById("retryButton");
const summaryContent = document.getElementById("summaryContent");

const goalScoreCard = document.getElementById("goalScoreCard");
const goalScore = document.getElementById("goalScore");
const goalScoreLabel = document.getElementById("goalScoreLabel");
const goalScoreNote = document.getElementById("goalScoreNote");
const weeklyAverage = document.getElementById("weeklyAverage");
const dailyList = document.getElementById("dailyList");
const viewChartButton = document.getElementById("viewChartButton");

const chartRange = document.getElementById("chartRange");
const chartRangeFull = document.getElementById("chartRangeFull");
const chartScale = document.getElementById("chartScale");
const chartBars = document.getElementById("chartBars");

const detailSubtitle = document.getElementById("detailSubtitle");
const detailDate = document.getElementById("detailDate");
const detailLoading = document.getElementById("detailLoading");
const detailContent = document.getElementById("detailContent");


// ==========================================
// PAGE STATE
// ==========================================

const WEEKS_TO_SHOW = 8;
const MEAL_ORDER = ["BREAKFAST", "LUNCH", "SNACK", "DINNER"];

let currentProgress = null;
let selectedWeekStart = null;
let currentWeekStart = null;

// ==========================================
// HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatNumber(value, digits = 0) {
    return (Number(value) || 0).toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits
    });
}

function toDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function parseDateKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
}

function startOfWeek(date) {
    const result = new Date(date);
    const day = result.getDay();
    result.setDate(result.getDate() + (day === 0 ? -6 : 1 - day));
    result.setHours(0, 0, 0, 0);
    return result;
}

function formatShort(date) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatRange(from, to, withYear = true) {
    const label = `${formatShort(from)} – ${formatShort(to)}`;
    return withYear ? `${label}, ${to.getFullYear()}` : label;
}

function weekdayShort(date) {
    return date.toLocaleDateString("en-US", { weekday: "short" });
}

function capitalize(value) {
    const text = String(value || "").toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
}


// ==========================================
// VIEW SWITCHING
// ==========================================

function showView(view) {
    [summaryView, chartView, detailView].forEach(section => {
        section.hidden = section !== view;
    });

    document.querySelector(".progress-content").scrollTop = 0;
}


// ==========================================
// WEEK SELECTOR
// ==========================================

// ==========================================
// WEEK SELECTOR
// ==========================================

function renderWeekNavigator() {
    currentWeekStart = startOfWeek(new Date());

    // Initially select the current week.
    selectedWeekStart = new Date(currentWeekStart);

    updateWeekNavigator();
}

function updateWeekNavigator() {
    const selectedWeekEnd = addDays(selectedWeekStart, 6);

    const isCurrentWeek =
        toDateKey(selectedWeekStart) === toDateKey(currentWeekStart);

    const earliestWeek = addDays(
        currentWeekStart,
        -7 * (WEEKS_TO_SHOW - 1)
    );

    selectedWeekLabel.textContent = isCurrentWeek
        ? `This week · ${formatRange(selectedWeekStart, selectedWeekEnd)}`
        : formatRange(selectedWeekStart, selectedWeekEnd);

    selectedWeekDescription.textContent = isCurrentWeek
        ? "Current week"
        : "Weekly nutrition summary";

    // Previous means moving to an older week.
    previousWeekButton.disabled =
        selectedWeekStart <= earliestWeek;

    // Next means moving toward the current week.
    nextWeekButton.disabled = isCurrentWeek;
}

function changeSelectedWeek(weekOffset) {
    const nextWeek = addDays(selectedWeekStart, weekOffset * 7);

    const earliestWeek = addDays(
        currentWeekStart,
        -7 * (WEEKS_TO_SHOW - 1)
    );

    // Prevent navigation outside the available 8-week range.
    if (nextWeek < earliestWeek || nextWeek > currentWeekStart) {
        return;
    }

    selectedWeekStart = nextWeek;

    updateWeekNavigator();
    loadProgress();
}

function getSelectedWeek() {
    const from = new Date(selectedWeekStart);
    const to = addDays(from, 6);

    return { from, to };
}

// ==========================================
// GOAL SCORE
// ==========================================

/**
 * "Goals reached" = how close the weekly averages are to the four targets,
 * averaged: a nutrient exactly on target scores 100%, and both shortfalls and
 * excess lower the score (e.g. 90% or 110% of a target both score 90%).
 */
function calculateGoalScore(summary) {
    const percentages = [
        summary.caloriePercentage,
        summary.proteinPercentage,
        summary.carbohydratePercentage,
        summary.fatPercentage
    ]
        .filter(value => value !== null && value !== undefined && Number.isFinite(Number(value)))
        .map(Number);

    if (percentages.length === 0) {
        return null;
    }

    // Average the actual intake percentages.
    // This allows the overall score to exceed 100%.
    return percentages.reduce((sum, value) => sum + value, 0)
        / percentages.length;
}


// ==========================================
// RENDER SUMMARY
// ==========================================

function createAverageItem(label, value, goal, unit, className) {
    const average = Number(value) || 0;
    const target = Number(goal) || 0;

    const isOverGoal = target > 0 && average > target;

    const percentage = target > 0
        ? Math.min(100, (average / target) * 100)
        : 0;
    const excessPercentage = isOverGoal
        ? ((average - target) / target) * 100
        : 0;

    const goalText = target > 0
        ? ` / ${formatNumber(target)} ${unit}`
        : ` ${unit}`;
    const excessText = isOverGoal
        ? `<span class="average-item-excess">Exceeds goal by ${formatNumber(excessPercentage, 1)}%</span>`
        : "";

    return `
        <div class="average-item">
            <div class="average-item-header">
                <span>${label}</span>

                <span class="average-item-value">
                    <strong class="average-item-intake ${isOverGoal ? "over-goal" : ""}">
                        ${formatNumber(average, 1)}
                    </strong>${goalText}
                    ${excessText}
                </span>
            </div>

            <div class="progress-track">
                <div
                    class="progress-fill ${className}"
                    style="width: ${percentage}%"
                ></div>
            </div>
        </div>
    `;
}

function renderSummary(progress) {
    const summary = progress.summary;
    const goal = progress.currentGoal || {};

    const score = calculateGoalScore(summary);

    const exceededGoal = [
        [summary.averageCalories, goal.dailyCalories],
        [summary.averageProteinGrams, goal.proteinGrams],
        [summary.averageCarbohydrateGrams, goal.carbohydrateGrams],
        [summary.averageFatGrams, goal.fatGrams]
    ].some(([average, target]) =>
        Number(target) > 0 && Number(average) > Number(target)
    );

    if (score === null) {
        goalScoreCard.classList.add("muted");
        goalScore.textContent = "–";
        goalScoreLabel.textContent = progress.currentGoal
            ? "No meals recorded this week"
            : "Set your nutrition goals to track progress";
        goalScoreNote.textContent = "";
    } else {
        goalScoreCard.classList.remove("muted");

        goalScore.textContent = `${formatNumber(score, 2)}%`;

        goalScoreLabel.textContent = score > 100
            ? `Overall goal exceeded by ${formatNumber(score - 100, 2)}%`
            : "of your goals reached";

        goalScoreNote.textContent =
            `Based on ${summary.daysLogged} logged day${summary.daysLogged === 1 ? "" : "s"}; ` +
            "days without records are not counted.";
    }

    weeklyAverage.innerHTML = [
        createAverageItem("Calories", summary.averageCalories, Number(goal.dailyCalories) || 0, "kcal", "calories"),
        createAverageItem("Protein", summary.averageProteinGrams, Number(goal.proteinGrams) || 0, "g", "protein"),
        createAverageItem("Carbohydrate", summary.averageCarbohydrateGrams, Number(goal.carbohydrateGrams) || 0, "g", "carbs"),
        createAverageItem("Fat", summary.averageFatGrams, Number(goal.fatGrams) || 0, "g", "fat")
    ].join("");

    dailyList.innerHTML = progress.dailyProgress.map(day => {
        const date = parseDateKey(day.date);
        const hasRecords = day.recordCount > 0;

        return `
            <button type="button" class="daily-row ${hasRecords ? "" : "empty"}" data-date="${escapeHTML(day.date)}">
                <span>
                    ${escapeHTML(weekdayShort(date))}
                    <small>${escapeHTML(formatShort(date))}</small>
                </span>
                <span class="daily-value">
                    ${hasRecords ? `${formatNumber(day.calories)} kcal` : "No records"}
                </span>
            </button>
        `;
    }).join("");
}


// ==========================================
// RENDER CHART
// ==========================================

// Same chart for energy and each macronutrient; only the values,
// scale and bar colour change.
const CHART_METRICS = {
    calories: {
        title: "Energy Consumed (kcal)", subtitle: "Your weekly energy intake",
        legend: "Daily calorie goal", dayKey: "calories", goalKey: "dailyCalories",
        unit: "kcal", minScale: 3000, step: 1000
    },
    protein: {
        title: "Protein (g)", subtitle: "Your weekly protein intake",
        legend: "Daily protein goal", dayKey: "proteinGrams", goalKey: "proteinGrams",
        unit: "g", minScale: 150, step: 50
    },
    carbs: {
        title: "Carbohydrate (g)", subtitle: "Your weekly carbohydrate intake",
        legend: "Daily carbohydrate goal", dayKey: "carbohydrateGrams", goalKey: "carbohydrateGrams",
        unit: "g", minScale: 300, step: 100
    },
    fat: {
        title: "Fat (g)", subtitle: "Your weekly fat intake",
        legend: "Daily fat goal", dayKey: "fatGrams", goalKey: "fatGrams",
        unit: "g", minScale: 100, step: 25
    }
};

let chartMetric = "calories";

function renderChart(progress) {
    const metric = CHART_METRICS[chartMetric];
    const { from, to } = getSelectedWeek();
    const goal = Number(progress.currentGoal?.[metric.goalKey]) || 0;

    chartRange.textContent = formatRange(from, to, false);
    chartRangeFull.textContent = formatRange(from, to);
    document.getElementById("chartTitle").textContent = metric.title;
    document.getElementById("chartSubtitle").textContent = metric.subtitle;
    document.getElementById("chartLegendText").textContent =
        goal > 0
            ? `Daily goal: ${formatNumber(goal, metric.unit === "g" ? 1 : 0)} ${metric.unit}`
            : "Daily goal not set";

    document.querySelectorAll(".chart-tab").forEach(tab => {
        const active = tab.dataset.metric === chartMetric;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", String(active));
    });

    const maxIntake = Math.max(0, ...progress.dailyProgress.map(day => Number(day[metric.dayKey]) || 0));
    const scaleMax = Math.max(
        metric.minScale,
        Math.ceil(Math.max(maxIntake, goal) / metric.step) * metric.step
    );

    // Four or five labels along the axis.
    const labelStep = Math.ceil(scaleMax / 3 / metric.step) * metric.step;
    const labels = [];
    for (let value = 0; value <= scaleMax; value += labelStep) {
        labels.push(`<span>${formatNumber(value)}</span>`);
    }
    chartScale.innerHTML = labels.join("");

    chartBars.innerHTML = progress.dailyProgress.map(day => {
        const date = parseDateKey(day.date);
        const value = Number(day[metric.dayKey]) || 0;
        const width = Math.min(100, (value / scaleMax) * 100);
        const isOver = goal > 0 && value > goal * 1.1;
        const goalLine = goal > 0
            ? `<span class="chart-goal-line" style="left: ${Math.min(100, (goal / scaleMax) * 100)}%"></span>`
            : "";

        return `
            <div class="chart-row">
                <div class="chart-row-header">
    <span>
        ${escapeHTML(weekdayShort(date))}
        <small>${escapeHTML(formatShort(date))}</small>
    </span>

    <span class="chart-intake-value">
        <small>Intake</small>
        <strong>${formatNumber(value, metric.unit === "g" ? 1 : 0)} ${metric.unit}</strong>
    </span>
</div>
                <div class="chart-track">
                    <div class="chart-bar metric-${chartMetric} ${isOver ? "over" : ""}" style="width: ${width}%"></div>
                    ${goalLine}
                </div>
            </div>
        `;
    }).join("");
}

document.querySelectorAll(".chart-tab").forEach(tab => {
    tab.addEventListener("click", () => {
        chartMetric = tab.dataset.metric;
        if (currentProgress) {
            renderChart(currentProgress);
        }
    });
});


// ==========================================
// LOAD WEEK
// ==========================================

async function loadProgress() {
    const { from, to } = getSelectedWeek();

    progressLoading.hidden = false;
    progressError.hidden = true;
    summaryContent.hidden = true;

    try {
        currentProgress = await progressApi.getProgress(toDateKey(from), toDateKey(to));

        renderSummary(currentProgress);

        progressLoading.hidden = true;
        summaryContent.hidden = false;
    } catch (error) {
        console.error("Failed to load progress:", error);

        progressLoading.hidden = true;
        progressErrorText.textContent = error.message || "Unable to load your progress.";
        progressError.hidden = false;
    }
}


// ==========================================
// DAY DETAIL
// ==========================================

function createValues(nutrition) {
    return `
        <div class="detail-values">
            <span><small>Cal (kcal)</small>${formatNumber(nutrition.calories)}</span>
            <span><small>Pro (g)</small>${formatNumber(nutrition.proteinGrams, 1)}</span>
            <span><small>Carb (g)</small>${formatNumber(nutrition.carbohydrateGrams, 1)}</span>
            <span><small>Fat (g)</small>${formatNumber(nutrition.fatGrams, 1)}</span>
        </div>
    `;
}

function sumNutrition(records) {
    return records.reduce((total, record) => {
        const n = record.nutrition || {};
        total.calories += Number(n.calories) || 0;
        total.proteinGrams += Number(n.proteinGrams) || 0;
        total.carbohydrateGrams += Number(n.carbohydrateGrams) || 0;
        total.fatGrams += Number(n.fatGrams) || 0;
        return total;
    }, { calories: 0, proteinGrams: 0, carbohydrateGrams: 0, fatGrams: 0 });
}

async function openDayDetail(dateKey) {
    const date = parseDateKey(dateKey);

    detailSubtitle.textContent = `Detail Nutrition for ${formatShort(date)}`;
    detailDate.textContent = date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric"
    });

    detailContent.innerHTML = "";
    detailLoading.hidden = false;

    showView(detailView);

    try {
        const records = (await foodRecordApi.getRecords(dateKey) || []).filter(record => record.eaten);

        detailLoading.hidden = true;

        if (records.length === 0) {
            detailContent.innerHTML = `<p class="detail-empty">No meals recorded on this day.</p>`;
            return;
        }

        const cards = MEAL_ORDER
            .map(mealType => {
                const mealRecords = records.filter(record => record.mealType === mealType);

                if (mealRecords.length === 0) {
                    return "";
                }

                return `
                    <section class="meal-detail-card">
                        <h2>${escapeHTML(capitalize(mealType))}</h2>
                        ${mealRecords.map(record => `
                            <div class="detail-food">
                                <p>${escapeHTML(record.food?.name || "Food")}${Number(record.servings) !== 1 ? ` · ${formatNumber(record.servings, 2)} servings` : ""}</p>
                                ${createValues(record.nutrition || {})}
                            </div>
                        `).join("")}
                    </section>
                `;
            })
            .join("");

        detailContent.innerHTML = `
            ${cards}
            <div class="detail-total">
                <p>Total</p>
                ${createValues(sumNutrition(records))}
            </div>
        `;
    } catch (error) {
        console.error("Failed to load day detail:", error);

        detailLoading.hidden = true;
        detailContent.innerHTML =
            `<p class="detail-empty">${escapeHTML(error.message || "Unable to load this day.")}</p>`;
    }
}


// ==========================================
// EVENTS
// ==========================================

previousWeekButton.addEventListener("click", () => {
    changeSelectedWeek(-1);
});

nextWeekButton.addEventListener("click", () => {
    changeSelectedWeek(1);
});

retryButton.addEventListener("click", loadProgress);

viewChartButton.addEventListener("click", () => {
    if (!currentProgress) return;

    renderChart(currentProgress);
    showView(chartView);
});

dailyList.addEventListener("click", event => {
    const row = event.target.closest(".daily-row");

    if (!row) return;

    openDayDetail(row.dataset.date);
});

document.querySelectorAll('[data-action="back"]').forEach(button => {
    button.addEventListener("click", () => showView(summaryView));
});


// ==========================================
// INITIALIZE
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    renderWeekNavigator();
    loadProgress();
});
