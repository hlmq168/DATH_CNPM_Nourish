// ==========================================
// HOME - EDIT FOOD RECORD (UC-08)
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const backButton =
    document.getElementById("backButton");

const recordSubtitle =
    document.getElementById("recordSubtitle");

const mealTypeButtons =
    document.querySelectorAll(".meal-type-chip");

const foodName =
    document.getElementById("foodName");

const foodNutrition =
    document.getElementById("foodNutrition");

const swapFoodButton =
    document.getElementById("swapFoodButton");

const foodSearchPanel =
    document.getElementById("foodSearchPanel");

const foodSearchInput =
    document.getElementById("foodSearchInput");

const foodSearchMessage =
    document.getElementById("foodSearchMessage");

const foodSearchResults =
    document.getElementById("foodSearchResults");

const portionValue =
    document.getElementById("portionValue");

const decreasePortionButton =
    document.getElementById("decreasePortionButton");

const increasePortionButton =
    document.getElementById("increasePortionButton");

const consumedDateInput =
    document.getElementById("consumedDate");

const consumedTimeInput =
    document.getElementById("consumedTime");

const calculatedCalories =
    document.getElementById("calculatedCalories");

const calculatedProtein =
    document.getElementById("calculatedProtein");

const calculatedCarbs =
    document.getElementById("calculatedCarbs");

const calculatedFat =
    document.getElementById("calculatedFat");

const nutritionDifference =
    document.getElementById("nutritionDifference");

const editRecordMessage =
    document.getElementById("editRecordMessage");

const saveChangesButton =
    document.getElementById("saveChangesButton");

const deleteRecordButton =
    document.getElementById("deleteRecordButton");

const deleteConfirmation =
    document.getElementById("deleteConfirmation");

const cancelDeleteButton =
    document.getElementById("cancelDeleteButton");

const confirmDeleteButton =
    document.getElementById("confirmDeleteButton");


// ==========================================
// PAGE STATE
// ==========================================

const params = new URLSearchParams(window.location.search);

const recordId = params.get("recordId");

let currentRecord = null;

// "Was" when editing a record; "Planned" when recording a planned meal.
let differenceLabel = "Was";

let selectedMealType = "DINNER";

let selectedFood = null;

let originalFoodId = null;

let selectedPortion = 1;

let perServingNutrition = {
    calories: 0,
    proteinGrams: 0,
    carbohydrateGrams: 0,
    fatGrams: 0
};

let originalCalories = 0;

let searchTimeout = null;

let currentSearchRequest = 0;


// ==========================================
// HELPERS
// ==========================================

// ==========================================
// SAVE BEFORE VERSION FOR COMPARISON
// ==========================================

function saveBeforeVersion(record) {
    const snapshot = {
        id: record.id,
        mealType: record.mealType,

        food: {
            name:
                record.food?.name ||
                record.customFoodName ||
                record.foodName ||
                "Manual food entry"
        },

        servings: Number(record.servings) || 1,
        consumedAt: record.consumedAt,

        nutrition: {
            calories: Number(record.nutrition?.calories) || 0,
            proteinGrams: Number(record.nutrition?.proteinGrams) || 0,
            carbohydrateGrams:
                Number(record.nutrition?.carbohydrateGrams) || 0,
            fatGrams: Number(record.nutrition?.fatGrams) || 0
        }
    };

    sessionStorage.setItem(
        `nourish_record_before_${record.id}`,
        JSON.stringify(snapshot)
    );
}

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


function showMessage(message, type = "error") {

    editRecordMessage.textContent = message;

    editRecordMessage.className =
        `edit-record-message ${type}`;

    editRecordMessage.hidden = false;
}


function hideMessage() {

    editRecordMessage.hidden = true;
    editRecordMessage.textContent = "";
}


function showFoodSearchMessage(message) {

    foodSearchMessage.textContent = message;
    foodSearchMessage.hidden = false;
}


function hideFoodSearchMessage() {

    foodSearchMessage.textContent = "";
    foodSearchMessage.hidden = true;
}


function getMealTypeLabel(mealType) {

    const value = String(mealType || "").toLowerCase();

    return value.charAt(0).toUpperCase() + value.slice(1);
}


