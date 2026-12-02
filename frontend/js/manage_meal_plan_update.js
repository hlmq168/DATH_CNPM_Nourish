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

const planParams = new URLSearchParams(window.location.search);
const planId = planParams.get("id");
const isNewManualPlan = planParams.get("new") === "1";
const isRecommendedDraft = isNewManualPlan && planParams.get("kind") === "recommended";
const draftDate = /^\d{4}-\d{2}-\d{2}$/.test(planParams.get("date") || "")
    ? planParams.get("date") : null;

let currentMealPlan = null;

// Temporary keys for foods added on this screen (not saved yet).
let nextLocalKey = 1;

// Slot whose food search panel is open.
let openSearchSlot = null;
let searchTimer = null;
let searchCounter = 0;
let acknowledgedDislike = null;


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
    if (isNewManualPlan) {
        window.location.href = `manage_meal_plan.html${draftDate ? `?date=${encodeURIComponent(draftDate)}` : ""}`;
    } else {
        window.location.href = `manage_meal_plan_details.html?id=${encodeURIComponent(planId)}`;
    }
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

            <div class="food-search-warning preference-warning" role="alert" hidden></div>

            <div class="food-search-results-list" aria-live="polite">
                <p class="food-search-hint">Type at least 2 characters.</p>
            </div>
            <div class="manual-food-prompt" hidden>
    <button
        type="button"
        class="manual-food-trigger"
        data-action="show-manual-food"
    >
        Can't find it? Enter nutrition manually
    </button>
</div>

<div class="manual-food-entry" hidden>
    <p class="manual-food-title">Enter food information</p>

    <input
        type="text"
        class="manual-food-name"
        maxlength="255"
        placeholder="Custom food name"
        aria-label="Custom food name"
    >

    <div class="manual-nutrition-grid">
        <label>
            Calories (kcal)
            <input type="number" class="manual-kcal" min="0" max="5000" step="any" placeholder="0">
        </label>

        <label>
            Protein (g)
            <input type="number" class="manual-protein" min="0" max="500" step="any" placeholder="0">
        </label>

        <label>
            Carbs (g)
            <input type="number" class="manual-carbs" min="0" max="1000" step="any" placeholder="0">
        </label>

        <label>
            Fat (g)
            <input type="number" class="manual-fat" min="0" max="500" step="any" placeholder="0">
        </label>
    </div>

    <p class="manual-food-hint">
        Nutrition values are per serving. Servings are selected above.
    </p>

    <button
        type="button"
        class="add-manual-food-button"
        data-action="add-manual-food"
    >
        + Add custom food
    </button>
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
    acknowledgedDislike = null;
    renderMealSections();
}

