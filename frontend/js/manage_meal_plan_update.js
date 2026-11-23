// ==========================================
// UC07 - MANAGE MEAL PLANS
// Stage 3: Edit Plan (PATCH /api/meal-plans/{id})
// Foods are picked from the food database; the backend checks the
// plan against allergies and the calorie target (disliked foods only warn).
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const mealSections = document.getElementById("mealSections");
const planSubtitle = document.getElementById("planSubtitle");
const mealCountElement = document.getElementById("mealCount");
const calorieSummaryElement = document.getElementById("calorieSummary");
const summaryProgressFill = document.getElementById("summaryProgressFill");
const warningCard = document.getElementById("warningCard");
const warningTitle = document.getElementById("warningTitle");
const warningMessage = document.getElementById("warningMessage");
const backButton = document.getElementById("backButton");
const cancelButton = document.getElementById("cancelButton");
const saveButton = document.getElementById("saveButton");
const toastMessage = document.getElementById("toastMessage");
const planNameInput = document.getElementById("planNameInput");


// ==========================================
// PAGE STATE
// ==========================================

const planId = new URLSearchParams(window.location.search).get("id");

let currentMealPlan = null;

// Temporary keys for foods added on this screen (not saved yet).
let nextLocalKey = 1;

// Slot whose food search panel is open.
let openSearchSlot = null;
let searchTimer = null;
let searchCounter = 0;


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}

function formatNumber(value) {
    return Number(value).toLocaleString("en-US", {
        maximumFractionDigits: 1
    });
}

let toastTimer = null;

function showToast(message) {
    toastMessage.textContent = message;
    toastMessage.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastMessage.classList.remove("show");
    }, 3000);
}

function goToDetails() {
    window.location.href =
        `manage_meal_plan_details.html?id=${encodeURIComponent(planId)}`;
}

function findMeal(slot) {
    return currentMealPlan.meals.find(meal => meal.slot === slot);
}


// ==========================================
// LOAD EXISTING MEAL PLAN
// ==========================================

async function loadExistingMealPlan() {
    const detail = await mealPlanApi.getPlan(planId);
    const plan = mealPlanView.toPlan(detail);

    plan.meals.forEach(meal => {
        meal.foods.forEach(food => {
            food.key = `saved-${food.plannedMealId}`;
        });
    });

    currentMealPlan = plan;
}


// ==========================================
// CALCULATE PLAN TOTALS
// ==========================================

function calculatePlanTotals() {
    let totalCalories = 0;
    let totalMeals = 0;

    currentMealPlan.meals.forEach(meal => {
        if (meal.foods.length > 0) {
            totalMeals++;

            meal.foods.forEach(food => {
                totalCalories += Number(food.calories) || 0;
            });
        }
    });

    return {
        totalCalories,
        totalMeals
    };
}


// ==========================================
// RENDER
// ==========================================

function createFoodRow(food, slot) {
    const servings = Number(food.servings) || 1;
    const portion = servings === 1 ? "1 serving" : `${formatNumber(servings)} servings`;

    return `
        <div class="meal-food-row">
            <div class="food-card">
                <div class="food-thumbnail">
                    <img src="../../../assets/icon/utensils.svg" alt="">
                </div>

                <div class="food-information">
                    <p class="food-name">
                        ${escapeHTML(food.name)}
                    </p>

                    <p class="food-macros">
                        ${portion} ·
                        P ${formatNumber(food.protein)}g ·
                        C ${formatNumber(food.carbs)}g ·
                        F ${formatNumber(food.fat)}g
                    </p>
                </div>

                <span class="food-calories">
                    ${formatNumber(Math.round(food.calories))} kcal
                </span>
            </div>

            <button
                type="button"
                class="remove-food-button"
                data-action="remove-food"
                data-slot="${escapeHTML(slot)}"
                data-food-key="${escapeHTML(food.key)}"
                aria-label="Remove ${escapeHTML(food.name)}"
            >
                <img src="../../../assets/icon/icon_x.svg" alt="">
            </button>
        </div>
    `;
}

function createSearchPanel(meal) {
    if (openSearchSlot !== meal.slot) {
        return "";
    }

    return `
        <div class="food-search-panel" data-slot="${escapeHTML(meal.slot)}">
            <input
                type="search"
                class="food-search-input"
                placeholder="Search foods for ${escapeHTML(meal.type.toLowerCase())}..."
                autocomplete="off"
            >

            <div class="food-search-servings">
                <label>
                    Servings
                    <select class="food-search-servings-select">
                        <option value="0.5">0.5</option>
                        <option value="1" selected>1</option>
                        <option value="1.5">1.5</option>
                        <option value="2">2</option>
                        <option value="3">3</option>
                    </select>
                </label>
            </div>

            <div class="food-search-results-list" aria-live="polite">
                <p class="food-search-hint">Type at least 2 characters.</p>
            </div>
        </div>
    `;
}

