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

function isRecordForPlannedFood(record, meal) {
    if (getMealType(record) !== getMealType(meal)) {
        return false;
    }

    const plannedFood = getPlannedFood(meal);
    const plannedFoodId = plannedFood.foodId ?? plannedFood.id;
    const recordFoodId = record.food?.id ?? record.food?.foodId;

    if (plannedFoodId != null && recordFoodId != null) {
        return String(plannedFoodId) === String(recordFoodId);
    }

    const plannedFoodName = String(
        plannedFood.name ?? plannedFood.foodName ?? ""
    ).trim().toLowerCase();
    const recordFoodName = getRecordFoodName(record).trim().toLowerCase();

    return plannedFoodName !== "" && plannedFoodName === recordFoodName;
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

function isRecordEdited(record) {
    return record.isEdited === true;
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

function createCompletedRecordCard(record, plannedMeal = null) {

    const mealType = getMealType(record);

    const time = record.eaten === true
        ? getRecordTime(record)
        : plannedMeal
            ? getPlannedMealTime(plannedMeal)
            : getRecordTime(record);

    const foodName = getRecordFoodName(record);
    const eaten = isRecordEaten(record);
    const calories = getRecordCalories(record);
    const servings = Number(record.servings) || 0;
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
                    ${!eaten && (!isRecordEdited(record) || plannedMeal) ? " · PLANNED" : ""}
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


function createRepeatRecordButton(record) {
    const foodName = getRecordFoodName(record);

    return `
        <button
            type="button"
            class="repeat-meal-button"
            data-action="repeat-record"
            data-record-id="${escapeHTML(record.id)}"
            aria-label="Add another ${escapeHTML(foodName)}"
            title="Add another ${escapeHTML(foodName)}"
        >+</button>
    `;
}

function createPlannedRepeatButton(meal) {
    const food = getPlannedFood(meal);
    const plannedMealId = meal.plannedMealId ?? meal.id;

    return `
        <button
            type="button"
            class="repeat-meal-button"
            data-action="repeat-planned-meal"
            data-planned-meal-id="${escapeHTML(plannedMealId)}"
            aria-label="Add another ${escapeHTML(food.name || "planned meal")}"
            title="Add another ${escapeHTML(food.name || "planned meal")}"
        >+</button>
    `;
}


function createCompletedRecordGroupCard(records, plannedMeal = null) {
    const getPlannedMealForRecord = record =>
        plannedMeal &&
        String(getRecordPlannedMealId(record)) ===
            String(plannedMeal.plannedMealId ?? plannedMeal.id)
            ? plannedMeal
            : null;

    if (records.length === 1) {
        return `
            <div class="meal-record-row">
                ${createCompletedRecordCard(
                    records[0],
                    getPlannedMealForRecord(records[0])
                )}
                ${createRepeatRecordButton(records[0])}
            </div>
        `;
    }

    const orderedRecords = [...records].sort((a, b) =>
        String(a.consumedAt).localeCompare(String(b.consumedAt))
    );
    const latestRecord = orderedRecords[orderedRecords.length - 1];
    const foodName = getRecordFoodName(latestRecord);
    const latestTime = getRecordTime(latestRecord);
    const eatenRecords = orderedRecords.filter(isRecordEaten);
    const eatenCount = eatenRecords.length;
    const eatenServings = eatenRecords.reduce(
        (total, record) => total + (Number(record.servings) || 0),
        0
    );
    const eatenCalories = eatenRecords.reduce(
        (total, record) => total + getRecordCalories(record),
        0
    );
    const mealType = getMealType(latestRecord);
    const countLabel = `${records.length} ${records.length === 1 ? "log" : "logs"}`;
    const eatenLabel = `${eatenCount} of ${records.length} eaten`;
    const servingLabel = `${formatNumber(eatenServings)} eaten servings`;
    const latestLabel = latestTime ? `Last logged ${latestTime}` : "Last logged";

    return `
        <div class="meal-record-row meal-record-group-row">
            <details class="meal-record-group">
                <summary
                    class="meal-record-card meal-record-group-summary"
                    aria-label="${escapeHTML(foodName)}, ${countLabel}, ${eatenLabel}, ${servingLabel}, ${formatNumber(eatenCalories)} kcal, ${latestLabel}; expand to review individual logs"
                >
                    <span class="record-completion-checkbox${eatenCount === records.length ? " checked" : ""} group-completion-indicator" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none">
                            <path
                                d="M5 12.5L10 17L19 7"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                    </span>
                    <span class="record-information">
                        <span class="record-meal-type">
                            ${escapeHTML(mealType)} · ${escapeHTML(latestLabel)} · ${countLabel} · ${eatenLabel}
                        </span>
                        <span class="record-food-name">${escapeHTML(foodName)}</span>
                        <span class="record-description">
                            ${servingLabel} · ${formatNumber(eatenCalories)} kcal
                        </span>
                    </span>
                    <span class="chevron meal-record-group-chevron" aria-hidden="true"></span>
                </summary>
                <div class="meal-record-group-entries">
                    ${orderedRecords.map(record =>
            createCompletedRecordCard(
                record,
                getPlannedMealForRecord(record)
            )
        ).join("")}
                </div>
            </details>
            ${createRepeatRecordButton(latestRecord)}
        </div>
    `;
}

function groupRecords(records) {
    const groups = new Map();

    records.forEach(record => {
        const plannedMealId = getRecordPlannedMealId(record);
        const foodId = record.food?.id ?? record.food?.foodId;
        const nutrition = record.nutritionPerServing || {};
        const identity = plannedMealId != null
            ? ["planned", plannedMealId]
            : foodId != null
                ? [
                    "food",
                    foodId,
                    getMealType(record),
                    nutrition.calories,
                    nutrition.proteinGrams,
                    nutrition.carbohydrateGrams,
                    nutrition.fatGrams
                ]
                : [
                    "manual",
                    getMealType(record),
                    getRecordFoodName(record).trim().toLowerCase(),
                    nutrition.calories,
                    nutrition.proteinGrams,
                    nutrition.carbohydrateGrams,
                    nutrition.fatGrams
                ];
        const key = JSON.stringify(identity);

        if (!groups.has(key)) {
            groups.set(key, []);
        }
        groups.get(key).push(record);
    });

    return Array.from(groups.values());
}


// ==========================================
// RENDER PLANNED MEAL CARD
// ==========================================


function createPlannedMealCard(meal, includeRepeatButton = true) {
    const mealType = getMealType(meal);
    const food = getPlannedFood(meal);

    const foodName = food.name || "Planned meal";
    const calories = Number(food.calories) || 0;
    const time = meal.time || meal.scheduledTime || "";

    const plannedMealId = meal.plannedMealId ?? meal.id;
    const futureDay = isFutureDay();

    const recordLink =
        `home_edit_record.html?plannedMealId=${encodeURIComponent(plannedMealId)}` +
        `&date=${formatDateKey(selectedDate)}`;

    const checkbox = `
            <button
                type="button"
                class="record-completion-checkbox"
                data-action="log-planned"
                data-planned-meal-id="${escapeHTML(plannedMealId)}"
                aria-label="Mark as eaten: ${escapeHTML(foodName)}"
                title="${futureDay
            ? 'You can mark this meal as eaten on its date'
            : 'Mark as eaten'}"
                ${futureDay ? 'disabled aria-disabled="true"' : ''}
            ></button>
        `;

    return `
        <div class="meal-record-row">
            <article
                class="meal-record-card"
                data-record-link="${escapeHTML(recordLink)}"
                role="link"
                tabindex="0"
                aria-label="Edit ${escapeHTML(foodName)}"
            >
                ${checkbox}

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
            ${includeRepeatButton ? createPlannedRepeatButton(meal) : ""}
        </div>
    `;
}

function createPlannedMealRecordGroupCard(meal, records) {
    const orderedRecords = [...records].sort((a, b) =>
        String(a.consumedAt).localeCompare(String(b.consumedAt))
    );
    const latestRecord = orderedRecords[orderedRecords.length - 1];
    const food = getPlannedFood(meal);
    const foodName = food.name || getRecordFoodName(latestRecord);
    const eatenCount = orderedRecords.filter(isRecordEaten).length;
    const eatenRecords = orderedRecords.filter(isRecordEaten);
    const eatenServings = eatenRecords.reduce(
        (total, record) => total + (Number(record.servings) || 0),
        0
    );
    const eatenCalories = eatenRecords.reduce(
        (total, record) => total + getRecordCalories(record),
        0
    );
    const countLabel = `${orderedRecords.length} ${
        orderedRecords.length === 1 ? "log" : "logs"
    }`;
    const eatenLabel = `${eatenCount} of ${orderedRecords.length} eaten`;
    const latestTime = getRecordTime(latestRecord);
    const latestLabel = latestTime ? `Last logged ${latestTime}` : "Last logged";
    const mealType = getMealType(meal);

    return `
        <div class="meal-record-row meal-record-group-row">
            <details class="meal-record-group">
                <summary
                    class="meal-record-card meal-record-group-summary"
                    aria-label="${escapeHTML(foodName)}, planned meal, ${countLabel}, ${eatenLabel}, ${formatNumber(eatenCalories)} kcal; expand to review the planned meal and individual logs"
                >
                    <span class="record-completion-checkbox${eatenCount === orderedRecords.length ? " checked" : ""} group-completion-indicator" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none">
                            <path
                                d="M5 12.5L10 17L19 7"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                    </span>
                    <span class="record-information">
                        <span class="record-meal-type">
                            ${escapeHTML(mealType)} · PLANNED · ${escapeHTML(latestLabel)} · ${countLabel} · ${eatenLabel}
                        </span>
                        <span class="record-food-name">${escapeHTML(foodName)}</span>
                        <span class="record-description">
                            Plan ${formatNumber(food.calories)} kcal · ${formatNumber(eatenServings)} eaten servings · ${formatNumber(eatenCalories)} kcal eaten
                        </span>
                    </span>
                    <span class="chevron meal-record-group-chevron" aria-hidden="true"></span>
                </summary>
                <div class="meal-record-group-entries">
                    ${createPlannedMealCard(meal, false)}
                    ${orderedRecords.map(record => `
                        <div class="meal-record-row">
                            ${createCompletedRecordCard(record)}
                        </div>
                    `).join("")}
                </div>
            </details>
            ${createPlannedRepeatButton(meal)}
        </div>
    `;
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
        const plannedMealId = meal.plannedMealId ?? meal.id;
        const linkedRecords = currentRecords.filter(record =>
            String(getRecordPlannedMealId(record)) === String(plannedMealId)
        );
        const matchingUnlinkedRecords = currentRecords.filter(record =>
            !usedRecordIds.has(String(record.id)) &&
            getRecordPlannedMealId(record) == null &&
            isRecordForPlannedFood(record, meal)
        );
        const recordsForMeal = [...linkedRecords, ...matchingUnlinkedRecords];

        if (recordsForMeal.length > 0) {
            recordsForMeal.forEach(record =>
                usedRecordIds.add(String(record.id))
            );
            renderedCards.push({
                mealType: getMealType(recordsForMeal[0]),
                time: getMealTimeMinutes(recordsForMeal[0]),
                html: linkedRecords.length > 0
                    ? createCompletedRecordGroupCard(recordsForMeal, meal)
                    : createPlannedMealRecordGroupCard(meal, recordsForMeal)
            });
        } else {
            renderedCards.push({
                mealType: getMealType(meal),
                time: getMealTimeMinutes(meal),
                html: createPlannedMealCard(meal)
            });
        }
    });


    // Add records that are not linked to any planned meal.

    const extraRecords = currentRecords.filter(record => {

        return !usedRecordIds.has(String(record.id));

    });


    groupRecords(extraRecords).forEach(group => {
        const latestRecord = group.reduce((latest, record) =>
            String(record.consumedAt).localeCompare(String(latest.consumedAt)) > 0
                ? record
                : latest
        );

        renderedCards.push({
            mealType: getMealType(latestRecord),
            time: getMealTimeMinutes(latestRecord),
            html: createCompletedRecordGroupCard(group)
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

    let previousMealType = null;

    mealRecordsContainer.innerHTML = renderedCards
        .map(card => {
            const currentMealType = card.mealType;

            const separator =
                previousMealType !== null &&
                    previousMealType !== currentMealType
                    ? '<div class="meal-category-divider" aria-hidden="true"></div>'
                    : "";

            previousMealType = currentMealType;

            return separator + card.html;
        })
        .join("");


    homeEmptyState.hidden = renderedCards.length > 0;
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
// MARK PLANNED MEAL AS EATEN
// Creates a food record linked to the planned meal, so the
// planned vs. actual comparison is available afterwards.
// ==========================================

async function logPlannedMeal(button) {
    const plannedMealId = button.dataset.plannedMealId;
    const meal = getPlannedMeals().find(item =>
        String(item.plannedMealId ?? item.id) === String(plannedMealId)
    );
    if (!meal || isFutureDay()) {
        return;
    }

    const food = getPlannedFood(meal);
    const isToday = isSameDate(selectedDate, new Date());
    const now = new Date();
    const time = isToday
        ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
        : String(meal.time || "12:00").padStart(5, "0");

    button.disabled = true;
    try {
        const servings = Number(food.servings) || 1;
        const common = {
            eaten: true, mealType: getMealType(meal),
            plannedMealId: Number(plannedMealId), servings,
            consumedAt: `${formatDateKey(selectedDate)}T${time}:00`
        };
        if (food.foodId != null) {
            await foodRecordApi.createRecord({ ...common, foodId: food.foodId });
        } else {
            await foodRecordApi.createManualRecord({
                ...common, customFoodName: food.name,
                manualNutrition: {
                    calories: (Number(food.calories) || 0) / servings,
                    proteinGrams: (Number(food.protein) || 0) / servings,
                    carbohydrateGrams: (Number(food.carbs) || 0) / servings,
                    fatGrams: (Number(food.fat) || 0) / servings
                }
            });
        }

        const response = await foodRecordApi.getRecords(
            formatDateKey(selectedDate)
        );
        currentRecords = normalizeRecordsResponse(response);

        renderMealRecords();
        renderNutritionSummary();
    } catch (error) {
        console.error("Failed to record planned meal:", error);
        button.disabled = false;
        alert(error.message || "Unable to record this meal.");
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

        const groupDetails = card?.closest("details.meal-record-group");
        const wasGroupOpen = Boolean(groupDetails?.open);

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
            const updatedGroupDetails =
                updatedCard?.closest("details.meal-record-group");

            if (updatedGroupDetails) {
                updatedGroupDetails.open = wasGroupOpen;
            }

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


function openRepeatRecord(button) {
    const record = currentRecords.find(
        item => String(item.id) === String(button.dataset.recordId)
    );

    if (!record) {
        return;
    }

    const now = new Date();
    const params = new URLSearchParams({
        date: formatDateKey(selectedDate),
        mealType: getMealType(record),
        time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    });
    params.set("additional", "1");
    params.set("servings", Number(record.servings) || 1);

    const foodId = record.food?.id ?? record.food?.foodId;
    if (foodId != null) {
        params.set("foodId", foodId);
        window.location.href = `home_record_meal.html?${params.toString()}`;
        return;
    }

    const nutrition = record.nutritionPerServing || {};
    params.set("foodName", getRecordFoodName(record));
    params.set("calories", nutrition.calories ?? "0");
    params.set("proteinGrams", nutrition.proteinGrams ?? "0");
    params.set("carbohydrateGrams", nutrition.carbohydrateGrams ?? "0");
    params.set("fatGrams", nutrition.fatGrams ?? "0");
    window.location.href = `home_record_meal_manual.html?${params.toString()}`;
}

function openAdditionalPlannedMeal(button) {
    const meal = getPlannedMeals().find(item =>
        String(item.plannedMealId ?? item.id) ===
        String(button.dataset.plannedMealId)
    );

    if (!meal) {
        return;
    }

    const food = getPlannedFood(meal);
    const now = new Date();
    const params = new URLSearchParams({
        date: formatDateKey(selectedDate),
        mealType: getMealType(meal),
        time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    });
    params.set("additional", "1");
    const servings = Number(food.servings) || 1;
    params.set("servings", servings);

    if (food.foodId != null) {
        params.set("foodId", food.foodId);
        window.location.href = `home_record_meal.html?${params.toString()}`;
        return;
    }

    params.set("foodName", food.name || "Planned meal");
    params.set("calories", (Number(food.calories) || 0) / servings);
    params.set("proteinGrams", (Number(food.protein) || 0) / servings);
    params.set("carbohydrateGrams", (Number(food.carbs) || 0) / servings);
    params.set("fatGrams", (Number(food.fat) || 0) / servings);
    window.location.href = `home_record_meal_manual.html?${params.toString()}`;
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

    const repeatButton = event.target.closest(
        '[data-action="repeat-record"]'
    );

    if (repeatButton) {
        event.stopPropagation();
        openRepeatRecord(repeatButton);
        return;
    }

    const repeatPlannedButton = event.target.closest(
        '[data-action="repeat-planned-meal"]'
    );

    if (repeatPlannedButton) {
        event.stopPropagation();
        openAdditionalPlannedMeal(repeatPlannedButton);
        return;
    }

    const logButton = event.target.closest(
        '[data-action="log-planned"]'
    );

    if (logButton) {
        event.stopPropagation();
        logPlannedMeal(logButton);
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
 * A food record opens the edit screen; a planned meal opens the record
 * screen with the planned food selected, so it can be changed first.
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

    const plannedCard = target.closest(
        ".meal-record-card[data-record-link]"
    );

    if (plannedCard) {
        window.location.href = plannedCard.dataset.recordLink;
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