// ==========================================
// UC07 - MANAGE MEAL PLANS
// Stage 2: Plan Details (GET /api/meal-plans/{id})
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const planNameElement = document.getElementById("planName");
const planDateStatusElement = document.getElementById("planDateStatus");
const planSnapshotNotice = document.getElementById("planSnapshotNotice");
const totalCaloriesElement = document.getElementById("totalCalories");
const calorieGoalElement = document.getElementById("calorieGoal");
const calorieProgressElement = document.getElementById("calorieProgress");
const macronutrientsContainer = document.getElementById("macronutrientsContainer");
const mealsContainer = document.getElementById("mealsContainer");
const loadingMessage = document.getElementById("loadingMessage");
const errorMessage = document.getElementById("errorMessage");
const retryButton = document.getElementById("retryButton");


// ==========================================
// CURRENT MEAL PLAN
// ==========================================

let currentMealPlan = null;


// ==========================================
// HELPER FUNCTIONS
// ==========================================

/**
 * Escape text before inserting it into HTML.
 */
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

/**
 * Format numbers using comma separators.
 */
function formatNumber(value) {
    return Number(value).toLocaleString("en-US", {
        maximumFractionDigits: 1
    });
}

/**
 * Calculate progress percentage.
 */
function calculateProgress(current, goal) {
    const currentValue = Number(current);
    const goalValue = Number(goal);

    if (
        !Number.isFinite(currentValue) ||
        !Number.isFinite(goalValue) ||
        goalValue <= 0
    ) {
        return 0;
    }

    return Math.min(
        100,
        Math.max(0, (currentValue / goalValue) * 100)
    );
}

/**
 * Format portion and macro information.
 */
function formatMacros(food) {
    const servings = Number(food.servings) || 1;
    const portion = servings === 1 ? "1 serving" : `${formatNumber(servings)} servings`;

    return `${portion} · P ${formatNumber(food.protein)}g · C ${formatNumber(food.carbs)}g · F ${formatNumber(food.fat)}g`;
}


// ==========================================
// RENDER PLAN INFORMATION
// ==========================================

function renderPlanInformation(plan) {
    planNameElement.textContent = plan.name;

    planDateStatusElement.textContent =
        `${plan.date} · ${plan.status}`;
    planSnapshotNotice.textContent = plan.templateDeleted
        ? "The original saved plan was deleted; this snapshot remains available."
        : plan.templateModified
            ? "The original saved plan has changed; this date keeps its earlier snapshot."
            : "";
    planSnapshotNotice.hidden = !planSnapshotNotice.textContent;

    // Suggest the day the user came for (?date=...), else this plan's day, else today.
    const applyDateInput = document.getElementById("applyDateInput");

    if (applyDateInput && !applyDateInput.value) {
        const requested = new URLSearchParams(window.location.search).get("date");
        applyDateInput.value = requested || plan.dateISO || toDateKey(new Date());
    }
}


function toDateKey(date) {
    const pad = value => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}


// ==========================================
// RENDER CALORIE SUMMARY
// ==========================================

function renderCalorieSummary(nutrition) {
    totalCaloriesElement.textContent =
        formatNumber(Math.round(nutrition.calories));

    calorieGoalElement.textContent = nutrition.calorieGoal > 0
        ? `/ ${formatNumber(nutrition.calorieGoal)} kcal`
        : "kcal · no goal set";

    const progress = calculateProgress(
        nutrition.calories,
        nutrition.calorieGoal
    );

    calorieProgressElement.style.width = `${progress}%`;
}


// ==========================================
// RENDER MACRONUTRIENTS
// ==========================================

function createMacroItem(name, macro, className) {
    const progress = calculateProgress(
        macro.current,
        macro.goal
    );

    return `
        <div class="macro-item">
            <span class="macro-name">
                ${name}
            </span>

            <span class="macro-value">
                ${formatNumber(macro.current)} / ${formatNumber(macro.goal)} g
            </span>

            <div class="macro-progress-track">
                <div class="macro-progress-fill ${className}"
                     style="width: ${progress}%">
                </div>
            </div>
        </div>
    `;
}