function createMealSection(meal) {
    const foodRows = meal.foods
        .map(food => createFoodRow(food, meal.slot))
        .join("");

    const addLabel = meal.foods.length > 0
        ? `Add another food to ${escapeHTML(meal.type.toLowerCase())}`
        : `Add food to ${escapeHTML(meal.type.toLowerCase())}`;

    return `
        <section class="meal-section">
            <h2 class="meal-section-title">
                ${escapeHTML(meal.type)}
            </h2>

            ${foodRows}

            <button
                type="button"
                class="add-food-button"
                data-action="add-food"
                data-slot="${escapeHTML(meal.slot)}"
            >
                <span>+</span>
                ${addLabel}
            </button>

            ${createSearchPanel(meal)}
        </section>
    `;
}

function renderMealSections() {
    mealSections.innerHTML = currentMealPlan.meals
        .map(meal => createMealSection(meal))
        .join("");

    const searchInput = mealSections.querySelector(".food-search-input");

    if (searchInput) {
        searchInput.focus();
    }
}

function updatePlanSummary() {
    const {
        totalCalories,
        totalMeals
    } = calculatePlanTotals();

    const calorieGoal = currentMealPlan.nutrition.calorieGoal;

    const progress = calorieGoal > 0
        ? Math.min((totalCalories / calorieGoal) * 100, 100)
        : 0;

    mealCountElement.textContent =
        `Plan total · ${totalMeals} meals`;

    calorieSummaryElement.textContent = calorieGoal > 0
        ? `${formatNumber(Math.round(totalCalories))} / ${formatNumber(calorieGoal)} kcal`
        : `${formatNumber(Math.round(totalCalories))} kcal`;

    summaryProgressFill.style.width = `${progress}%`;

    updateWarning(totalCalories);
}

function updateWarning(totalCalories) {
    const calorieGoal = currentMealPlan.nutrition.calorieGoal;

    if (calorieGoal <= 0) {
        warningCard.hidden = true;
        return;
    }

    // The backend rejects plans more than 10% above the goal.
    const limit = calorieGoal * 1.1;

    if (totalCalories > limit) {
        warningCard.hidden = false;
        warningTitle.textContent = "Plan is above your goal";
        warningMessage.textContent =
            `Your plan is ${formatNumber(Math.round(totalCalories - calorieGoal))} kcal above your goal. Plans more than 10% over the goal cannot be saved.`;
        return;
    }

    const isBelowGoal = totalCalories < calorieGoal;

    warningCard.hidden = !isBelowGoal;

    if (isBelowGoal) {
        warningTitle.textContent = "Nutrition below your goal";
        warningMessage.textContent =
            `Your plan is now ${formatNumber(Math.round(calorieGoal - totalCalories))} kcal below your goal. Add food or save as is.`;
    }
}

function renderAll() {
    renderMealSections();
    updatePlanSummary();
}


// ==========================================
// REMOVE FOOD
// ==========================================

function removeFood(slot, foodKey) {
    const meal = findMeal(slot);

    if (!meal) return;

    meal.foods = meal.foods.filter(food => food.key !== foodKey);

    renderAll();
    showToast("Food removed from your plan.");
}


// ==========================================
// ADD FOOD (search the food database)
// ==========================================

function toggleSearchPanel(slot) {
    openSearchSlot = openSearchSlot === slot ? null : slot;
    renderMealSections();
}

async function searchFoods(query, resultsElement) {
    const requestId = ++searchCounter;

    resultsElement.innerHTML = `<p class="food-search-hint">Searching...</p>`;

    try {
        const response = await foodApi.searchFoods(query, 0, 10);

        if (requestId !== searchCounter) return;

        const foods = response?.items || [];

        if (foods.length === 0) {
            resultsElement.innerHTML = `<p class="food-search-hint">No matching foods found.</p>`;
            return;
        }

        resultsElement.innerHTML = foods.map(food => `
            <button
                type="button"
                class="food-search-result"
                data-action="pick-food"
                data-food-id="${escapeHTML(food.id)}"
            >
                <strong>${escapeHTML(food.name)}</strong>
                <span>
                    ${formatNumber(food.calories)} kcal per serving
                    (${formatNumber(food.servingSize)} ${escapeHTML(food.servingUnit || "")})
                </span>
            </button>
        `).join("");
    } catch (error) {
        if (requestId !== searchCounter) return;

        resultsElement.innerHTML =
            `<p class="food-search-hint">${escapeHTML(error.message || "Unable to search foods.")}</p>`;
    }
}

