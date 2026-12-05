// ==========================================
// HOME PAGE - UC-08 DAILY MEALS
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================


const weekStrip = document.getElementById("weekStrip");

const selectedDateLabel =
    document.getElementById("selectedDateLabel");

const previousDateButton =
    document.getElementById("previousDateButton");

const nextDateButton =
    document.getElementById("nextDateButton");

const calorieRing =
    document.getElementById("calorieRing");

const consumedCalories =
    document.getElementById("consumedCalories");

const calorieGoalLabel =
    document.getElementById("calorieGoalLabel");

const caloriesLeft =
    document.getElementById("caloriesLeft");

const proteinValue =
    document.getElementById("proteinValue");

const carbsValue =
    document.getElementById("carbsValue");

const fatValue =
    document.getElementById("fatValue");

const proteinProgress =
    document.getElementById("proteinProgress");

const carbsProgress =
    document.getElementById("carbsProgress");

const fatProgress =
    document.getElementById("fatProgress");

const activePlanName =
    document.getElementById("activePlanName");

const activePlanNotice =
    document.getElementById("activePlanNotice");

const mealRecordsContainer =
    document.getElementById("mealRecordsContainer");

const homeLoading =
    document.getElementById("homeLoading");

const homeEmptyState =
    document.getElementById("homeEmptyState");

const homeErrorState =
    document.getElementById("homeErrorState");

const retryHomeButton =
    document.getElementById("retryHomeButton");


// ==========================================
// PAGE STATE
// ==========================================

let selectedDate = new Date();

let currentRecords = [];

let currentGoal = null;

let currentMealPlan = null;

const MEAL_ORDER = [
    "BREAKFAST",
    "LUNCH",
    "DINNER",
    "SNACK"
];


// ==========================================
// DATE HELPERS
// ==========================================

function formatDateKey(date) {

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function parseDateKey(dateString) {

    const [year, month, day] = dateString
        .split("-")
        .map(Number);

    return new Date(year, month - 1, day);
}


function addDays(date, amount) {

    const result = new Date(date);

    result.setDate(
        result.getDate() + amount
    );

    return result;
}


function getStartOfWeek(date) {

    const result = new Date(date);

    const day = result.getDay();

    const difference = day === 0
        ? -6
        : 1 - day;

    result.setDate(
        result.getDate() + difference
    );

    result.setHours(0, 0, 0, 0);

    return result;
}


function isSameDate(dateA, dateB) {

    return formatDateKey(dateA) ===
        formatDateKey(dateB);
}


function formatSelectedDate(date) {
    const today = new Date();

    const formattedDate = date.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric"
    });

    if (isSameDate(date, today)) {
        return `Today, ${formattedDate}`;
    }

    if (isSameDate(date, addDays(today, -1))) {
        return `Yesterday, ${formattedDate}`;
    }

    return formattedDate;
}


function formatTime(dateTime) {

    if (!dateTime) {
        return "";
    }

    const date = new Date(dateTime);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleTimeString(
        "en-US",
        {
            hour: "numeric",
            minute: "2-digit",
            hour12: false
        }
    );
}


function formatNumber(value) {

    return Math.round(
        Number(value) || 0
    ).toLocaleString("en-US");
}


// ==========================================
// HTML SAFETY
// ==========================================

function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


// ==========================================
// WEEK STRIP
// ==========================================

function renderWeekStrip() {

    const startOfWeek =
        getStartOfWeek(selectedDate);

    const days = [];

    for (let i = 0; i < 7; i++) {

        const date = addDays(
            startOfWeek,
            i
        );

        days.push(date);
    }


    weekStrip.innerHTML = days
        .map(date => {

            const active = isSameDate(
                date,
                selectedDate
            );

            const dayName = date
                .toLocaleDateString(
                    "en-US",
                    { weekday: "short" }
                )
                .charAt(0);

            return `
                <button
                    type="button"
                    class="week-day ${active ? "active" : ""}"
                    data-date="${formatDateKey(date)}"
                    aria-pressed="${active}"
                    aria-label="${date.toDateString()}"
                >

                    <span class="week-day-name">
                        ${dayName}
                    </span>

                    <span class="week-day-number">
                        ${date.getDate()}
                    </span>

                </button>
            `;

        })
        .join("");
}