function getLocalDateTimeParts(dateTime) {

    if (!dateTime) {
        return {
            date: "",
            time: ""
        };
    }

    // Avoid timezone conversion when the backend
    // returns a local LocalDateTime string.

    const match = String(dateTime).match(
        /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/
    );

    if (match) {
        return {
            date: match[1],
            time: match[2]
        };
    }

    const date = new Date(dateTime);

    if (Number.isNaN(date.getTime())) {
        return {
            date: "",
            time: ""
        };
    }

    const pad = value => String(value).padStart(2, "0");

    return {
        date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
        time: `${pad(date.getHours())}:${pad(date.getMinutes())}`
    };
}


function formatRecordSubtitle(record) {

    const date = new Date(record.consumedAt);

    if (Number.isNaN(date.getTime())) {
        return getMealTypeLabel(record.mealType);
    }

    const time = getLocalDateTimeParts(record.consumedAt).time;

    const dateLabel = date.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short"
    });

    return `${getMealTypeLabel(record.mealType)} · Logged ${time}, ${dateLabel}`;
}


// ==========================================
// MEAL TYPE SELECTOR
// ==========================================

function updateMealType(mealType) {

    selectedMealType = mealType;

    mealTypeButtons.forEach(button => {

        const isActive =
            button.dataset.mealType === mealType;

        button.classList.toggle("active", isActive);

        button.setAttribute(
            "aria-pressed",
            String(isActive)
        );

    });
}


mealTypeButtons.forEach(button => {

    button.addEventListener("click", () => {

        updateMealType(button.dataset.mealType);

    });

});


// ==========================================
// NUTRITION CALCULATION
// ==========================================

function calculateNutrition() {

    return {
        calories:
            perServingNutrition.calories * selectedPortion,

        proteinGrams:
            perServingNutrition.proteinGrams * selectedPortion,

        carbohydrateGrams:
            perServingNutrition.carbohydrateGrams * selectedPortion,

        fatGrams:
            perServingNutrition.fatGrams * selectedPortion
    };
}


function renderNutrition() {

    const nutrition = calculateNutrition();

    calculatedCalories.textContent =
        formatNumber(nutrition.calories);

    calculatedProtein.textContent =
        `${formatNumber(nutrition.proteinGrams)} g`;

    calculatedCarbs.textContent =
        `${formatNumber(nutrition.carbohydrateGrams)} g`;

    calculatedFat.textContent =
        `${formatNumber(nutrition.fatGrams)} g`;


    portionValue.textContent =
        `${formatNumber(selectedPortion)} ${selectedPortion === 1 ? "serving" : "servings"}`;


    decreasePortionButton.disabled =
        selectedPortion <= 0.5;


    // Compare the edited calories with the original record.

    const difference =
        nutrition.calories - originalCalories;

    const absoluteDifference =
        formatNumber(Math.abs(difference));

    if (Math.abs(difference) < 0.01) {

        nutritionDifference.textContent =
            `${differenceLabel} ${formatNumber(originalCalories)} kcal · No calorie change`;

    } else if (difference > 0) {

        nutritionDifference.textContent =
            `${differenceLabel} ${formatNumber(originalCalories)} kcal · +${absoluteDifference} kcal added to today's intake`;

    } else {

        nutritionDifference.textContent =
            `${differenceLabel} ${formatNumber(originalCalories)} kcal · -${absoluteDifference} kcal from today's intake`;

    }
}


// ==========================================
// FOOD INFORMATION
// ==========================================

function renderFoodInformation() {

    if (!selectedFood) {
        return;
    }

    const calories =
        perServingNutrition.calories;

    const protein =
        perServingNutrition.proteinGrams;

    const carbs =
        perServingNutrition.carbohydrateGrams;

    const fat =
        perServingNutrition.fatGrams;


    foodName.textContent =
        selectedFood.name || "Unnamed food";

    foodNutrition.textContent =
        `${formatNumber(calories)} kcal · P ${formatNumber(protein)}g · C ${formatNumber(carbs)}g · F ${formatNumber(fat)}g`;

    // Warn (without blocking) about allergies and disliked foods,
    // for database foods and manually entered ones.
    preferenceWarning.render(
        foodNutrition,
        preferenceWarning.check({
            foodId: selectedFood.id,
            name: selectedFood.name
        })
    );
}


