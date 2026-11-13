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

    today.setHours(0, 0, 0, 0);

    const selected = new Date(selectedDate);

    selected.setHours(0, 0, 0, 0);

    nextDateButton.disabled =
        selected >= today;

    // Record meals for the day being viewed, not always for today.
    const recordMealFab =
        document.getElementById("recordMealFab");

    if (recordMealFab) {
        recordMealFab.href =
            `home_record_meal.html?date=${formatDateKey(selectedDate)}`;
    }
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

    // Include only completed actual food records.
    records
        .filter(record => isRecordCompleted(record.id))
        .forEach(record => {
            addNutritionToTotals(
                totals,
                record.nutrition || {}
            );
        });

    // Include completed planned meals that don't have
    // an actual food record yet.
    const usedRecordIds = new Set();

    getPlannedMeals().forEach(meal => {

        const matchingRecord = findMatchingRecord(
            meal,
            records,
            usedRecordIds
        );

        if (matchingRecord) {
            usedRecordIds.add(String(matchingRecord.id));
            return;
        }

        if (!isPlannedMealCompleted(meal)) {
            return;
        }

        const food = getPlannedFood(meal);
        const nutrition = food.nutrition || food;

        addNutritionToTotals(totals, {
            calories: nutrition.calories,
            proteinGrams: nutrition.proteinGrams ?? nutrition.protein,
            carbohydrateGrams: nutrition.carbohydrateGrams ?? nutrition.carbs,
            fatGrams: nutrition.fatGrams ?? nutrition.fat
        });
    });

    return totals;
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


    // Fallback:
    // A record of the same food and meal type that
    // was logged without a link to the plan.

    const mealType =
        getMealType(plannedMeal);

    const plannedFoodId =
        getPlannedFood(plannedMeal).foodId;

    match = records.find(record => {

        return (
            !usedRecordIds.has(String(record.id)) &&
            getRecordPlannedMealId(record) == null &&
            getMealType(record) === mealType &&
            plannedFoodId != null &&
            String(record.food?.id) === String(plannedFoodId)
        );

    });

    return match || null;
}


function getRecordPlannedMealId(record) {

    return record.comparison?.plannedMealId ??
        record.plannedMealId ??
        null;
}


// ==========================================
// RENDER STATUS ICONS
// ==========================================

function getRecordCompletionKey(recordId) {

    return `nourish_meal_completion:record:${recordId}`;
}


function getPlannedMealCompletionKey(meal) {

    const planId = currentMealPlan?.id ?? "current";
    const dateKey = formatDateKey(selectedDate);

    return `nourish_meal_completion:planned:${planId}:${dateKey}:${meal.id}`;
}


function isRecordCompleted(recordId) {

    // A food record is something the user actually ate, so it
    // counts by default; it can be unticked on this device.
    return localStorage.getItem(
        getRecordCompletionKey(recordId)
    ) !== "false";
}


function isPlannedMealCompleted(meal) {

    return localStorage.getItem(
        getPlannedMealCompletionKey(meal)
    ) === "true";
}


function setCompletionStatus(key, completed) {

    localStorage.setItem(
        key,
        String(completed)
    );
}


