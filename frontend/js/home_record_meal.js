// ==========================================
// HOME - RECORD A MEAL (UC-08)
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const mealTypeButtons = document.querySelectorAll(".meal-type-chip");

const consumedDateInput = document.getElementById("consumedDate");
const consumedTimeInput = document.getElementById("consumedTime");

const plannedMealCard = document.getElementById("plannedMealCard");
const plannedMealLabel = document.getElementById("plannedMealLabel");
const plannedMealName = document.getElementById("plannedMealName");
const plannedMealNutrition = document.getElementById("plannedMealNutrition");
const usePlannedButton = document.getElementById("usePlannedButton");

const foodSearchInput = document.getElementById("foodSearchInput");
const clearSearchButton = document.getElementById("clearSearchButton");
const foodSearchResults = document.getElementById("foodSearchResults");
const searchMessage = document.getElementById("searchMessage");

const selectedFoodSection = document.getElementById("selectedFoodSection");
const selectedFoodName = document.getElementById("selectedFoodName");
const selectedFoodDetails = document.getElementById("selectedFoodDetails");
const removeSelectedFoodButton = document.getElementById("removeSelectedFoodButton");

const portionValue = document.getElementById("portionValue");
const decreasePortionButton = document.getElementById("decreasePortionButton");
const increasePortionButton = document.getElementById("increasePortionButton");

const calculatedCalories = document.getElementById("calculatedCalories");
const calculatedProtein = document.getElementById("calculatedProtein");
const calculatedCarbs = document.getElementById("calculatedCarbs");
const calculatedFat = document.getElementById("calculatedFat");

const recordMealButton = document.getElementById("recordMealButton");
const recordMessage = document.getElementById("recordMessage");


// ==========================================
// PAGE STATE
// ==========================================

let selectedMealType = "DINNER";

let selectedFood = null;

let selectedPortion = 0;

let currentMealPlan = null;

let plannedMeal = null;

let searchTimeout = null;

let currentSearchRequest = 0;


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


function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-US", {
        maximumFractionDigits: 1
    });
}