function renderDateSelector() {

    selectedDateLabel.textContent =
        formatSelectedDate(selectedDate);

    renderWeekStrip();

    const today = new Date();
    const mealsHeading = document.getElementById("mealsHeading");

    if (mealsHeading) {
        mealsHeading.textContent = isSameDate(selectedDate, today)
            ? "TODAY'S MEALS"
            : "MEALS";
    }

    today.setHours(0, 0, 0, 0);

    const selected = new Date(selectedDate);

    selected.setHours(0, 0, 0, 0);

    // Upcoming days can be opened to plan ahead; meals can only be
    // recorded as eaten up to today.
    nextDateButton.disabled = false;

    const recordMealFab =
        document.getElementById("recordMealFab");

    if (recordMealFab) {
        // Drafts can be prepared for future days without a meal plan.
        recordMealFab.hidden = false;
        recordMealFab.href =
            `home_record_meal.html?date=${formatDateKey(selectedDate)}`;
    }
}


/** True when the selected day is after today (planning only). */
function isFutureDay() {

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const selected = new Date(selectedDate);
    selected.setHours(0, 0, 0, 0);

    return selected > today;
}


// ==========================================
// NORMALIZE API RESPONSES
// ==========================================

function normalizeRecordsResponse(response) {

    // The exact GET response wrapper should be
    // verified against the backend DTO.

    if (Array.isArray(response)) {
        return response;
    }

    if (Array.isArray(response?.items)) {
        return response.items;
    }

    if (Array.isArray(response?.records)) {
        return response.records;
    }

    if (Array.isArray(response?.data)) {
        return response.data;
    }

    throw new Error(
        "Unexpected food records response format."
    );
}


// ==========================================
// LOAD NUTRITION GOAL
// ==========================================

async function loadNutritionGoal() {

    try {

        currentGoal =
            await nutritionGoalApi.getGoal();

    } catch (error) {

        // A user may not have created a goal yet.
        // The backend previously identified this
        // situation as HTTP 404.

        if (error.status === 404) {

            currentGoal = null;

            return;
        }

        throw error;
    }
}


// ==========================================
// LOAD THE ACTIVE MEAL PLAN OF THE SELECTED DATE
// ==========================================

/**
 * Loads the ACTIVE plan of the selected date from the API.
 * Every planned food becomes one planned meal card, so a slot
 * with two foods shows two cards. Days without a plan show
 * only the actual food records.
 */
async function loadMealPlanForDate() {

    currentMealPlan = null;

    try {

        const detail =
            await mealPlanApi.getActivePlanForDate(
                formatDateKey(selectedDate)
            );

        if (!detail) {
            return;
        }

        const plan = mealPlanView.toPlan(detail);

        currentMealPlan = {
            id: plan.id,
            name: plan.name,
            sourceTemplateId: plan.sourceTemplateId,
            templateModified: plan.templateModified,
            templateDeleted: plan.templateDeleted,
            meals: plan.meals.flatMap(slot =>
                slot.foods.map(food => ({
                    id: food.plannedMealId,
                    plannedMealId: food.plannedMealId,
                    mealType: slot.slot,
                    time: slot.time,
                    foods: [food]
                }))
            )
        };

    } catch (error) {

        // The day can still be shown with its food records.
        console.error(
            "Failed to load the meal plan of this date:",
            error
        );
    }
}


// ==========================================
// GET FOOD RECORDS FOR SELECTED DATE
// ==========================================

async function loadFoodRecords() {

    const dateKey =
        formatDateKey(selectedDate);

    const response =
        await foodRecordApi.getRecords(dateKey);

    currentRecords =
        normalizeRecordsResponse(response);
}

// ==========================================
// CALCULATE DAILY NUTRITION
// ==========================================