function setPerServingNutrition(nutrition) {

    perServingNutrition = {
        calories: Number(nutrition.calories) || 0,

        proteinGrams:
            Number(nutrition.proteinGrams) || 0,

        carbohydrateGrams:
            Number(nutrition.carbohydrateGrams) || 0,

        fatGrams:
            Number(nutrition.fatGrams) || 0
    };

}


// ==========================================
// LOAD RECORD
// ==========================================

async function loadRecord() {

    if (!recordId) {
        throw new Error("Missing food record ID.");
    }

    saveChangesButton.disabled = true;
    deleteRecordButton.disabled = true;

    const [record] = await Promise.all([
        foodRecordApi.getRecord(recordId),
        preferenceWarning.load()
    ]);

    if (!record) {
        throw new Error("Food record could not be found.");
    }

    currentRecord = record;

    selectedMealType =
        String(record.mealType || "DINNER").toUpperCase();

    selectedPortion =
        Number(record.servings) || 1;

    originalCalories =
        Number(record.nutrition?.calories) || 0;


    updateMealType(selectedMealType);


    const dateTime =
        getLocalDateTimeParts(record.consumedAt);

    consumedDateInput.value = dateTime.date;
    consumedTimeInput.value = dateTime.time;


    // Load database food information when available.

    if (record.food?.id) {

        originalFoodId = record.food.id;

        selectedFood =
            await foodApi.getFood(record.food.id);

        setPerServingNutrition(selectedFood);

    } else {

        // Manual food records store total nutrition.
        // Derive the per-serving values for display.

        originalFoodId = null;

        const servings =
            Number(record.servings) || 1;

        selectedFood = {
            id: null,
            name:
                record.customFoodName ||
                record.foodName ||
                record.food?.name ||
                "Manual food entry"
        };

        setPerServingNutrition({
            calories:
                (Number(record.nutrition?.calories) || 0) / servings,

            proteinGrams:
                (Number(record.nutrition?.proteinGrams) || 0) / servings,

            carbohydrateGrams:
                (Number(record.nutrition?.carbohydrateGrams) || 0) / servings,

            fatGrams:
                (Number(record.nutrition?.fatGrams) || 0) / servings
        });

    }


    recordSubtitle.textContent =
        formatRecordSubtitle(record);

    renderFoodInformation();

    renderNutrition();

    saveChangesButton.disabled = false;
    deleteRecordButton.disabled = false;
}


// ==========================================
// PORTION CONTROLS
// ==========================================

function changePortion(direction) {

    const nextPortion =
        selectedPortion + direction * 0.5;

    selectedPortion = Math.max(
        0.5,
        Math.min(20, Number(nextPortion.toFixed(2)))
    );

    renderNutrition();
}


decreasePortionButton.addEventListener("click", () => {
    changePortion(-1);
});


increasePortionButton.addEventListener("click", () => {
    changePortion(1);
});


// ==========================================
// FOOD SEARCH
// ==========================================

function renderFoodSearchResults(foods) {

    foodSearchResults.innerHTML = "";

    if (foods.length === 0) {

        showFoodSearchMessage("No matching foods found.");

        return;
    }

    hideFoodSearchMessage();

    foodSearchResults.innerHTML = foods.map(food => {

        const calories =
            formatNumber(food.calories);

        const protein =
            formatNumber(food.proteinGrams);

        const carbs =
            formatNumber(food.carbohydrateGrams);

        const fat =
            formatNumber(food.fatGrams);


        return `
            <button
                type="button"
                class="food-search-result"
                data-food-id="${escapeHTML(food.id)}"
            >

                <strong>${escapeHTML(food.name)}</strong>

                <span>
                    ${calories} kcal · P ${protein}g · C ${carbs}g · F ${fat}g
                </span>

            </button>
        `;

    }).join("");

}


async function searchFoods(query) {

    const requestId =
        ++currentSearchRequest;

    try {

        showFoodSearchMessage("Searching foods...");

        foodSearchResults.innerHTML = "";

        const response =
            await foodApi.searchFoods(query, 0, 20);


        // Ignore outdated requests.

        if (requestId !== currentSearchRequest) {
            return;
        }


        const foods =
            normalizeFoodResponse(response);

        renderFoodSearchResults(foods);

    } catch (error) {

        if (requestId !== currentSearchRequest) {
            return;
        }

        console.error("Food search failed:", error);

        showFoodSearchMessage(
            error.message || "Unable to search foods."
        );

    }
}