async function addFood(slot, foodId, servings) {
    const meal = findMeal(slot);

    if (!meal) return;

    try {
        const food = await foodApi.getFood(foodId);
        const factor = Number(servings) || 1;

        // Warn at selection time. Disliked foods are permitted in manual
        // plans; allergies remain blocked by both client and server.
        const warning = preferenceWarning.check({ foodId: food.id, name: food.name });
        if (warning) {
            if (warning.startsWith("Warning:")) {
                alert(`${warning}\nFoods listed as allergies cannot be added to a meal plan.`);
                return;
            }
            alert(`${warning}\nYou can still add this food to a manual plan.`);
        }

        meal.foods.push({
            key: `new-${nextLocalKey++}`,
            plannedMealId: null,
            foodId: food.id,
            name: food.name,
            servings: factor,
            calories: mealPlanView.round(food.calories * factor),
            protein: mealPlanView.round(food.proteinGrams * factor),
            carbs: mealPlanView.round(food.carbohydrateGrams * factor),
            fat: mealPlanView.round(food.fatGrams * factor)
        });

        openSearchSlot = null;

        renderAll();
        showToast(`${food.name} added to ${meal.type.toLowerCase()}.`);
    } catch (error) {
        console.error("Failed to add food:", error);
        showToast(error.message || "Unable to add this food.");
    }
}


// ==========================================
// EVENT DELEGATION
// ==========================================

mealSections.addEventListener("click", event => {
    const actionButton = event.target.closest("[data-action]");

    if (!actionButton) return;

    const action = actionButton.dataset.action;

    if (action === "remove-food") {
        removeFood(actionButton.dataset.slot, actionButton.dataset.foodKey);
    }

    if (action === "add-food") {
        toggleSearchPanel(actionButton.dataset.slot);
    }

    if (action === "pick-food") {
        const panel = actionButton.closest(".food-search-panel");
        const servings = panel.querySelector(".food-search-servings-select").value;

        addFood(panel.dataset.slot, actionButton.dataset.foodId, servings);
    }
});

mealSections.addEventListener("input", event => {
    if (!event.target.matches(".food-search-input")) return;

    const panel = event.target.closest(".food-search-panel");
    const resultsElement = panel.querySelector(".food-search-results-list");
    const query = event.target.value.trim();

    clearTimeout(searchTimer);

    if (query.length < 2) {
        searchCounter++;
        resultsElement.innerHTML = `<p class="food-search-hint">Type at least 2 characters.</p>`;
        return;
    }

    searchTimer = setTimeout(() => searchFoods(query, resultsElement), 300);
});


// ==========================================
// SAVE CHANGES
// ==========================================

async function saveChanges() {
    const meals = currentMealPlan.meals.flatMap(meal =>
        meal.foods.map(food => ({
            id: food.plannedMealId || null,
            slot: meal.slot,
            foodId: food.foodId,
            servings: food.servings
        }))
    );

    saveButton.disabled = true;

    try {
        const name = planNameInput.value.trim();

        if (!name) {
            showToast("Please enter a plan name.");
            saveButton.disabled = false;
            planNameInput.focus();
            return;
        }

        await mealPlanApi.updatePlan(planId, { name, meals });

        showToast("Meal plan changes saved.");

        setTimeout(goToDetails, 500);
    } catch (error) {
        console.error("Failed to save meal plan:", error);

        showToast(mealPlanView.errorMessage(error, "Unable to save your changes."));

        saveButton.disabled = false;
    }
}


// ==========================================
// INITIALIZE PAGE
// ==========================================

async function initializeUpdatePage() {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    if (!planId) {
        window.location.href = "manage_meal_plan.html";
        return;
    }

    saveButton.disabled = true;
    planSubtitle.textContent = "Loading plan...";

    try {
        await Promise.all([
            loadExistingMealPlan(),
            preferenceWarning.load()
        ]);

        planNameInput.value = currentMealPlan.name;

        planSubtitle.textContent =
            `${currentMealPlan.name} · ${currentMealPlan.date}`;

        renderAll();
        saveButton.disabled = false;
    } catch (error) {
        console.error("Failed to load meal plan:", error);

        planSubtitle.textContent =
            mealPlanView.errorMessage(error, "Unable to load this meal plan.");
    }
}


// ==========================================
// BUTTON EVENTS
// ==========================================

saveButton.addEventListener("click", saveChanges);
cancelButton.addEventListener("click", goToDetails);
backButton.addEventListener("click", goToDetails);


// ==========================================
// START
// ==========================================

document.addEventListener("DOMContentLoaded", initializeUpdatePage);