function calculateDailyNutrition(records) {

    const totals = {
        calories: 0,
        proteinGrams: 0,
        carbohydrateGrams: 0,
        fatGrams: 0
    };

    // A saved record is NOT necessarily an eaten record. Progress uses
    // the same condition, so Home and Progress totals stay consistent.
    records.filter(record => record.eaten).forEach(record => {
        addNutritionToTotals(
            totals,
            record.nutrition || {}
        );
    });

    return totals;
}


function isRecordEaten(record) {
    return record.eaten !== false;
}


function addNutritionToTotals(totals, nutrition) {

    totals.calories += Number(nutrition.calories) || 0;
    totals.proteinGrams += Number(nutrition.proteinGrams) || 0;
    totals.carbohydrateGrams += Number(nutrition.carbohydrateGrams) || 0;
    totals.fatGrams += Number(nutrition.fatGrams) || 0;
}


// ==========================================
// UPDATE MACRO PROGRESS
// ==========================================

function calculatePercentage(current, goal) {

    if (!goal || goal <= 0) {
        return 0;
    }

    return Math.min(
        (current / goal) * 100,
        100
    );
}


function updateMacroProgress(
    current,
    goal,
    valueElement,
    progressElement
) {

    valueElement.textContent =
        `${formatNumber(current)} / ${formatNumber(goal)} g`;

    const percentage =
        calculatePercentage(current, goal);

    progressElement.style.width =
        `${percentage}%`;
}


// ==========================================
// RENDER NUTRITION SUMMARY
// ==========================================

function renderNutritionSummary() {

    const totals =
        calculateDailyNutrition(currentRecords);


    const goal = {
        calories: Number(
            currentGoal?.dailyCalories
        ) || 0,

        protein: Number(
            currentGoal?.proteinGrams
        ) || 0,

        carbs: Number(
            currentGoal?.carbohydrateGrams
        ) || 0,

        fat: Number(
            currentGoal?.fatGrams
        ) || 0
    };


    // Calories

    consumedCalories.textContent =
        formatNumber(totals.calories);

    calorieGoalLabel.textContent =
        `of ${formatNumber(goal.calories)} kcal`;


    const caloriePercentage =
        calculatePercentage(
            totals.calories,
            goal.calories
        );

    calorieRing.style.setProperty(
        "--calorie-progress",
        `${caloriePercentage}%`
    );


    const remainingCalories =
        goal.calories - totals.calories;


    if (goal.calories <= 0) {

        caloriesLeft.textContent =
            "Set a calorie goal";

        caloriesLeft.style.color =
            "#64748B";

    } else if (remainingCalories >= 0) {

        caloriesLeft.textContent =
            `${formatNumber(remainingCalories)} kcal left`;

        caloriesLeft.style.color =
            "#16A34A";

    } else {

        caloriesLeft.textContent =
            `${formatNumber(Math.abs(remainingCalories))} kcal over`;

        caloriesLeft.style.color =
            "#DC2626";
    }


    // Macronutrients

    updateMacroProgress(
        totals.proteinGrams,
        goal.protein,
        proteinValue,
        proteinProgress
    );

    updateMacroProgress(
        totals.carbohydrateGrams,
        goal.carbs,
        carbsValue,
        carbsProgress
    );

    updateMacroProgress(
        totals.fatGrams,
        goal.fat,
        fatValue,
        fatProgress
    );
}


// ==========================================
// GET PLANNED MEALS
// ==========================================

function getPlannedMeals() {

    if (!currentMealPlan) {
        return [];
    }

    return currentMealPlan.meals || [];
}


function getMealType(meal) {

    return String(
        meal.mealType ||
        meal.type ||
        meal.slot ||
        ""
    ).toUpperCase();
}


function getPlannedFood(meal) {

    if (
        Array.isArray(meal.foods) &&
        meal.foods.length > 0
    ) {
        return meal.foods[0];
    }

    if (meal.food) {
        return meal.food;
    }

    return meal;
}

// ==========================================
// MATCH ACTUAL RECORD WITH PLANNED MEAL
// ==========================================