swapFoodButton.addEventListener("click", () => {

    foodSearchPanel.hidden =
        !foodSearchPanel.hidden;

    if (!foodSearchPanel.hidden) {
        foodSearchInput.focus();
    }

});


foodSearchInput.addEventListener("input", () => {

    const query =
        foodSearchInput.value.trim();

    if (searchTimeout) {
        clearTimeout(searchTimeout);
    }

    currentSearchRequest++;

    if (query.length < 2) {

        foodSearchResults.innerHTML = "";

        if (query.length === 1) {
            showFoodSearchMessage("Enter at least 2 characters.");
        } else {
            hideFoodSearchMessage();
        }

        return;
    }

    searchTimeout = setTimeout(() => {
        searchFoods(query);
    }, 300);

});


foodSearchResults.addEventListener("click", async event => {

    const resultButton =
        event.target.closest("[data-food-id]");

    if (!resultButton) {
        return;
    }

    try {

        const food =
            await foodApi.getFood(resultButton.dataset.foodId);

        if (!food) {
            throw new Error("Food details could not be loaded.");
        }

        selectedFood = food;

        setPerServingNutrition(food);

        foodSearchPanel.hidden = true;

        foodSearchInput.value = "";

        foodSearchResults.innerHTML = "";

        hideFoodSearchMessage();

        renderFoodInformation();

        renderNutrition();

    } catch (error) {

        console.error("Failed to select food:", error);

        showFoodSearchMessage(
            error.message || "Unable to load selected food."
        );

    }

});


// ==========================================
// UPDATE RECORD
// ==========================================

function createUpdateRequest() {

    const date =
        consumedDateInput.value;

    const time =
        consumedTimeInput.value;

    if (!date || !time) {
        throw new Error("Please select both date and time.");
    }

    if (selectedPortion <= 0) {
        throw new Error("Portion must be greater than zero.");
    }

    const requestData = {

        mealType: selectedMealType,

        servings: Number(selectedPortion.toFixed(4)),

        consumedAt: `${date}T${time}:00`

    };


    // Only send foodId when the user changes
    // the original food to another database food.

    if (
        selectedFood?.id &&
        String(selectedFood.id) !== String(originalFoodId)
    ) {
        requestData.foodId = selectedFood.id;
    }


    // Manually entered nutrition (per serving) replaces the food:
    // the backend recalculates the totals from these values.

    if (selectedFood?.manual) {
        requestData.customFoodName = selectedFood.name;
        requestData.manualNutrition = {
            calories: perServingNutrition.calories,
            proteinGrams: perServingNutrition.proteinGrams,
            carbohydrateGrams: perServingNutrition.carbohydrateGrams,
            fatGrams: perServingNutrition.fatGrams
        };
    }


    return requestData;
}


// ==========================================
// MANUAL NUTRITION ENTRY
// ==========================================

const manualEntryButton = document.getElementById("manualEntryButton");
const manualEntryPanel = document.getElementById("manualEntryPanel");
const manualFoodName = document.getElementById("manualFoodName");
const manualCalories = document.getElementById("manualCalories");
const manualProtein = document.getElementById("manualProtein");
const manualCarbs = document.getElementById("manualCarbs");
const manualFat = document.getElementById("manualFat");
const manualEntryError = document.getElementById("manualEntryError");
const manualCancelButton = document.getElementById("manualCancelButton");
const manualApplyButton = document.getElementById("manualApplyButton");


function openManualEntry() {

    // Prefill with the current food so values can be corrected.
    manualFoodName.value = selectedFood?.name || "";
    manualCalories.value = Number(perServingNutrition.calories.toFixed(1));
    manualProtein.value = Number(perServingNutrition.proteinGrams.toFixed(1));
    manualCarbs.value = Number(perServingNutrition.carbohydrateGrams.toFixed(1));
    manualFat.value = Number(perServingNutrition.fatGrams.toFixed(1));

    manualEntryError.hidden = true;
    foodSearchPanel.hidden = true;
    manualEntryPanel.hidden = false;
    manualFoodName.focus();
}


function closeManualEntry() {

    manualEntryPanel.hidden = true;
    manualEntryError.hidden = true;
}