function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function getLocalTimeString(date = new Date()) {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${hours}:${minutes}`;
}


function showRecordMessage(message, type = "error") {
    recordMessage.textContent = message;
    recordMessage.className = `record-message ${type}`;
    recordMessage.hidden = false;
}


function hideRecordMessage() {
    recordMessage.hidden = true;
    recordMessage.textContent = "";
}


function getMealTypeLabel(mealType) {
    return mealType.charAt(0) + mealType.slice(1).toLowerCase();
}


// ==========================================
// INITIALIZE DATE AND TIME
// ==========================================

function initializeDateTime() {
    const params = new URLSearchParams(window.location.search);
    const now = new Date();

    consumedDateInput.value =
        params.get("date") || getLocalDateString(now);

    consumedTimeInput.value =
        params.get("time") || getLocalTimeString(now);

    // The back button returns to the day the meal is recorded for.
    const backLink = document.querySelector(".record-meal-header .back-button");

    if (backLink) {
        backLink.href = `home.html?date=${encodeURIComponent(consumedDateInput.value)}`;
    }
}


// ==========================================
// MEAL TYPE SELECTOR
// ==========================================

function updateMealType(mealType) {
    selectedMealType = mealType;

    mealTypeButtons.forEach(button => {
        const isActive = button.dataset.mealType === mealType;

        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });

    loadPlannedMeal();
}


mealTypeButtons.forEach(button => {
    button.addEventListener("click", () => {
        updateMealType(button.dataset.mealType);
    });
});


// ==========================================
// LOAD THE MEAL PLAN OF THE SELECTED DATE (API)
// ==========================================

// Planned meal currently linked to the selected food (sent as plannedMealId).
let linkedPlannedMealId = null;

// Planned meal card opened from Home (?plannedMealId=...).
const requestedPlannedMealId =
    new URLSearchParams(window.location.search).get("plannedMealId");

const requestedFoodId =
    new URLSearchParams(window.location.search).get("foodId");

// Planned meals of the date that already have a food record.
let loggedPlannedMealIds = new Set();

let planRequestCounter = 0;

/**
 * Loads the ACTIVE plan of the selected date and the records of that
 * date, so the card can suggest the planned food that is not logged yet.
 */
async function loadMealPlanForDate() {
    const requestId = ++planRequestCounter;
    const date = consumedDateInput.value;

    currentMealPlan = null;
    loggedPlannedMealIds = new Set();

    if (!date) {
        loadPlannedMeal();
        return;
    }

    try {
        const [detail, records] = await Promise.all([
            mealPlanApi.getActivePlanForDate(date),
            foodRecordApi.getRecords(date)
        ]);

        if (requestId !== planRequestCounter) {
            return;
        }

        currentMealPlan = detail;

        (records || []).forEach(record => {
            const plannedId = record.comparison?.plannedMealId;
            if (plannedId != null) {
                loggedPlannedMealIds.add(String(plannedId));
            }
        });

    } catch (error) {
        console.error("Failed to load the meal plan of this date:", error);
    }

    loadPlannedMeal();
}


function loadPlannedMeal() {
    plannedMeal = null;

    const meals = (currentMealPlan?.meals || [])
        .filter(meal => meal.slot === selectedMealType);

    // The planned meal opened from Home, else the first planned food of
    // this slot that has not been logged yet.
    plannedMeal =
        meals.find(meal => String(meal.id) === String(requestedPlannedMealId)) ||
        meals.find(meal => !loggedPlannedMealIds.has(String(meal.id))) ||
        null;

    if (!plannedMeal) {
        plannedMealCard.hidden = true;
        return;
    }

    plannedMealLabel.textContent =
        `PLANNED ${selectedMealType}`;

    const servings = Number(plannedMeal.servings) || 1;

    plannedMealName.textContent = servings === 1
        ? plannedMeal.foodName
        : `${plannedMeal.foodName} · ${formatNumber(servings)} servings`;

    plannedMealNutrition.textContent =
        `${formatNumber(plannedMeal.calories)} kcal · P ${formatNumber(plannedMeal.proteinGrams)}g · C ${formatNumber(plannedMeal.carbohydrateGrams)}g · F ${formatNumber(plannedMeal.fatGrams)}g`;

    plannedMealCard.hidden = false;
}


consumedDateInput.addEventListener("change", loadMealPlanForDate);


// ==========================================
// FOOD SEARCH
// ==========================================

function normalizeFoodResponse(response) {
    if (Array.isArray(response)) {
        return response;
    }

    if (Array.isArray(response?.items)) {
        return response.items;
    }

    if (Array.isArray(response?.data)) {
        return response.data;
    }

    return [];
}


function showSearchMessage(message) {
    searchMessage.textContent = message;
    searchMessage.hidden = false;
}


function hideSearchMessage() {
    searchMessage.hidden = true;
    searchMessage.textContent = "";
}


function getFoodUnit(food) {
    return food.servingUnit || "serving";
}


function getFoodServingSize(food) {
    return Number(food.servingSize) > 0
        ? Number(food.servingSize)
        : 1;
}


function getFoodNutritionDetails(food) {
    const unit = getFoodUnit(food);

    return `per ${formatNumber(getFoodServingSize(food))} ${unit} · P ${formatNumber(food.proteinGrams)}g · C ${formatNumber(food.carbohydrateGrams)}g · F ${formatNumber(food.fatGrams)}g`;
}


function renderFoodSearchResults(foods) {
    foodSearchResults.innerHTML = "";

    if (foods.length === 0) {
        foodSearchResults.hidden = true;
        showSearchMessage("No matching foods found. Press Enter to enter nutrition manually.");
        return;
    }

    hideSearchMessage();

    foodSearchResults.innerHTML = foods.map(food => `
        <button
            type="button"
            class="food-result-item"
            data-food-id="${escapeHTML(food.id)}"
        >

            <span class="food-result-icon">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M3 4V10C3 11.7 4.3 13 6 13V21M6 4V9M9 4V9C9 11.2 7.7 13 6 13M15 4V21M15 4C18 6 20 9 20 12V13H15"
                        stroke="currentColor"
                        stroke-width="1.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </span>

            <span class="food-result-information">
                <span class="food-result-name">
                    ${escapeHTML(food.name)}
                </span>

                <span class="food-result-details">
                    ${escapeHTML(getFoodNutritionDetails(food))}
                </span>
            </span>

            <span class="food-result-calories">
                ${formatNumber(food.calories)} kcal
            </span>

        </button>
    `).join("");

    foodSearchResults.hidden = false;
}


async function searchFoods(query) {
    const requestId = ++currentSearchRequest;

    try {
        showSearchMessage("Searching foods...");
        foodSearchResults.hidden = true;

        const response = await foodApi.searchFoods(query, 0, 20);

        // Ignore older responses if a newer search has started.
        if (requestId !== currentSearchRequest) {
            return null;
        }

        const foods = normalizeFoodResponse(response);

        renderFoodSearchResults(foods);

        return foods;

    } catch (error) {
        if (requestId !== currentSearchRequest) {
            return null;
        }

        console.error("Food search failed:", error);

        showSearchMessage(
            error.message || "Unable to search foods. Please try again."
        );

        return null;
    }
}


foodSearchInput.addEventListener("input", () => {
    const query = foodSearchInput.value.trim();

    clearSearchButton.hidden = query.length === 0;

    hideSearchMessage();

    if (searchTimeout) {
        clearTimeout(searchTimeout);
    }

    // Invalidate any previous request immediately.
    currentSearchRequest++;

    if (query.length < 2) {
        foodSearchResults.hidden = true;
        foodSearchResults.innerHTML = "";

        if (query.length === 1) {
            showSearchMessage("Enter at least 2 characters to search.");
        } else {
            hideSearchMessage();
        }

        return;
    }

    searchTimeout = setTimeout(() => {
        searchFoods(query);
    }, 300);
});

foodSearchInput.addEventListener("keydown", async event => {
    if (event.key !== "Enter") {
        return;
    }

    event.preventDefault();

    const query = foodSearchInput.value.trim();

    if (query.length < 2) {
        return;
    }

    // Cancel the pending debounced search.
    if (searchTimeout) {
        clearTimeout(searchTimeout);
        searchTimeout = null;
    }

    // Search immediately when the user presses Enter.
    const foods = await searchFoods(query);

    // Navigate only if the search completed successfully
    // and returned no matching foods.
    if (
        foods !== null &&
        foods.length === 0 &&
        foodSearchInput.value.trim() === query
    ) {
        const params = new URLSearchParams({
            foodName: query,
            mealType: selectedMealType,
            date: consumedDateInput.value,
            time: consumedTimeInput.value
        });

        window.location.href =
            `home_record_meal_manual.html?${params.toString()}`;
    }
});

clearSearchButton.addEventListener("click", () => {
    foodSearchInput.value = "";

    clearSearchButton.hidden = true;

    foodSearchResults.hidden = true;
    foodSearchResults.innerHTML = "";

    hideSearchMessage();

    foodSearchInput.focus();
});


// ==========================================
// SELECT FOOD
// ==========================================

function selectFood(food) {
    selectedFood = food;

    // A food picked from search is not linked to the plan.
    linkedPlannedMealId = null;

    // Start with one serving.
    selectedPortion = getFoodServingSize(food);

    foodSearchResults.hidden = true;
    foodSearchResults.innerHTML = "";

    foodSearchInput.value = food.name || "";

    clearSearchButton.hidden = false;

    selectedFoodSection.hidden = false;

    selectedFoodName.textContent =
        food.name || "Unnamed food";

    selectedFoodDetails.textContent =
        getFoodNutritionDetails(food);

    showPreferenceWarning();

    recordMealButton.disabled = false;

    hideRecordMessage();

    renderCalculatedNutrition();
}


async function handleFoodSelection(foodId) {
    try {
        showSearchMessage("Loading food details...");

        const food = await foodApi.getFood(foodId);

        if (!food) {
            throw new Error("Food details could not be loaded.");
        }

        selectFood(food);

        hideSearchMessage();

    } catch (error) {
        console.error("Failed to load selected food:", error);

        showSearchMessage(
            error.message || "Unable to load this food."
        );
    }
}


foodSearchResults.addEventListener("click", event => {
    const resultButton = event.target.closest("[data-food-id]");

    if (!resultButton) {
        return;
    }

    const foodId = resultButton.dataset.foodId;

    handleFoodSelection(foodId);
});


// ==========================================
// USE PLANNED FOOD
// ==========================================

usePlannedButton.addEventListener("click", async () => {
    if (!plannedMeal) {
        return;
    }

    try {
        const foodDetails = await foodApi.getFood(plannedMeal.foodId);

        selectFood(foodDetails);

        // Use the planned portion and link the record to the planned meal,
        // so Home can compare planned and actual intake.
        selectedPortion =
            getFoodServingSize(foodDetails) * (Number(plannedMeal.servings) || 1);
        linkedPlannedMealId = plannedMeal.id;

        updatePortionDisplay();
        hideRecordMessage();

    } catch (error) {
        console.error("Failed to load planned food:", error);

        showRecordMessage(
            error.message || "Unable to load the planned food."
        );
    }
});


// ==========================================
// PORTION CALCULATION
// ==========================================

function getPortionStep(food) {
    const unit = getFoodUnit(food).toLowerCase();

    if (unit === "g" || unit === "gram" || unit === "grams") {
        return 50;
    }

    if (unit === "ml" || unit === "milliliter") {
        return 50;
    }

    return 0.5;
}


function getPortionPrecision(value) {
    return Number.isInteger(value) ? 0 : 1;
}


function updatePortionDisplay() {
    if (!selectedFood) {
        return;
    }

    const unit = getFoodUnit(selectedFood);

    portionValue.textContent =
        `${formatNumber(selectedPortion)} ${unit}`;

    decreasePortionButton.disabled =
        selectedPortion <= 0;

    renderCalculatedNutrition();
}


function changePortion(direction) {
    if (!selectedFood) {
        return;
    }

    const step = getPortionStep(selectedFood);

    const nextValue =
        selectedPortion + direction * step;

    selectedPortion = Math.max(
        step,
        Number(nextValue.toFixed(getPortionPrecision(step)))
    );

    updatePortionDisplay();
}


decreasePortionButton.addEventListener("click", () => {
    changePortion(-1);
});


increasePortionButton.addEventListener("click", () => {
    changePortion(1);
});


// ==========================================
// CALCULATED NUTRITION
// ==========================================

function calculateNutrition(food, servings) {
    return {
        calories: (Number(food.calories) || 0) * servings,

        proteinGrams:
            (Number(food.proteinGrams) || 0) * servings,

        carbohydrateGrams:
            (Number(food.carbohydrateGrams) || 0) * servings,

        fatGrams:
            (Number(food.fatGrams) || 0) * servings
    };
}


function getSelectedServings() {
    if (!selectedFood) {
        return 0;
    }

    const servingSize = getFoodServingSize(selectedFood);

    return selectedPortion / servingSize;
}


function renderCalculatedNutrition() {
    if (!selectedFood) {
        return;
    }

    const servings = getSelectedServings();

    const nutrition = calculateNutrition(
        selectedFood,
        servings
    );

    portionValue.textContent =
        `${formatNumber(selectedPortion)} ${getFoodUnit(selectedFood)}`;

    calculatedCalories.textContent =
        formatNumber(nutrition.calories);

    calculatedProtein.textContent =
        `${formatNumber(nutrition.proteinGrams)} g`;

    calculatedCarbs.textContent =
        `${formatNumber(nutrition.carbohydrateGrams)} g`;

    calculatedFat.textContent =
        `${formatNumber(nutrition.fatGrams)} g`;
}


// ==========================================
// REMOVE SELECTED FOOD
// ==========================================

// ==========================================
// DISLIKED FOOD / ALLERGY WARNING
// ==========================================

async function loadPreferences() {
    await preferenceWarning.load();
    showPreferenceWarning();
}


function showPreferenceWarning() {
    const message = selectedFood
        ? preferenceWarning.check({ foodId: selectedFood.id, name: selectedFood.name })
        : "";

    preferenceWarning.render(selectedFoodDetails, message);
}


function removeSelectedFood() {
    selectedFood = null;
    selectedPortion = 0;
    linkedPlannedMealId = null;
    showPreferenceWarning();

    selectedFoodSection.hidden = true;

    recordMealButton.disabled = true;

    foodSearchInput.value = "";

    clearSearchButton.hidden = true;

    foodSearchResults.hidden = true;
    foodSearchResults.innerHTML = "";

    hideSearchMessage();
    hideRecordMessage();
}


removeSelectedFoodButton.addEventListener(
    "click",
    removeSelectedFood
);


// ==========================================
// RECORD MEAL
// ==========================================

function createConsumedAt() {
    const date = consumedDateInput.value;
    const time = consumedTimeInput.value;

    if (!date || !time) {
        throw new Error("Please select both date and time.");
    }

    return `${date}T${time}:00`;
}


function createRecordRequest() {
    if (!selectedFood || !selectedFood.id) {
        throw new Error("Please select a food first.");
    }

    if (selectedPortion <= 0) {
        throw new Error("Portion must be greater than zero.");
    }

    const servings = getSelectedServings();

    return {
        mealType: selectedMealType,

        foodId: selectedFood.id,

        plannedMealId: linkedPlannedMealId,

        servings: Number(servings.toFixed(4)),

        consumedAt: createConsumedAt()
    };
}


async function submitFoodRecord() {
    hideRecordMessage();

    let requestData;

    try {
        requestData = createRecordRequest();

    } catch (error) {
        showRecordMessage(error.message);
        return;
    }

    try {
        recordMealButton.disabled = true;
        recordMealButton.textContent = "Recording...";

        await foodRecordApi.createRecord(requestData);

        // Return to the daily meals screen after success.
        window.location.href = `home.html?date=${encodeURIComponent(consumedDateInput.value)}`;

    } catch (error) {
        console.error("Failed to record meal:", error);

        showRecordMessage(
            error.message || "Unable to record this meal. Please try again."
        );

        recordMealButton.disabled = false;
        recordMealButton.textContent = "Record Meal";
    }
}


recordMealButton.addEventListener(
    "click",
    submitFoodRecord
);


// ==========================================
// INITIALIZE
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    initializeDateTime();

    const params = new URLSearchParams(window.location.search);

    const initialMealType =
        params.get("mealType") || "DINNER";

    updateMealType(initialMealType);

    loadPreferences();

    loadMealPlanForDate().then(async () => {
        if (requestedFoodId) {
            plannedMealCard.hidden = true;
            await handleFoodSelection(requestedFoodId);

            const plannedMealId = Number(requestedPlannedMealId);
            if (Number.isSafeInteger(plannedMealId) && plannedMealId > 0) {
                linkedPlannedMealId = plannedMealId;
            }
            return;
        }

        // Opened from a planned meal on Home: select it straight away.
        if (
            requestedPlannedMealId &&
            plannedMeal &&
            String(plannedMeal.id) === String(requestedPlannedMealId)
        ) {
            usePlannedButton.click();
        }
    });

    selectedFoodSection.hidden = true;

    foodSearchResults.hidden = true;

    recordMealButton.disabled = true;

});