function findMatchingRecord(
    plannedMeal,
    records,
    usedRecordIds
) {

    const plannedId =
        String(plannedMeal.id);

    // First preference:
    // A record logged from this planned meal
    // (comparison.plannedMealId in the API response).

    let match = records.find(record => {

        return (
            !usedRecordIds.has(String(record.id)) &&
            getRecordPlannedMealId(record) != null &&
            String(getRecordPlannedMealId(record)) === plannedId
        );

    });

    if (match) {
        return match;
    }


    // Only explicit plannedMealId links mark a planned meal as eaten.
    return null;
}


function getRecordPlannedMealId(record) {

    return record.comparison?.plannedMealId ??
        record.plannedMealId ??
        null;
}

// ==========================================
// FORMAT RECORD INFORMATION
// ==========================================

function getRecordFoodName(record) {

    return (
        record.food?.name ||
        record.customFoodName ||
        record.foodName ||
        "Unnamed food"
    );
}


function getRecordCalories(record) {

    return Number(
        record.nutrition?.calories
    ) || 0;
}


function getRecordTime(record) {

    return formatTime(record.consumedAt);
}

function getPlannedMealTime(meal) {
    const time = meal?.time || meal?.scheduledTime || "";
    const match = String(time).match(/(\d{1,2}):(\d{2})/);

    if (!match) return "";

    return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function getMealOrderIndex(meal) {
    const index = MEAL_ORDER.indexOf(getMealType(meal));

    // Unknown meal types appear after the four standard categories.
    return index === -1 ? MEAL_ORDER.length : index;
}


function getMealTimeMinutes(meal) {
    const timeValue =
        meal.consumedAt ||
        meal.time ||
        meal.scheduledTime ||
        "";

    const match = String(timeValue).match(/(\d{1,2}):(\d{2})/);

    if (!match) {
        return Infinity;
    }

    return Number(match[1]) * 60 + Number(match[2]);
}

function getRecordComparisonText(record) {

    const comparison = record.comparison;

    if (!comparison) {
        return "";
    }

    return isRecordAsPlanned(record)
        ? "As planned"
        : "Differs from plan";
}


/** Same food and same calories as the planned meal it was logged from. */
function isRecordAsPlanned(record) {

    const comparison = record.comparison;

    if (!comparison) {
        return false;
    }

    const difference =
        Math.abs(Number(comparison.calorieDifference) || 0);

    const sameFood =
        String(comparison.plannedFoodName || "").toLowerCase() ===
        String(getRecordFoodName(record)).toLowerCase();

    return sameFood && difference < 0.5;
}


// ==========================================
// RENDER COMPLETED RECORD CARD
// ==========================================

function createCompletedRecordCard(record) {

    const mealType = getMealType(record);
    const time = getRecordTime(record);

    const foodName = getRecordFoodName(record);
    const eaten = isRecordEaten(record);
    const calories = getRecordCalories(record);
    const servings = Number(record.servings) || 0;
    const plannedLabel =
        getRecordPlannedMealId(record) != null ? " · PLANNED" : "";
    const servingLabel = servings > 0
        ? `${formatNumber(servings)} ${servings === 1 ? "serving" : "servings"}`
        : "";
    const nutritionSummary = [
        servingLabel,
        `${formatNumber(calories)} kcal`
    ].filter(Boolean).join(" · ");
    const comparisonText = getRecordComparisonText(record);

    // "As planned" is shown as a tag on the right, so only a difference
    // from the plan is mentioned under the food name.
    const statusContent = comparisonText === "Differs from plan"
        ? `
        <p class="record-description">
            ${formatNumber(calories)} kcal
            · ${escapeHTML(comparisonText)}
        </p>
    `
        : `
        <p class="record-description">
            ${formatNumber(calories)} kcal
        </p>
    `;

    // The compare icon only appears when the meal differs from the plan.

    const actionContent =
        record.comparison && !isRecordAsPlanned(record)
            ? `
            <a
                href="home_compare_meal.html?recordId=${encodeURIComponent(record.id)}&mode=plan"
                class="record-action-button record-compare-button"
                aria-label="Compare planned and actual meal"
            >
                <img
                    src="../../../assets/icon/icon_compare.svg"
                    alt=""
                >
            </a>
        `
            : eaten && comparisonText === "As planned"
                ? `
                <span class="record-tag">
                    As planned
                </span>
            `
                : "";

    return `
        <article
            class="meal-record-card"
            data-record-id="${escapeHTML(record.id)}"
            role="link"
            tabindex="0"
            aria-label="Edit ${escapeHTML(foodName)}"
        >

            <button
                type="button"
                class="record-completion-checkbox${eaten ? ' checked' : ''}"
                data-action="toggle-record"
                data-record-id="${escapeHTML(record.id)}"
                aria-label="${eaten ? 'Mark as not eaten' : 'Mark as eaten'}: ${escapeHTML(foodName)}"
                aria-pressed="${eaten}"
                title="${eaten ? 'Mark as not eaten' : 'Mark as eaten'}"
                ${!eaten && isFutureDay() ? 'disabled aria-disabled="true"' : ''}
            >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M5 12.5L10 17L19 7"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </button>

            <div class="record-information">

                <p class="record-meal-type">
                    ${escapeHTML(mealType)}
                    ${plannedLabel}
                    ${time ? ` · ${escapeHTML(time)}` : ""}
                    ${eaten ? "" : " · NOT EATEN"}
                </p>

                <p class="record-food-name">
                    ${escapeHTML(foodName)}
                </p>

                ${statusContent}

            </div>

            ${actionContent}

        </article>
    `;
}


// ==========================================
// RENDER PLANNED MEAL CARD
// ==========================================


function createPlannedMealCard(meal, isEaten = false) {
    const mealType = getMealType(meal);
    const food = getPlannedFood(meal);

    const foodName = food.name || "Planned meal";
    const calories = Number(food.calories) || 0;
    const time = meal.time || meal.scheduledTime || "";

    const plannedMealId = meal.plannedMealId ?? meal.id;
    const futureDay = isFutureDay();

    const statusButton = `
            <button
                type="button"
                class="planned-meal-status${isEaten ? " logged" : " pending"}"
                data-action="toggle-planned-meal"
                data-planned-meal-id="${escapeHTML(plannedMealId)}"
                aria-label="${isEaten ? "Mark planned meal as pending" : "Mark planned meal as logged"}: ${escapeHTML(foodName)}"
                aria-pressed="${isEaten}"
                title="${futureDay
            ? 'You can mark this meal as eaten on its date'
            : isEaten ? 'Remove its food record' : 'Record as eaten'}"
                ${futureDay ? 'disabled aria-disabled="true"' : ''}
            >${isEaten ? "Logged ✓" : "Pending"}</button>
        `;

    return `
        <article class="meal-record-card planned-meal-card">
            <div class="record-information">
                <p class="record-meal-type">
                    ${escapeHTML(mealType)}
                    ${time ? ` · ${escapeHTML(time)}` : ""}
                </p>

                <p class="record-food-name">
                    ${escapeHTML(foodName)}
                </p>

                <p class="record-description">
                    ${formatNumber(calories)} kcal
                </p>
            </div>

            ${statusButton}
        </article>
    `;
}

// ==========================================
// RENDER ALL MEALS
// ==========================================

function renderMealRecords() {
    const plannedMeals = getPlannedMeals();
    const orderedPlannedMeals = [...plannedMeals].sort((a, b) => {
        const mealOrderDifference =
            getMealOrderIndex(a) - getMealOrderIndex(b);
        return mealOrderDifference || getMealTimeMinutes(a) - getMealTimeMinutes(b);
    });
    const planCards = orderedPlannedMeals.map(meal => {
        const plannedMealId = meal.plannedMealId ?? meal.id;
        const linkedRecords = currentRecords.filter(record =>
            String(getRecordPlannedMealId(record)) === String(plannedMealId)
        );
        return createPlannedMealCard(
            meal,
            linkedRecords.some(isRecordEaten)
        );
    });
    const planCardMarkup = planCards.map((card, index) => {
        const hasMealTypeChange =
            index > 0 &&
            getMealType(orderedPlannedMeals[index - 1]) !==
                getMealType(orderedPlannedMeals[index]);
        const divider = hasMealTypeChange
            ? '<div class="meal-category-divider" aria-hidden="true"></div>'
            : "";
        return divider + card;
    }).join("");

    const orderedRecords = [...currentRecords].sort((a, b) => {
        const mealOrderDifference =
            getMealOrderIndex(a) - getMealOrderIndex(b);
        if (mealOrderDifference !== 0) {
            return mealOrderDifference;
        }

        return getMealTimeMinutes(a) - getMealTimeMinutes(b);
    });
    const diaryCards = orderedRecords.map(record => `
        <div class="meal-record-row">
            ${createCompletedRecordCard(record)}
        </div>
    `);
    const diaryCardMarkup = diaryCards.map((card, index) => {
        const hasMealTypeChange =
            index > 0 &&
            getMealType(orderedRecords[index - 1]) !==
                getMealType(orderedRecords[index]);
        const divider = hasMealTypeChange
            ? '<div class="meal-category-divider" aria-hidden="true"></div>'
            : "";
        return divider + card;
    }).join("");
    const sections = [];

    if (planCards.length > 0) {
        sections.push(`
            <section class="home-meal-list-section" aria-labelledby="mealPlanHeading">
                <header class="home-meal-list-header">
                    <h3 id="mealPlanHeading">Meal Plan</h3>
                    <span>${planCards.length} planned</span>
                </header>
                <div class="home-meal-list">
                    ${planCardMarkup}
                </div>
            </section>
        `);
    }

    if (diaryCards.length > 0 || planCards.length > 0) {
        sections.push(`
            <section class="home-meal-list-section" aria-labelledby="foodDiaryHeading">
                <header class="home-meal-list-header">
                    <h3 id="foodDiaryHeading">Food Diary</h3>
                    <span>${orderedRecords.length} ${orderedRecords.length === 1 ? "record" : "records"}</span>
                </header>
                ${diaryCards.length > 0
                    ? `<div class="home-meal-list">${diaryCardMarkup}</div>`
                    : '<p class="food-diary-empty">No food records yet.</p>'}
            </section>
        `);
    }

    mealRecordsContainer.innerHTML = sections.join("");

    homeEmptyState.hidden = planCards.length > 0 || diaryCards.length > 0;
    const emptyHint = homeEmptyState.querySelector?.("span");
    if (emptyHint) {
        emptyHint.textContent = isFutureDay()
            ? "Use + to add a meal draft for this day, or choose a meal plan above."
            : "Use the + button to record a meal, with its checkbox initially unchecked.";
    }
}


// ==========================================
// ACTIVE MEAL PLAN LABEL
// ==========================================

function renderActivePlan() {

    const activePlanLink =
        document.getElementById("activePlanLink");

    if (currentMealPlan?.name) {

        activePlanName.textContent =
            `Plan: ${currentMealPlan.name}`;

        if (activePlanLink) {
            activePlanLink.classList.remove("choose-plan-action");
            activePlanLink.href =
                `../meal_plan/manage_meal_plan_details.html?id=${encodeURIComponent(currentMealPlan.id)}`;
        }
        activePlanNotice.textContent = currentMealPlan.templateDeleted
            ? "The original saved plan was deleted; this day's snapshot is still available."
            : currentMealPlan.templateModified
                ? "The original saved plan has changed since this day's snapshot was created."
                : "";
        activePlanNotice.hidden = !activePlanNotice.textContent;

    } else {

        activePlanName.textContent =
            "Choose a meal plan for this day";
        activePlanNotice.hidden = true;
        activePlanNotice.textContent = "";

        // Pick one of the saved plans for this day, or create a new one.
        if (activePlanLink) {
            activePlanLink.classList.add("choose-plan-action");
            activePlanLink.href =
                `../meal_plan/manage_meal_plan.html?date=${formatDateKey(selectedDate)}`;
        }

    }
}


// ==========================================
// UI STATE MANAGEMENT
// ==========================================

function showLoading() {

    homeLoading.hidden = false;

    homeEmptyState.hidden = true;

    homeErrorState.hidden = true;

    mealRecordsContainer.innerHTML = "";
}


function hideLoading() {

    homeLoading.hidden = true;
}


function showError() {

    homeLoading.hidden = true;

    homeErrorState.hidden = false;

    homeEmptyState.hidden = true;
}


// ==========================================
// LOAD HOME SCREEN DATA
// ==========================================

async function loadHomeData() {

    showLoading();

    try {

        // Load the selected date's records and
        // the user's nutrition goal.

        // Load the selected date's records, the user's
        // nutrition goal and the active meal plan of the date.

        await Promise.all([
            loadFoodRecords(),
            loadNutritionGoal(),
            loadMealPlanForDate()
        ]);


        // Render screen.

        renderDateSelector();

        renderNutritionSummary();

        renderActivePlan();

        renderMealRecords();

        hideLoading();

    } catch (error) {

        console.error(
            "Failed to load daily meals:",
            error
        );

        showError();
    }
}


// ==========================================
// CHANGE SELECTED DATE
// ==========================================

function changeSelectedDate(weekAmount) {
    selectedDate = addDays(
        selectedDate,
        weekAmount * 7
    );

    renderDateSelector();
    loadHomeData();
}


// ==========================================
// RECORD OR REMOVE THE FOOD LOG FOR A PLANNED MEAL
// ==========================================

async function togglePlannedMeal(button) {
    const plannedMealId = button.dataset.plannedMealId;
    const meal = getPlannedMeals().find(item =>
        String(item.plannedMealId ?? item.id) === String(plannedMealId)
    );
    if (!meal || isFutureDay()) {
        return;
    }

    const food = getPlannedFood(meal);
    const linkedRecords = currentRecords.filter(record =>
        String(getRecordPlannedMealId(record)) === String(plannedMealId)
    );

    button.disabled = true;
    try {
        if (linkedRecords.some(isRecordEaten)) {
            await Promise.all(linkedRecords.map(record =>
                foodRecordApi.deleteRecord(record.id)
            ));
        } else if (linkedRecords.length > 0) {
            const record = linkedRecords[0];
            const now = new Date();
            const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:00`;
            await foodRecordApi.setEaten(record.id, true);
            await foodRecordApi.updateRecord(record.id, {
                consumedAt: `${formatDateKey(selectedDate)}T${time}`
            });
        } else {
            const isToday = isSameDate(selectedDate, new Date());
            const now = new Date();
            const time = isToday
                ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
                : String(meal.time || "12:00").padStart(5, "0");
            const servings = Number(food.servings) || 1;
            const common = {
                eaten: true,
                mealType: getMealType(meal),
                plannedMealId: Number(plannedMealId),
                servings,
                consumedAt: `${formatDateKey(selectedDate)}T${time}:00`
            };

            if (food.foodId != null) {
                await foodRecordApi.createRecord({
                    ...common,
                    foodId: food.foodId
                });
            } else {
                await foodRecordApi.createManualRecord({
                    ...common,
                    customFoodName: food.name,
                    manualNutrition: {
                        calories: (Number(food.calories) || 0) / servings,
                        proteinGrams: (Number(food.protein) || 0) / servings,
                        carbohydrateGrams: (Number(food.carbs) || 0) / servings,
                        fatGrams: (Number(food.fat) || 0) / servings
                    }
                });
            }
        }

        await loadFoodRecords();
        renderMealRecords();
        renderNutritionSummary();
    } catch (error) {
        console.error("Failed to update planned meal record:", error);
        button.disabled = false;
        alert(error.message || "Unable to update this planned meal.");
    }
}


// ==========================================
// CHECK/UNCHECK A RECORD WITHOUT DELETING IT
// ==========================================


async function toggleRecord(button) {
    const recordId = button.dataset.recordId;

    const record = currentRecords.find(
        item => String(item.id) === String(recordId)
    );

    if (!record) return;

    const nextEaten = !record.eaten;
    const card = button.closest(".meal-record-card");
    const homeContent = document.querySelector(".home-content");
    const savedScrollTop = homeContent?.scrollTop ?? 0;

    button.disabled = true;

    try {
        let updatedRecord = await foodRecordApi.setEaten(
            recordId,
            nextEaten
        );

        // Whenever the meal is checked, update its time to the
        // current time while preserving the selected date.
        if (nextEaten) {
            const now = new Date();

            const pad = value => String(value).padStart(2, "0");

            const currentTime =
                `${pad(now.getHours())}:${pad(now.getMinutes())}:00`;

            updatedRecord = await foodRecordApi.updateRecord(
                recordId,
                {
                    consumedAt: `${formatDateKey(selectedDate)}T${currentTime}`
                }
            );
        }

        record.eaten = updatedRecord.eaten;
        record.consumedAt = updatedRecord.consumedAt;

        if (card) {
            const currentScrollY = window.scrollY;
            renderMealRecords();

            requestAnimationFrame(() => {
                if (homeContent) {
                    homeContent.scrollTop = savedScrollTop;
                }
            });

            const updatedCard = mealRecordsContainer.querySelector(
                `[data-record-id="${CSS.escape(String(recordId))}"]`
            );

            const updatedButton = updatedCard?.querySelector(
                '[data-action="toggle-record"]'
            );

            updatedButton?.focus({ preventScroll: true });

            window.scrollTo({
                top: currentScrollY,
                behavior: "instant"
            });
        }

        // Update calorie and macronutrient totals.
        renderNutritionSummary();

    } catch (error) {
        button.disabled = false;

        alert(
            error.message ||
            "Unable to change meal status."
        );
    }
}


// ==========================================
// EVENT LISTENERS
// ==========================================

retryHomeButton.addEventListener("click", loadHomeData);

previousDateButton.addEventListener(
    "click",
    () => changeSelectedDate(-1)
);


nextDateButton.addEventListener(
    "click",
    () => changeSelectedDate(1)
);


weekStrip.addEventListener("click", event => {
    const dayButton = event.target.closest(".week-day");

    if (!dayButton) {
        return;
    }

    selectedDate = parseDateKey(dayButton.dataset.date);

    renderDateSelector();

    loadHomeData();
});


mealRecordsContainer.addEventListener("click", event => {

    // 1. Toggle eaten state. Do not delete any saved food or edits.
    const toggleButton = event.target.closest('[data-action="toggle-record"]');
    if (toggleButton) {
        event.stopPropagation();
        toggleRecord(toggleButton);
        return;
    }

    const plannedMealButton = event.target.closest(
        '[data-action="toggle-planned-meal"]'
    );

    if (plannedMealButton) {
        event.stopPropagation();
        togglePlannedMeal(plannedMealButton);
        return;
    }

    const interactiveElement = event.target.closest("a, button");

    if (interactiveElement) {
        return;
    }


    openCard(event.target);

});


mealRecordsContainer.addEventListener("keydown", event => {

    if (event.key !== "Enter" && event.key !== " ") {
        return;
    }

    if (event.target.closest("a, button")) {
        return;
    }

    if (openCard(event.target)) {
        event.preventDefault();
    }

});


/**
 * Food records open the edit screen; planned meal rows remain non-editable.
 */
function openCard(target) {

    const recordCard = target.closest(
        ".meal-record-card[data-record-id]"
    );

    if (recordCard) {
        window.location.href =
            `home_edit_record.html?recordId=${encodeURIComponent(recordCard.dataset.recordId)}`;
        return true;
    }

    return false;
}


// ==========================================
// INITIALIZE
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    const params = new URLSearchParams(window.location.search);

    const requestedDate = params.get("date");

    selectedDate = requestedDate
        ? parseDateKey(requestedDate)
        : new Date();

    loadHomeData();

});