function readManualValue(input, label, max) {

    const raw = input.value.trim();

    if (raw === "") {
        return label === "Calories" ? NaN : 0;
    }

    const value = Number(raw);

    if (!Number.isFinite(value) || value < 0 || value > max) {
        throw new Error(`${label} must be between 0 and ${max}.`);
    }

    return value;
}


function applyManualEntry() {

    try {

        const name = manualFoodName.value.trim();

        if (!name) {
            throw new Error("Please enter a food name.");
        }

        const calories = readManualValue(manualCalories, "Calories", 5000);

        if (Number.isNaN(calories)) {
            throw new Error("Calories are required.");
        }

        const nutrition = {
            calories,
            proteinGrams: readManualValue(manualProtein, "Protein", 500),
            carbohydrateGrams: readManualValue(manualCarbs, "Carbs", 1000),
            fatGrams: readManualValue(manualFat, "Fat", 500)
        };

        selectedFood = {
            id: null,
            name,
            manual: true
        };

        setPerServingNutrition(nutrition);
        renderFoodInformation();
        renderNutrition();
        closeManualEntry();

    } catch (error) {

        manualEntryError.textContent = error.message;
        manualEntryError.hidden = false;
    }
}


manualEntryButton.addEventListener("click", openManualEntry);
manualCancelButton.addEventListener("click", closeManualEntry);
manualApplyButton.addEventListener("click", applyManualEntry);



async function saveChanges() {

    hideMessage();

    // Opened from a planned meal on Home: saving records it as eaten.
    if (isPlannedMode()) {
        await savePlannedMeal();
        return;
    }

    let requestData;

    try {

        requestData = createUpdateRequest();

    } catch (error) {

        showMessage(error.message);

        return;
    }

    try {

        saveChangesButton.disabled = true;
        saveChangesButton.textContent = "Saving...";

        // Capture the original record before updating.
        saveBeforeVersion(currentRecord);

        // Update the record only once.
        await foodRecordApi.updateRecord(
            recordId,
            requestData
        );

        // Navigate to the Before vs After screen.
        window.location.href =
            `home_compare_meal.html?recordId=${encodeURIComponent(recordId)}`;

    } catch (error) {

        // Remove the snapshot if the update failed.
        sessionStorage.removeItem(
            `nourish_record_before_${recordId}`
        );

        console.error("Failed to update food record:", error);

        showMessage(
            error.message || "Unable to save changes. Please try again."
        );

        saveChangesButton.disabled = false;
        saveChangesButton.textContent = "Save changes";
    }
}



saveChangesButton.addEventListener("click", saveChanges);


// ==========================================
// DELETE RECORD
// ==========================================

deleteRecordButton.addEventListener("click", () => {

    deleteConfirmation.hidden = false;

});


cancelDeleteButton.addEventListener("click", () => {

    deleteConfirmation.hidden = true;

});


deleteConfirmation.addEventListener("click", event => {

    if (event.target === deleteConfirmation) {
        deleteConfirmation.hidden = true;
    }

});


async function deleteRecord() {

    try {

        confirmDeleteButton.disabled = true;
        confirmDeleteButton.textContent = "Deleting...";

        await foodRecordApi.deleteRecord(recordId);

        navigateHome(consumedDateInput.value);

    } catch (error) {

        console.error("Failed to delete food record:", error);

        deleteConfirmation.hidden = true;

        showMessage(
            error.message || "Unable to delete this record."
        );

        confirmDeleteButton.disabled = false;
        confirmDeleteButton.textContent = "Delete";

    }

}


confirmDeleteButton.addEventListener("click", deleteRecord);


// ==========================================
// NAVIGATION
// ==========================================

backButton.addEventListener("click", () => {

    const date = currentRecord
        ? getLocalDateTimeParts(currentRecord.consumedAt).date
        : (params.get("date") || "");

    navigateHome(date);

});


// ==========================================
// INITIALIZE
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    try {

        if (isPlannedMode()) {
            await loadPlannedMeal();
        } else {
            await loadRecord();
            renderPlannedReference();
        }

    } catch (error) {

        console.error("Failed to initialize edit record page:", error);

        recordSubtitle.textContent = "Unable to load record";

        showMessage(
            error.message || "Unable to load this food record."
        );

        saveChangesButton.disabled = true;
        deleteRecordButton.disabled = true;

    }

});