function createCompletionCheckbox(key, completed, label) {

    return `
        <button
            type="button"
            class="record-completion-checkbox ${completed ? "checked" : ""}"
            data-action="toggle-completion"
            data-completion-key="${escapeHTML(key)}"
            aria-label="${completed ? "Mark as not completed" : "Mark as completed"}: ${escapeHTML(label)}"
            aria-pressed="${completed}"
        >
            ${completed ? `
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M5 12.5L10 17L19 7"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            ` : ""}
        </button>
    `;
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

    const difference =
        Number(comparison.calorieDifference) || 0;

    if (difference === 0) {
        return "As planned";
    }

    return "Differs from plan";
}


// ==========================================
// RENDER COMPLETED RECORD CARD
// ==========================================

function createCompletedRecordCard(record) {

    const mealType = getMealType(record);
    const time = getRecordTime(record);
    const foodName = getRecordFoodName(record);
    const calories = getRecordCalories(record);
    const comparisonText = getRecordComparisonText(record);

    const completed = isRecordCompleted(record.id);

    const statusContent = comparisonText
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

    const actionContent = record.comparison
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
        : comparisonText === "As planned"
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

            ${createCompletionCheckbox(
        getRecordCompletionKey(record.id),
        completed,
        foodName
    )}

            <div class="record-information">

                <p class="record-meal-type">
                    ${escapeHTML(mealType)}
                    ${time ? ` · ${escapeHTML(time)}` : ""}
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

function createPlannedMealCard(meal) {

    const mealType = getMealType(meal);
    const food = getPlannedFood(meal);

    const foodName = food.name || "Planned meal";
    const calories = Number(food.calories) || 0;
    const time = meal.time || meal.scheduledTime || "";

    // Ticking a planned meal records it as eaten (POST /food-records
    // linked to the planned meal), so it becomes a real record card.
    return `
        <article class="meal-record-card">

            <button
                type="button"
                class="record-completion-checkbox"
                data-action="log-planned"
                data-planned-meal-id="${escapeHTML(meal.plannedMealId ?? meal.id)}"
                aria-label="Mark as eaten: ${escapeHTML(foodName)}"
                title="Mark as eaten"
            ></button>

            <div class="record-information">

                <p class="record-meal-type">
                    ${escapeHTML(mealType)} · PLANNED
                    ${time ? ` · ${escapeHTML(time)}` : ""}
                </p>

                <p class="record-food-name">
                    ${escapeHTML(foodName)}
                </p>

                <p class="record-description">
                    ${formatNumber(calories)} kcal
                </p>

            </div>

        </article>
    `;
}


// ==========================================
// RENDER EXTRA FOOD RECORDS
// ==========================================

function createExtraRecordCard(record) {

    return createCompletedRecordCard(record);
}


// ==========================================
// RENDER ALL MEALS
// ==========================================

function renderMealRecords() {

    const plannedMeals = getPlannedMeals();

    const usedRecordIds = new Set();

    const renderedCards = [];


    // Match planned meals with actual food records.

    plannedMeals.forEach(meal => {

        const matchingRecord = findMatchingRecord(
            meal,
            currentRecords,
            usedRecordIds
        );


        if (matchingRecord) {

            usedRecordIds.add(
                String(matchingRecord.id)
            );

            renderedCards.push({
                mealType: getMealType(matchingRecord),
                time: getMealTimeMinutes(matchingRecord),
                html: createCompletedRecordCard(matchingRecord)
            });

        } else {

            renderedCards.push({
                mealType: getMealType(meal),
                time: getMealTimeMinutes(meal),
                html: createPlannedMealCard(meal)
            });

        }

    });


    // Add actual records that were not matched
    // with any planned meal.

    const extraRecords = currentRecords.filter(record => {

        return !usedRecordIds.has(String(record.id));

    });


    extraRecords.forEach(record => {

        renderedCards.push({
            mealType: getMealType(record),
            time: getMealTimeMinutes(record),
            html: createExtraRecordCard(record)
        });

    });


    // Sort by meal category first, then by time.

    renderedCards.sort((a, b) => {

        const mealOrderDifference =
            getMealOrderIndex({ mealType: a.mealType }) -
            getMealOrderIndex({ mealType: b.mealType });

        if (mealOrderDifference !== 0) {
            return mealOrderDifference;
        }

        return a.time - b.time;
    });


    // Render all cards.

    mealRecordsContainer.innerHTML =
        renderedCards.map(card => card.html).join("");


    homeEmptyState.hidden =
        renderedCards.length > 0;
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
            activePlanLink.href =
                `../meal_plan/manage_meal_plan_details.html?id=${encodeURIComponent(currentMealPlan.id)}`;
        }

    } else {

        activePlanName.textContent =
            "Create a meal plan for this day";

        if (activePlanLink) {
            activePlanLink.href =
                `../meal_plan/create_meal_plan.html?date=${formatDateKey(selectedDate)}`;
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

function changeSelectedDate(amount) {

    selectedDate = addDays(
        selectedDate,
        amount
    );
    renderDateSelector();
    loadHomeData();
}


// ==========================================
// MARK PLANNED MEAL AS EATEN
// Creates a food record linked to the planned meal, so the
// planned vs. actual comparison is available afterwards.
// ==========================================

async function logPlannedMeal(button) {

    const plannedMealId = button.dataset.plannedMealId;

    const meal = getPlannedMeals().find(item =>
        String(item.plannedMealId ?? item.id) === String(plannedMealId)
    );

    if (!meal) {
        return;
    }

    const food = getPlannedFood(meal);

    // Eaten on the selected date, at the slot's usual time
    // (or now, when logging today's meal).
    const isToday = isSameDate(selectedDate, new Date());
    const now = new Date();
    const time = isToday
        ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
        : String(meal.time || "12:00").padStart(5, "0");

    button.disabled = true;

    try {

        await foodRecordApi.createRecord({
            mealType: getMealType(meal),
            foodId: food.foodId,
            plannedMealId: Number(plannedMealId),
            servings: Number(food.servings) || 1,
            consumedAt: `${formatDateKey(selectedDate)}T${time}:00`
        });

        await loadHomeData();

    } catch (error) {

        console.error("Failed to record planned meal:", error);

        button.disabled = false;

        alert(error.message || "Unable to record this meal.");
    }
}


// ==========================================
// TOGGLE FRONTEND COMPLETION STATUS
// ==========================================

function toggleMealCompletion(button) {

    const key = button.dataset.completionKey;

    if (!key) {
        return;
    }

    const currentlyCompleted =
        localStorage.getItem(key) !== "false";

    setCompletionStatus(
        key,
        !currentlyCompleted
    );

    // Update nutrition and checkbox appearance immediately.
    renderNutritionSummary();
    renderMealRecords();
}


// ==========================================
// EVENT LISTENERS
// ==========================================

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

    // 1. Handle completion checkbox clicks.
    const completionButton = event.target.closest(
        '[data-action="toggle-completion"]'
    );

    if (completionButton) {
        event.stopPropagation();
        toggleMealCompletion(completionButton);
        return;
    }


    // 2. Record a planned meal as eaten.
    const logButton = event.target.closest(
        '[data-action="log-planned"]'
    );

    if (logButton) {
        event.stopPropagation();
        logPlannedMeal(logButton);
        return;
    }


    // 3. Do not navigate when clicking an inner action button or link.
    const interactiveElement = event.target.closest("a, button");

    if (interactiveElement) {
        return;
    }


    // 4. Navigate when clicking an actual food record card.
    const card = event.target.closest(
        ".meal-record-card[data-record-id]"
    );

    if (!card) {
        return;
    }

    window.location.href =
        `home_edit_record.html?recordId=${encodeURIComponent(card.dataset.recordId)}`;

});


mealRecordsContainer.addEventListener("keydown", event => {

    if (event.key !== "Enter" && event.key !== " ") {
        return;
    }

    const card = event.target.closest(
        ".meal-record-card[data-record-id]"
    );

    if (!card) {
        return;
    }

    event.preventDefault();

    window.location.href =
        `home_edit_record.html?recordId=${encodeURIComponent(card.dataset.recordId)}`;

});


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