function renderMacronutrients(nutrition) {
    macronutrientsContainer.innerHTML = `
        ${createMacroItem("Protein", nutrition.protein, "protein")}
        ${createMacroItem("Carbs", nutrition.carbs, "carbs")}
        ${createMacroItem("Fat", nutrition.fat, "fat")}
    `;
}


// ==========================================
// RENDER FOOD ROW
// ==========================================

function createFoodRow(food, mealId) {
    return `
        <div class="food-row">
            <div class="food-icon-container">
                <img src="../../../assets/icon/utensils.svg"
                     alt=""
                     class="food-icon">
            </div>

            <div class="food-information">
                <p class="food-name">
                    ${escapeHTML(food.name)}
                </p>

                <p class="food-macros">
                    ${formatMacros(food)}
                </p>
            </div>

            <span class="food-calories">
                ${formatNumber(Math.round(food.calories))} kcal
            </span>

            <button
                type="button"
                class="replace-button"
                data-action="replace-meal"
                data-meal-id="${escapeHTML(mealId)}"
                data-planned-meal-id="${escapeHTML(food.plannedMealId)}"
            >
                <img src="../../../assets/icon/swap.svg" alt="" class="replace-icon">
                <span>Replace</span>
            </button>
        </div>
    `;
}


// ==========================================
// RENDER MEAL SECTION
// ==========================================

function createMealSection(meal) {
    const hasFood = meal.foods.length > 0;

    const foodRows = hasFood
        ? meal.foods.map(food => createFoodRow(food, meal.id)).join("")
        : `<p class="food-macros">No food planned yet.</p>`;
    const headerAction = hasFood
        ? ""
        : `
            <button
                type="button"
                class="replace-button"
                data-action="replace-meal"
                data-meal-id="${escapeHTML(meal.id)}"
            >
                <img src="../../../assets/icon/swap.svg" alt="" class="replace-icon">
                <span>Add</span>
            </button>
        `;

    return `
        <section class="meal-section">
            <div class="meal-header">
                <h3 class="meal-title">
                    ${escapeHTML(meal.type.toUpperCase())}
                    · ${escapeHTML(meal.time)}
                </h3>

                ${headerAction}
            </div>

            ${foodRows}
        </section>
    `;
}


// ==========================================
// RENDER ALL MEALS
// ==========================================

function renderMeals(meals) {
    mealsContainer.innerHTML = meals
        .map(meal => createMealSection(meal))
        .join("");
}


// ==========================================
// RENDER COMPLETE PLAN
// ==========================================

function renderMealPlan(plan) {
    renderPlanInformation(plan);
    renderCalorieSummary(plan.nutrition);
    renderMacronutrients(plan.nutrition);
    renderMeals(plan.meals);
}


// ==========================================
// UI STATE MANAGEMENT
// ==========================================

function showLoading() {
    loadingMessage.hidden = false;
    errorMessage.hidden = true;
    mealsContainer.innerHTML = "";
}

function hideLoading() {
    loadingMessage.hidden = true;
}

function showError() {
    loadingMessage.hidden = true;
    errorMessage.hidden = false;
}


// ==========================================
// LOAD MEAL PLAN DETAILS FROM THE API
// ==========================================

function getRequestedPlanId() {
    return new URLSearchParams(window.location.search).get("id");
}

function applyPlan(detail) {
    currentMealPlan = mealPlanView.toPlan(detail);
    document.getElementById("editPlanButton").href =
        `manage_meal_plan_update.html?id=${encodeURIComponent(currentMealPlan.id)}`;
    renderMealPlan(currentMealPlan);
}

async function loadMealPlanDetails() {
    showLoading();

    try {
        const planId = getRequestedPlanId();

        if (!planId) {
            throw new Error("Missing meal plan ID");
        }

        applyPlan(await mealPlanApi.getPlan(planId));
        hideLoading();
    } catch (error) {
        console.error("Failed to load meal plan details:", error);
        showError();
    }
}


// ==========================================
// PAGE EVENT LISTENERS
// ==========================================

