// ==========================================
// HOME - MANUAL FOOD NUTRITION (UC-08)
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const foodNameInput =
    document.getElementById("foodNameInput");

const clearFoodNameButton =
    document.getElementById("clearFoodNameButton");

const backButton =
    document.getElementById("backButton");

const similarFoodsContainer =
    document.getElementById("similarFoodsContainer");

const manualNutritionForm =
    document.getElementById("manualNutritionForm");

const caloriesInput =
    document.getElementById("caloriesInput");

const proteinInput =
    document.getElementById("proteinInput");

const carbsInput =
    document.getElementById("carbsInput");

const fatInput =
    document.getElementById("fatInput");

const saveRecordButton =
    document.getElementById("saveRecordButton");

const manualRecordMessage =
    document.getElementById("manualRecordMessage");


// ==========================================
// PAGE STATE
// ==========================================

const params = new URLSearchParams(window.location.search);

const originalFoodName =
    params.get("foodName") || "";

const selectedMealType =
    params.get("mealType") || "DINNER";

const requestedPlannedMealId =
    params.get("plannedMealId");

const requestedServings =
    Number(params.get("servings")) || 1;

const consumedDate =
    params.get("date") || getLocalDateString();

const consumedTime =
    params.get("time") || getLocalTimeString();

let similarFoods = [];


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


function showMessage(message, type = "error") {
    manualRecordMessage.textContent = message;
    manualRecordMessage.className =
        `manual-record-message ${type}`;

    manualRecordMessage.hidden = false;
}


function hideMessage() {
    manualRecordMessage.hidden = true;
    manualRecordMessage.textContent = "";
}


function getFoodNutritionDetails(food) {
    const protein = Number(food.proteinGrams) || 0;
    const carbs = Number(food.carbohydrateGrams) || 0;
    const fat = Number(food.fatGrams) || 0;

    return `P ${formatNumber(protein)}g · C ${formatNumber(carbs)}g · F ${formatNumber(fat)}g`;
}


function getConsumedAt() {
    return `${consumedDate}T${consumedTime}:00`;
}


// ==========================================
// INITIALIZE PAGE
// ==========================================

function initializePage() {
    foodNameInput.value = originalFoodName;
    caloriesInput.value = params.get("calories") || "";
    proteinInput.value = params.get("proteinGrams") || "";
    carbsInput.value = params.get("carbohydrateGrams") || "";
    fatInput.value = params.get("fatGrams") || "";

    backButton.href =
        `home_record_meal.html?mealType=${encodeURIComponent(selectedMealType)}` +
        `&date=${encodeURIComponent(consumedDate)}` +
        `&time=${encodeURIComponent(consumedTime)}`;

    clearFoodNameButton.hidden =
        originalFoodName.length === 0;

    loadSimilarFoods();

    preferenceWarning.load().then(updatePreferenceWarning);
}


// Warn (without blocking) when the typed food is an allergy or a disliked food.
function updatePreferenceWarning() {
    preferenceWarning.render(
        foodNameInput.parentElement,
        preferenceWarning.check({ name: foodNameInput.value })
    );
}


clearFoodNameButton.addEventListener("click", () => {
    foodNameInput.value = "";
    clearFoodNameButton.hidden = true;
    updatePreferenceWarning();
    foodNameInput.focus();
});


foodNameInput.addEventListener("input", () => {
    clearFoodNameButton.hidden =
        foodNameInput.value.trim().length === 0;
    updatePreferenceWarning();
});


// ==========================================
// SIMILAR FOOD SEARCH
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


function getSimilarSearchQuery(name) {
    const words = name
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    // Use a shorter query to find broader matches.
    return words.length > 2
        ? words.slice(0, 2).join(" ")
        : name.trim();
}


async function loadSimilarFoods() {
    const query = getSimilarSearchQuery(originalFoodName);

    if (!query) {
        renderSimilarFoods([]);
        return;
    }

    try {
        const response =
            await foodApi.searchFoods(query, 0, 10);

        const foods = normalizeFoodResponse(response);

        const normalizedOriginalName =
            originalFoodName.trim().toLowerCase();

        similarFoods = foods
            .filter(food => {
                return (
                    food.id &&
                    String(food.name || "").trim().toLowerCase() !==
                    normalizedOriginalName
                );
            })
            .slice(0, 2);

        renderSimilarFoods(similarFoods);

    } catch (error) {
        console.error("Failed to load similar foods:", error);

        renderSimilarFoods([]);
    }
}


// ==========================================
// RENDER SIMILAR FOODS
// ==========================================