function navigateHome(date = "") {

    const params = new URLSearchParams();

    if (date) {
        params.set("date", date);
    }

    const query = params.toString();

    window.location.href =
        query ? `home.html?${query}` : "home.html";
}

// ==========================================
// PLANNED MEALS
// - Planned mode (?plannedMealId=...&date=..., opened from a planned
//   meal on Home): the planned food can be changed first; saving
//   records it as eaten, linked to the planned meal.
// - Records logged from a plan show the planned food with a
//   "Use planned" button to switch back to it.
// ==========================================

const plannedReference = document.getElementById("plannedReference");
const plannedReferenceName = document.getElementById("plannedReferenceName");
const plannedReferenceNutrition = document.getElementById("plannedReferenceNutrition");
const usePlannedButton = document.getElementById("usePlannedButton");

const plannedMealIdParam = params.get("plannedMealId");

// The planned meal being recorded (planned mode only).
let plannedMeal = null;


function isPlannedMode() {
    return !recordId && !!plannedMealIdParam;
}


function formatPlannedLine(servings, calories, protein, carbs, fat) {
    const amount = Number(servings) || 1;
    const portion = amount === 1 ? "1 serving" : `${formatNumber(amount)} servings`;

    return `${portion} · ${formatNumber(calories)} kcal · P ${formatNumber(protein)}g · C ${formatNumber(carbs)}g · F ${formatNumber(fat)}g`;
}


async function loadPlannedMeal() {

    saveChangesButton.disabled = true;
    // No Food Record exists yet. Keep the Edit Record layout, but never
    // allow Delete record to delete the underlying Planned Meal.
    deleteRecordButton.hidden = false;
    deleteRecordButton.disabled = true;
    deleteRecordButton.title = "No eaten record exists to delete yet.";

    const date = params.get("date");

    if (!date) {
        throw new Error("Missing date of the planned meal.");
    }

    const [plan] = await Promise.all([
        mealPlanApi.getActivePlanForDate(date),
        preferenceWarning.load()
    ]);

    plannedMeal = (plan?.meals || []).find(meal =>
        String(meal.id) === String(plannedMealIdParam)
    );

    if (!plannedMeal) {
        throw new Error("This planned meal is no longer in the plan of this day.");
    }

    differenceLabel = "Planned";

    const title = document.getElementById("editRecordTitle");
    if (title) {
        title.textContent = "Edit Record";
    }

    selectedMealType = plannedMeal.slot;
    updateMealType(selectedMealType);

    selectedPortion = Number(plannedMeal.servings) || 1;
    originalCalories = Number(plannedMeal.calories) || 0;
    originalFoodId = null;

    // Default time: now for today, otherwise the usual time of the slot.
    const slotTimes = { BREAKFAST: "07:00", LUNCH: "12:00", SNACK: "15:30", DINNER: "19:00" };
    const now = new Date();
    const pad = value => String(value).padStart(2, "0");
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    consumedDateInput.value = date;
    consumedTimeInput.value = date === today
        ? `${pad(now.getHours())}:${pad(now.getMinutes())}`
        : (slotTimes[plannedMeal.slot] || "12:00");

    selectedFood = await foodApi.getFood(plannedMeal.foodId);
    setPerServingNutrition(selectedFood);

    recordSubtitle.textContent =
        `${getMealTypeLabel(plannedMeal.slot)} · Planned, not eaten yet`;

    saveChangesButton.textContent = "Save changes";

    // Match the Edit Record screen (right-hand reference screenshot).
    // The planned-food comparison and Use planned action are visible even
    // before the user has logged any consumption.
    plannedReferenceName.textContent = plannedMeal.foodName || selectedFood.name;
    plannedReferenceNutrition.textContent = formatPlannedLine(
        plannedMeal.servings, plannedMeal.calories, plannedMeal.proteinGrams,
        plannedMeal.carbohydrateGrams, plannedMeal.fatGrams
    );
    plannedReference.hidden = false;
    usePlannedButton.disabled = false;

    renderFoodInformation();
    renderNutrition();
    saveChangesButton.disabled = false;
}