function initializeMealPlanDetailsPage() {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    loadMealPlanDetails();

    const editPlanButton = document.getElementById("editPlanButton");

    if (editPlanButton) {
        editPlanButton.addEventListener("click", event => {
            event.preventDefault();

            if (!currentMealPlan) return;

            window.location.href =
                `manage_meal_plan_update.html?id=${encodeURIComponent(currentMealPlan.id)}`;
        });
    }

    if (retryButton) {
        retryButton.addEventListener("click", () => {
            loadMealPlanDetails();
        });
    }
}

document.addEventListener(
    "DOMContentLoaded",
    initializeMealPlanDetailsPage
);


// ==========================================
// REPLACE MEAL FUNCTIONALITY
// Alternatives come from GET /meal-plans/{id}/meals/{mealId}/alternatives,
// which already excludes allergies, disliked foods and foods in the plan.
// ==========================================

const replaceMealModal = document.getElementById("replaceMealModal");
const replaceModalOverlay = document.getElementById("replaceModalOverlay");
const replacementList = document.getElementById("replacementList");
const replaceMealSubtitle = document.getElementById("replaceMealSubtitle");
const closeReplaceModal = document.getElementById("closeReplaceModal");
const cancelReplacement = document.getElementById("cancelReplacement");
const confirmReplacement = document.getElementById("confirmReplacement");

let selectedMealId = null;
let selectedPlannedMealId = null;
let selectedReplacement = null;
let replacementOptions = [];


function findMeal(mealId) {
    return currentMealPlan?.meals.find(
        item => String(item.id) === String(mealId)
    );
}

function findPlannedFood(meal, plannedMealId) {
    return meal.foods.find(
        food => String(food.plannedMealId) === String(plannedMealId)
    );
}


// ==========================================
// OPEN REPLACE MEAL MODAL
// ==========================================

async function openReplaceMealModal(mealId, plannedMealId) {
    const meal = findMeal(mealId);

    if (!meal) {
        console.error("Meal not found:", mealId);
        return;
    }

    // An empty slot has nothing to replace: add food on the edit screen.
    if (meal.foods.length === 0 || !plannedMealId) {
        window.location.href =
            `manage_meal_plan_update.html?id=${encodeURIComponent(currentMealPlan.id)}`;
        return;
    }

    const currentFood = findPlannedFood(meal, plannedMealId);
    if (!currentFood) {
        console.error("Planned food not found:", plannedMealId);
        return;
    }

    selectedMealId = meal.id;
    selectedPlannedMealId = currentFood.plannedMealId;
    selectedReplacement = null;
    replacementOptions = [];

    replaceMealSubtitle.textContent =
        `Choose an alternative for ${currentFood.name} (${meal.type}).`;

    confirmReplacement.disabled = true;

    replacementList.innerHTML =
        `<p class="replacement-empty">Loading alternatives...</p>`;

    replaceMealModal.classList.remove("hidden");
    document.body.classList.add("modal-open");

    try {
        const response = await mealPlanApi.getAlternatives(
            currentMealPlan.id,
            selectedPlannedMealId
        );

        const alternatives = (response.alternatives || []).map(alt => ({
            id: alt.foodId,
            name: alt.preferred ? `${alt.name} (preferred)` : alt.name,
            servings: Number(alt.servings) || 1,
            calories: mealPlanView.round(alt.calories),
            protein: mealPlanView.round(alt.proteinGrams),
            carbs: mealPlanView.round(alt.carbohydrateGrams),
            fat: mealPlanView.round(alt.fatGrams)
        }));

        replacementOptions = [
            { ...currentFood, id: currentFood.foodId },
            ...alternatives
        ];

        renderReplacementOptions(meal, currentFood);
    } catch (error) {
        console.error("Failed to load alternatives:", error);

        replacementList.innerHTML = `
            <p class="replacement-empty">
                ${escapeHTML(mealPlanView.errorMessage(error, "Unable to load alternatives."))}
            </p>
        `;
    }
}


// ==========================================
// RENDER REPLACEMENT OPTIONS
// ==========================================