function renderSimilarFoods(foods) {
    if (!foods.length) {
        similarFoodsContainer.innerHTML = `
            <p class="similar-food-message">
                No similar foods found. You can enter the nutrition values manually.
            </p>
        `;
        return;
    }

    similarFoodsContainer.innerHTML = foods.map(food => `
        <div class="similar-food-row">

            <article class="similar-food-item">

                <div class="similar-food-icon">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M3 4V10C3 11.7 4.3 13 6 13V21M6 4V9M9 4V9C9 11.2 7.7 13 6 13M15 4V21M15 4C18 6 20 9 20 12V13H15"
                            stroke="currentColor"
                            stroke-width="1.6"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                </div>

                <div class="similar-food-information">
                    <p class="similar-food-name">
                        ${escapeHTML(food.name)}
                    </p>

                    <p class="similar-food-meta">
                        ${escapeHTML(getFoodNutritionDetails(food))}
                    </p>
                </div>

                <span class="similar-food-calories">
                    ${formatNumber(food.calories)} kcal
                </span>

            </article>

            <button
                type="button"
                class="add-similar-food-button"
                data-food-id="${escapeHTML(food.id)}"
                aria-label="Record ${escapeHTML(food.name)}"
            >
                +
            </button>

        </div>
    `).join("");
}


// ==========================================
// RECORD A SIMILAR FOOD
// ==========================================

similarFoodsContainer.addEventListener("click", async event => {
    const button = event.target.closest("[data-food-id]");

    if (!button) {
        return;
    }

    const foodId = button.dataset.foodId;

    // This quick-add records immediately, so ask before adding an
    // allergy or a disliked food.
    const warning = preferenceWarning.check({ foodId });

    if (warning && !confirm(`${warning}\nRecord it anyway?`)) {
        return;
    }

    try {
        button.disabled = true;
        button.textContent = "...";

        const food =
            await foodApi.getFood(foodId);

        if (!food) {
            throw new Error("Food details could not be loaded.");
        }

        const requestData = {
            mealType: selectedMealType,
            foodId: food.id,
            servings: requestedServings,
            consumedAt: getConsumedAt()
        };

        await foodRecordApi.createRecord(requestData);

        window.location.href = `home.html?date=${encodeURIComponent(consumedDate)}`;

    } catch (error) {
        console.error("Failed to record similar food:", error);

        showMessage(
            error.message || "Unable to record this food. Please try again."
        );

        button.disabled = false;
        button.textContent = "+";
    }
});


// ==========================================
// VALIDATE MANUAL NUTRITION
// ==========================================

function getNutritionInputValues() {
    const fields = [
        caloriesInput,
        proteinInput,
        carbsInput,
        fatInput
    ];

    fields.forEach(field => {
        field.classList.remove("invalid");
    });

    let isValid = true;

    const values = fields.map(field => {
        const value = field.value.trim();
        const number = Number(value);

        if (
            value === "" ||
            !Number.isFinite(number) ||
            number < 0
        ) {
            field.classList.add("invalid");
            isValid = false;
        }

        return number;
    });

    if (!isValid) {
        throw new Error(
            "Please enter valid non-negative values for all nutrition fields."
        );
    }

    return {
        calories: values[0],
        proteinGrams: values[1],
        carbohydrateGrams: values[2],
        fatGrams: values[3]
    };
}


// ==========================================
// SAVE MANUAL FOOD RECORD
// ==========================================

function createManualRecordRequest() {
    const foodName = foodNameInput.value.trim();

    if (!foodName) {
        throw new Error("Please enter the food name.");
    }

    const nutrition = getNutritionInputValues();

    return {
        mealType: selectedMealType,

        customFoodName: foodName,

        plannedMealId: requestedPlannedMealId
            ? Number(requestedPlannedMealId)
            : null,

        servings: requestedServings,

        manualNutrition: nutrition,

        consumedAt: getConsumedAt()
    };
}


async function submitManualRecord(event) {
    event.preventDefault();

    hideMessage();

    let requestData;

    try {
        requestData = createManualRecordRequest();

    } catch (error) {
        showMessage(error.message);
        return;
    }

    try {
        saveRecordButton.disabled = true;
        saveRecordButton.textContent = "Saving...";

        await foodRecordApi.createManualRecord(requestData);

        window.location.href = `home.html?date=${encodeURIComponent(consumedDate)}`;

    } catch (error) {
        console.error("Failed to save manual record:", error);

        showMessage(
            error.message ||
            "Unable to save this record. Please try again."
        );

        saveRecordButton.disabled = false;
        saveRecordButton.textContent = "Save record";
    }
}


manualNutritionForm.addEventListener(
    "submit",
    submitManualRecord
);


// ==========================================
// INITIALIZE
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    initializePage();
});