async function savePlannedMeal() {

    const date = consumedDateInput.value;
    const time = consumedTimeInput.value;

    if (!date || !time) {
        showMessage("Please select both date and time.");
        return;
    }

    // A future-date edit updates that day's applied plan, NOT a Food Record.
    // Thus the checkbox remains unchecked until the user actually eats.
    const today = new Date();
    const pad = n => String(n).padStart(2, "0");
    const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    if (date > todayKey) {
        if (date !== params.get("date")) {
            showMessage("Change the plan's scheduled date from Meal Plans, not this record editor.");
            return;
        }
        if (!selectedFood?.id || selectedFood.manual) {
            showMessage("Choose a food from the database to edit a future planned meal.");
            return;
        }
        try {
            saveChangesButton.disabled = true;
            saveChangesButton.textContent = "Saving...";
            const plan = await mealPlanApi.getActivePlanForDate(date);
            if (!plan) throw new Error("No active plan exists for this date.");
            await mealPlanApi.updateMeal(plan.id, plannedMealIdParam, {
                foodId: selectedFood.id,
                servings: Number(selectedPortion.toFixed(4)),
                slot: selectedMealType
            });
            navigateHome(date);
        } catch (error) {
            showMessage(error.message || "Unable to update planned meal.");
            saveChangesButton.disabled = false;
            saveChangesButton.textContent = "Save changes";
        }
        return;
    }
    // A past/today planned meal becomes an eaten Food Record when saved.
    // Keep the planned date so the record remains linked to the correct day.
    if (date !== params.get("date")) {
        showMessage("Choose the same date as the planned meal.");
        return;
    }

    const common = {
        mealType: selectedMealType,
        plannedMealId: Number(plannedMealIdParam),
        servings: Number(selectedPortion.toFixed(4)),
        consumedAt: `${date}T${time}:00`
    };

    try {

        saveChangesButton.disabled = true;
        saveChangesButton.textContent = "Saving...";

        if (selectedFood?.manual) {
            await foodRecordApi.createManualRecord({
                ...common,
                customFoodName: selectedFood.name,
                manualNutrition: {
                    calories: perServingNutrition.calories,
                    proteinGrams: perServingNutrition.proteinGrams,
                    carbohydrateGrams: perServingNutrition.carbohydrateGrams,
                    fatGrams: perServingNutrition.fatGrams
                }
            });
        } else {
            await foodRecordApi.createRecord({
                ...common,
                foodId: selectedFood.id
            });
        }

        navigateHome(date);

    } catch (error) {

        console.error("Failed to record planned meal:", error);

        showMessage(error.message || "Unable to record this meal.");

        saveChangesButton.disabled = false;
        saveChangesButton.textContent = "Save changes";
    }
}


/** Shows the planned food of a record that was logged from a meal plan. */
function renderPlannedReference() {

    const comparison = currentRecord?.comparison;

    if (!plannedReference || !comparison) {
        return;
    }

    plannedReferenceName.textContent =
        comparison.plannedFoodName || "Planned meal";

    plannedReferenceNutrition.textContent = formatPlannedLine(
        comparison.plannedServings,
        comparison.plannedCalories,
        comparison.plannedProteinGrams,
        comparison.plannedCarbohydrateGrams,
        comparison.plannedFatGrams
    );

    plannedReference.hidden = false;
    usePlannedButton.disabled = !comparison.plannedFoodId;
}


/** Switches the record back to the planned food and portion (still eaten). */
async function usePlannedFood() {

    const comparison = currentRecord?.comparison;
    const plannedFoodId = comparison?.plannedFoodId ?? plannedMeal?.foodId;
    const plannedServings = comparison?.plannedServings ?? plannedMeal?.servings;

    if (!plannedFoodId) {
        return;
    }

    try {

        usePlannedButton.disabled = true;

        const food = await foodApi.getFood(plannedFoodId);

        selectedFood = food;
        setPerServingNutrition(food);
        selectedPortion = Number(plannedServings) || 1;

        foodSearchPanel.hidden = true;
        closeManualEntry();

        renderFoodInformation();
        renderNutrition();

        showMessage("Switched back to the planned meal. Save changes to keep it.", "success");

    } catch (error) {

        console.error("Failed to load the planned food:", error);
        showMessage(error.message || "Unable to load the planned food.");

    } finally {

        usePlannedButton.disabled = false;
    }
}


if (usePlannedButton) {
    usePlannedButton.addEventListener("click", usePlannedFood);
}