function renderReplacementOptions(meal, currentFood) {
    const currentFoodId = currentFood.foodId;

    replacementList.innerHTML = "";

    if (replacementOptions.length <= 1) {
        replacementList.innerHTML = `
            <p class="replacement-empty">
                No suitable alternatives found.
            </p>
        `;
        return;
    }

    replacementOptions.forEach(food => {
        const isSelected =
            String(food.id) === String(currentFoodId);

        const option = document.createElement("label");

        option.className = "replacement-option";

        if (isSelected) {
            option.classList.add("selected");
        }

        option.innerHTML = `
            <input
                type="radio"
                name="replacementFood"
                class="replacement-radio"
                value="${escapeHTML(food.id)}"
                ${isSelected ? "checked" : ""}
            >

            <div class="replacement-info">
                <p class="replacement-name">
                    ${escapeHTML(food.name)}${isSelected ? " (current)" : ""}
                </p>

                <p class="replacement-macros">
                    ${formatMacros(food)}
                </p>
            </div>

            <span class="replacement-calories">
                ${formatNumber(Math.round(food.calories))} kcal
            </span>
        `;

        replacementList.appendChild(option);
    });
}


// ==========================================
// SELECT A REPLACEMENT
// ==========================================

replacementList.addEventListener("change", event => {
    if (!event.target.matches('input[name="replacementFood"]')) {
        return;
    }

    const meal = findMeal(selectedMealId);

    if (!meal) return;

    const currentFood = findPlannedFood(meal, selectedPlannedMealId);
    if (!currentFood) return;

    selectedReplacement = replacementOptions.find(
        food => String(food.id) === String(event.target.value)
    );

    document.querySelectorAll(".replacement-option").forEach(option => {
        option.classList.remove("selected");
    });

    event.target.closest(".replacement-option").classList.add("selected");

    const isUnchanged =
        String(currentFood.foodId) === String(selectedReplacement?.id);

    confirmReplacement.disabled =
        !selectedReplacement || isUnchanged;
});


// ==========================================
// CONFIRM MEAL REPLACEMENT
// ==========================================

async function confirmMealReplacement() {
    if (!selectedMealId || !selectedReplacement) {
        return;
    }

    const meal = findMeal(selectedMealId);

    if (!meal) return;

    const currentFood = findPlannedFood(meal, selectedPlannedMealId);
    if (!currentFood) return;

    if (String(currentFood.foodId) === String(selectedReplacement.id)) {
        return;
    }

    confirmReplacement.disabled = true;

    try {
        const updated = await mealPlanApi.updateMeal(
            currentMealPlan.id,
            selectedPlannedMealId,
            {
                foodId: selectedReplacement.id,
                servings: selectedReplacement.servings
            }
        );

        applyPlan(updated);
        closeReplaceMealModal();
    } catch (error) {
        console.error("Failed to replace meal:", error);

        alert(mealPlanView.errorMessage(error, "Unable to replace this meal."));

        confirmReplacement.disabled = false;
    }
}


// ==========================================
// CLOSE REPLACE MEAL MODAL
// ==========================================

function closeReplaceMealModal() {
    replaceMealModal.classList.add("hidden");
    document.body.classList.remove("modal-open");

    selectedMealId = null;
    selectedPlannedMealId = null;
    selectedReplacement = null;
}


closeReplaceModal.addEventListener("click", closeReplaceMealModal);
cancelReplacement.addEventListener("click", closeReplaceMealModal);
replaceModalOverlay.addEventListener("click", closeReplaceMealModal);
confirmReplacement.addEventListener("click", confirmMealReplacement);

mealsContainer.addEventListener("click", event => {
    const replaceButton = event.target.closest(
        '[data-action="replace-meal"]'
    );

    if (!replaceButton) return;

    openReplaceMealModal(
        replaceButton.dataset.mealId,
        replaceButton.dataset.plannedMealId
    );
});


// ==========================================
// REMOVE MEAL PLAN FUNCTIONALITY
// ==========================================