async function searchFoods(query, resultsElement) {
    const requestId = ++searchCounter;

    const panel = resultsElement.closest(".food-search-panel");
    const manualPrompt = panel.querySelector(".manual-food-prompt");
    const manualEntry = panel.querySelector(".manual-food-entry");

    manualPrompt.hidden = true;
    manualEntry.hidden = true;

    resultsElement.innerHTML = `<p class="food-search-hint">Searching...</p>`;

    try {
        const response = await foodApi.searchFoods(query, 0, 10);

        if (requestId !== searchCounter) return;

        const foods = response?.items || [];

        if (foods.length === 0) {
            resultsElement.innerHTML = `
                <p class="food-search-hint">No matching foods found.</p>
            `;

            manualPrompt.hidden = false;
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

        resultsElement.innerHTML = `
            <p class="food-search-hint">
                ${escapeHTML(error.message || "Unable to search foods.")}
            </p>
        `;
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
        const warningBox = mealSections.querySelector(
            `.food-search-panel[data-slot="${slot}"] .food-search-warning`
        );
        if (warningBox) {
            warningBox.textContent = warning.startsWith("Warning:")
                ? `${warning} This food cannot be added to your meal plan.`
                : warning ? `${warning} You can still add this food.` : "";
            warningBox.hidden = !warning;
            warningBox.classList.toggle("allergy", warning.startsWith("Warning:"));
        }
        if (warning.startsWith("Warning:")) return;
        if (warning && acknowledgedDislike !== `${slot}:${food.id}`) {
            acknowledgedDislike = `${slot}:${food.id}`;
            if (warningBox) warningBox.textContent += " Select the food again to confirm.";
            return;
        }
        acknowledgedDislike = null;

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


function addManualFood(panel) {
    const slot = panel.dataset.slot;
    const meal = findMeal(slot);
    if (!meal) return;
    const name = panel.querySelector(".manual-food-name").value.trim();
    const warningBox = panel.querySelector(".food-search-warning");
    const showError = message => {
        warningBox.hidden = false;
        warningBox.textContent = message;
        warningBox.classList.add("allergy");
    };
    if (!name) return showError("Enter a custom food name.");
    const inputs = [
        [".manual-kcal", 5000, true], [".manual-protein", 500, false],
        [".manual-carbs", 1000, false], [".manual-fat", 500, false]
    ];
    const values = [];
    for (const [selector, max, required] of inputs) {
        const input = panel.querySelector(selector);
        if (required && input.value.trim() === "") return showError("Calories are required.");
        const value = input.value.trim() === "" ? 0 : Number(input.value);
        if (!Number.isFinite(value) || value < 0 || value > max) {
            return showError(`Invalid nutrition value. Allowed range: 0–${max}.`);
        }
        values.push(value);
    }
    const warning = preferenceWarning.check({ name });
    if (warning.startsWith("Warning:")) {
        return showError(`${warning} This food cannot be added to your meal plan.`);
    }
    if (warning && acknowledgedDislike !== `${slot}:${name.toLowerCase()}`) {
        acknowledgedDislike = `${slot}:${name.toLowerCase()}`;
        warningBox.textContent = `${warning} Select Add custom food again to confirm.`;
        warningBox.hidden = false;
        warningBox.classList.remove("allergy");
        return;
    }
    acknowledgedDislike = null;
    const servings = Number(panel.querySelector(".food-search-servings-select").value) || 1;
    const [calories, proteinGrams, carbohydrateGrams, fatGrams] = values;
    const manualNutrition = { calories, proteinGrams, carbohydrateGrams, fatGrams };
    meal.foods.push({
        key: `new-${nextLocalKey++}`, plannedMealId: null,
        foodId: null, name, servings, manualNutrition,
        calories: mealPlanView.round(calories * servings),
        protein: mealPlanView.round(proteinGrams * servings),
        carbs: mealPlanView.round(carbohydrateGrams * servings),
        fat: mealPlanView.round(fatGrams * servings)
    });
    openSearchSlot = null;
    renderAll();
    showToast(`${name} added as a custom food.`);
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

    if (action === "show-manual-food") {
        const panel = actionButton.closest(".food-search-panel");

        const manualEntry = panel.querySelector(".manual-food-entry");
        const manualPrompt = panel.querySelector(".manual-food-prompt");

        manualEntry.hidden = false;
        manualPrompt.hidden = true;

        panel.querySelector(".manual-food-name").focus();
    }

    if (action === "add-manual-food") {
        const panel = actionButton.closest(".food-search-panel");
        addManualFood(panel);
    }
});

mealSections.addEventListener("input", event => {
    if (!event.target.matches(".food-search-input")) return;

    const panel = event.target.closest(".food-search-panel");
    const resultsElement = panel.querySelector(".food-search-results-list");
    const manualPrompt = panel.querySelector(".manual-food-prompt");
    const manualEntry = panel.querySelector(".manual-food-entry");

    const query = event.target.value.trim();

    // Hide the previous manual-entry state when the query changes.
    manualPrompt.hidden = true;
    manualEntry.hidden = true;

    clearTimeout(searchTimer);

    if (query.length < 2) {
        searchCounter++;

        resultsElement.innerHTML = `
            <p class="food-search-hint">Type at least 2 characters.</p>
        `;

        return;
    }

    searchTimer = setTimeout(
        () => searchFoods(query, resultsElement),
        300
    );
});


// ==========================================
// SAVE CHANGES
// ==========================================

async function saveChanges() {
    const meals = currentMealPlan.meals.flatMap(meal =>
        meal.foods.map(food => {
            const input = {
                id: food.plannedMealId || null,
                slot: meal.slot,
                servings: food.servings
            };
            if (food.foodId != null) {
                input.foodId = food.foodId;
            } else {
                input.customFoodName = food.name;
                // Existing manual foods are returned with total nutrition;
                // convert back to per-serving when editing a plan.
                input.manualNutrition = food.manualNutrition || {
                    calories: (Number(food.calories) || 0) / food.servings,
                    proteinGrams: (Number(food.protein) || 0) / food.servings,
                    carbohydrateGrams: (Number(food.carbs) || 0) / food.servings,
                    fatGrams: (Number(food.fat) || 0) / food.servings
                };
            }
            return input;
        })
    );

    saveButton.disabled = true;

    try {
        const name = planNameInput.value.trim();

        if (!name && !isNewManualPlan) {
            showToast("Please enter a plan name.");
            saveButton.disabled = false;
            planNameInput.focus();
            return;
        }

        if (isNewManualPlan) {
            const saved = await mealPlanApi.createPlan({
                name, date: draftDate,
                creationType: isRecommendedDraft ? "RECOMMENDED" : "MANUAL",
                meals
            });
            window.location.href = `manage_meal_plan_details.html?id=${encodeURIComponent(saved.id)}`;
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

    if (!planId && !isNewManualPlan) {
        window.location.href = "manage_meal_plan.html";
        return;
    }

    saveButton.disabled = true;
    planSubtitle.textContent = "Loading plan...";

    try {
        if (isNewManualPlan) {
            const goalPromise = nutritionGoalApi.getGoal().catch(() => null);
            const [goal] = await Promise.all([goalPromise, preferenceWarning.load()]);
            const draft = isRecommendedDraft
                ? JSON.parse(sessionStorage.getItem("nourish_recommendation_draft") || "null") : null;
            if (isRecommendedDraft && !draft) {
                throw new Error("Recommendation preview expired. Generate a new plan.");
            }
            sessionStorage.removeItem("nourish_recommendation_draft");
            currentMealPlan = {
                name: isRecommendedDraft
                    ? (draft?.name || planParams.get("name") || "")
                    : (draft?.name || planParams.get("name") || ""),
                date: mealPlanView.formatDate(draftDate),
                nutrition: { calorieGoal: Number(goal?.dailyCalories || draft?.target?.calories) || 0 },
                meals: mealPlanView.SLOTS.map(slot => ({
                    slot, type: mealPlanView.slotLabel(slot),
                    foods: (draft?.meals || []).filter(food => food.slot === slot).map(food => ({
                        key: `new-${nextLocalKey++}`, plannedMealId: null, foodId: food.foodId,
                        name: food.foodName || food.name || "Food", servings: Number(food.servings) || 1,
                        calories: Number(food.calories) || 0,
                        protein: Number(food.proteinGrams) || 0,
                        carbs: Number(food.carbohydrateGrams) || 0,
                        fat: Number(food.fatGrams) || 0
                    }))
                }))
            };
            document.querySelector(".page-header h1").textContent = isRecommendedDraft
                ? "Review Recommended Plan" : "Create Manual Plan";
            saveButton.textContent = "Save plan";
        } else {
            await Promise.all([loadExistingMealPlan(), preferenceWarning.load()]);
        }

        planNameInput.value = currentMealPlan.name;
        planSubtitle.textContent = `${currentMealPlan.name} · ${currentMealPlan.date}`;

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