const deletePlanButton = document.getElementById("deletePlanButton");
const deletePlanModal = document.getElementById("deletePlanModal");
const deleteModalOverlay = document.getElementById("deleteModalOverlay");
const deletePlanName = document.getElementById("deletePlanName");
const cancelDeletePlan = document.getElementById("cancelDeletePlan");
const confirmDeletePlan = document.getElementById("confirmDeletePlan");


function openDeletePlanModal() {
    if (!currentMealPlan) {
        console.error("No meal plan is currently loaded.");
        return;
    }

    deletePlanName.textContent = currentMealPlan.name;

    deletePlanModal.classList.remove("hidden");
    deletePlanModal.setAttribute("aria-hidden", "false");

    document.body.classList.add("modal-open");

    cancelDeletePlan.focus();
}

function closeDeletePlanModal() {
    deletePlanModal.classList.add("hidden");
    deletePlanModal.setAttribute("aria-hidden", "true");

    document.body.classList.remove("modal-open");

    deletePlanButton.focus();
}

async function confirmDeleteMealPlan() {
    if (!currentMealPlan) {
        return;
    }

    confirmDeletePlan.disabled = true;

    try {
        await mealPlanApi.deletePlan(currentMealPlan.id);

        currentMealPlan = null;

        deletePlanModal.classList.add("hidden");
        document.body.classList.remove("modal-open");

        window.location.href = "manage_meal_plan.html";
    } catch (error) {
        console.error("Failed to delete meal plan:", error);

        confirmDeletePlan.disabled = false;

        alert(mealPlanView.errorMessage(error, "Unable to delete this meal plan. Please try again."));
    }
}


deletePlanButton.addEventListener("click", openDeletePlanModal);
cancelDeletePlan.addEventListener("click", closeDeletePlanModal);
deleteModalOverlay.addEventListener("click", closeDeletePlanModal);
confirmDeletePlan.addEventListener("click", confirmDeleteMealPlan);

document.addEventListener("keydown", event => {
    if (
        event.key === "Escape" &&
        !deletePlanModal.classList.contains("hidden")
    ) {
        closeDeletePlanModal();
    }
});


// ==========================================
// USE THIS PLAN ON A DAY
// POST /api/meal-plans/{id}/apply. A plan already used on another
// day is copied, so the page then shows the copy for the new day.
// ==========================================

const applyPlanButton = document.getElementById("applyPlanButton");
const applyDateInput = document.getElementById("applyDateInput");
const applyPlanMessage = document.getElementById("applyPlanMessage");

function showApplyMessage(message, isError = false) {
    applyPlanMessage.textContent = message;
    applyPlanMessage.classList.toggle("error", isError);
    applyPlanMessage.hidden = !message;
}

if (applyPlanButton && applyDateInput) {
    applyPlanButton.addEventListener("click", async () => {
        if (!currentMealPlan) return;

        const date = applyDateInput.value;

        if (!date) {
            showApplyMessage("Please choose a day.", true);
            return;
        }

        applyPlanButton.disabled = true;

        try {
            let applied;
            try {
                applied = await mealPlanApi.applyPlan(currentMealPlan.id, date);
            } catch (error) {
                if (error.code === "PLAN_REPLACEMENT_CONFIRMATION_REQUIRED") {
                    const confirmed = window.confirm(
                        "Some meals in the current plan are already recorded. " +
                        "Those checked records will be kept; unchecked meals will be replaced. " +
                        "The kept records may no longer match the new plan or nutrition goals. Continue?"
                    );
                    if (!confirmed) {
                        return;
                    }
                    applied = await mealPlanApi.applyPlan(currentMealPlan.id, date, true);
                } else {
                    throw error;
                }
            }

            if (String(applied.id) !== String(currentMealPlan.id)) {
                // A copy was created for the new day: show it.
                window.history.replaceState(null, "", `?id=${encodeURIComponent(applied.id)}`);
            }

            applyPlan(applied);
            showApplyMessage(`This plan is now used on ${mealPlanView.formatDate(date)}.`);
        } catch (error) {
            console.error("Failed to apply meal plan:", error);
            showApplyMessage(mealPlanView.errorMessage(error, "Unable to use this plan on that day."), true);
        } finally {
            applyPlanButton.disabled = false;
        }
    });
}
