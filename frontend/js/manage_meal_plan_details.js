// ==========================================
// UC07 - MANAGE MEAL PLANS
// Stage 2: Plan Details
// ==========================================


// ==========================================
// MOCK DATA
// Simulates the backend API response
// ==========================================

const mockMealPlan = {
    id: 1,
    name: "Recommended plan",
    date: "Thu, 15 Oct 2026",
    status: "Active",

    nutrition: {
        calories: 2080,
        calorieGoal: 2150,

        protein: {
            current: 118,
            goal: 120
        },

        carbs: {
            current: 245,
            goal: 250
        },

        fat: {
            current: 66,
            goal: 70
        }
    },

    meals: [
        {
            id: 1,
            type: "Breakfast",
            time: "7:00",

            foods: [
                {
                    id: 101,
                    name: "Oatmeal, banana & chia",
                    calories: 420,
                    protein: 14,
                    carbs: 68,
                    fat: 10
                }
            ]
        },

        {
            id: 2,
            type: "Lunch",
            time: "12:00",

            foods: [
                {
                    id: 102,
                    name: "Grilled chicken rice bowl",
                    calories: 650,
                    protein: 45,
                    carbs: 70,
                    fat: 18
                }
            ]
        },

        {
            id: 3,
            type: "Snack",
            time: "15:30",

            foods: [
                {
                    id: 103,
                    name: "Yogurt, granola & berries",
                    calories: 400,
                    protein: 18,
                    carbs: 52,
                    fat: 12
                }
            ]
        }
    ]
};


// ==========================================
// STORAGE KEY
// ==========================================

const STORAGE_KEY = `mealPlan_${mockMealPlan.id}`;


// ==========================================
// DOM ELEMENTS
// ==========================================

const planNameElement =
    document.getElementById("planName");

const planDateStatusElement =
    document.getElementById("planDateStatus");

const totalCaloriesElement =
    document.getElementById("totalCalories");

const calorieGoalElement =
    document.getElementById("calorieGoal");

const calorieProgressElement =
    document.getElementById("calorieProgress");

const macronutrientsContainer =
    document.getElementById("macronutrientsContainer");

const mealsContainer =
    document.getElementById("mealsContainer");

const loadingMessage =
    document.getElementById("loadingMessage");

const errorMessage =
    document.getElementById("errorMessage");

const retryButton =
    document.getElementById("retryButton");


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

    return String(value).replace(/[&<>"']/g, character => {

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

    return Number(value).toLocaleString("en-US");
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
 * Format macro information.
 */
function formatMacros(food) {

    return `P ${food.protein}g · C ${food.carbs}g · F ${food.fat}g`;
}


// ==========================================
// CALCULATE NUTRITION FROM MEALS
// ==========================================

function calculateNutritionFromMeals(plan) {

    const totals = {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0
    };

    plan.meals.forEach(meal => {

        meal.foods.forEach(food => {

            totals.calories += Number(food.calories) || 0;
            totals.protein += Number(food.protein) || 0;
            totals.carbs += Number(food.carbs) || 0;
            totals.fat += Number(food.fat) || 0;

        });

    });

    return {

        calories: totals.calories,

        calorieGoal: plan.nutrition.calorieGoal,

        protein: {
            current: totals.protein,
            goal: plan.nutrition.protein.goal
        },

        carbs: {
            current: totals.carbs,
            goal: plan.nutrition.carbs.goal
        },

        fat: {
            current: totals.fat,
            goal: plan.nutrition.fat.goal
        }

    };
}


// ==========================================
// RENDER PLAN INFORMATION
// ==========================================

function renderPlanInformation(plan) {

    planNameElement.textContent = plan.name;

    planDateStatusElement.textContent =
        `${plan.date} · ${plan.status}`;
}


// ==========================================
// RENDER CALORIE SUMMARY
// ==========================================

function renderCalorieSummary(nutrition) {

    totalCaloriesElement.textContent =
        formatNumber(nutrition.calories);

    calorieGoalElement.textContent =
        `/ ${formatNumber(nutrition.calorieGoal)} kcal`;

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

        ${createMacroItem(
            "Protein",
            nutrition.protein,
            "protein"
        )}

        ${createMacroItem(
            "Carbs",
            nutrition.carbs,
            "carbs"
        )}

        ${createMacroItem(
            "Fat",
            nutrition.fat,
            "fat"
        )}

    `;
}


// ==========================================
// RENDER FOOD ROW
// ==========================================

function createFoodRow(food) {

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
                ${formatNumber(food.calories)} kcal
            </span>

        </div>
    `;
}


// ==========================================
// RENDER MEAL SECTION
// ==========================================

function createMealSection(meal) {

    const foodRows = meal.foods
        .map(food => createFoodRow(food))
        .join("");

    return `
        <section class="meal-section">

            <div class="meal-header">

                <h3 class="meal-title">
                    ${escapeHTML(meal.type.toUpperCase())}
                    · ${escapeHTML(meal.time)}
                </h3>

                <button
                    type="button"
                    class="replace-button"
                    data-action="replace-meal"
                    data-meal-id="${meal.id}"
                >
                    <img src="../../../assets/icon/swap.svg"
                         alt=""
                         class="replace-icon">

                    <span>Replace</span>
                </button>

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

    const nutrition = calculateNutritionFromMeals(plan);

    renderPlanInformation(plan);

    renderCalorieSummary(nutrition);

    renderMacronutrients(nutrition);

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
// LOAD MEAL PLAN DETAILS
// ==========================================

async function loadMealPlanDetails() {

    showLoading();

    try {

        await new Promise(resolve => setTimeout(resolve, 300));

        const params = new URLSearchParams(window.location.search);

        const planId = params.get("id") || String(mockMealPlan.id);

        const storageKey = `mealPlan_${planId}`;

        const savedPlan = localStorage.getItem(storageKey);

        if (savedPlan) {

            const parsedPlan = JSON.parse(savedPlan);

            // Validate that the saved plan belongs to the requested ID
            if (
                String(parsedPlan.id) === String(planId) &&
                Array.isArray(parsedPlan.meals)
            ) {

                currentMealPlan = parsedPlan;

            } else {

                console.warn("Invalid saved meal plan. Using mock data.");

                currentMealPlan = structuredClone(mockMealPlan);
            }

        } else if (String(mockMealPlan.id) === String(planId)) {

            currentMealPlan = structuredClone(mockMealPlan);

        } else {

            throw new Error("Meal plan not found");
        }

        if (window.nutritionGoalApi) {
            try {
                const goal = await nutritionGoalApi.getGoal();
                if (goal && currentMealPlan && currentMealPlan.nutrition) {
                    currentMealPlan.nutrition.calorieGoal = Number(goal.dailyCalories || currentMealPlan.nutrition.calorieGoal);
                    currentMealPlan.nutrition.protein.goal = Number(goal.proteinGrams || currentMealPlan.nutrition.protein.goal);
                    currentMealPlan.nutrition.carbs.goal = Number(goal.carbohydrateGrams || currentMealPlan.nutrition.carbs.goal);
                    currentMealPlan.nutrition.fat.goal = Number(goal.fatGrams || currentMealPlan.nutrition.fat.goal);
                }
            } catch (err) {
                // Keep defaults if user goal is not set
            }
        }

        renderMealPlan(currentMealPlan);

        hideLoading();

    } catch (error) {

        console.error("Failed to load meal plan details:", error);

        showError();
    }
}


// ==========================================
// BACKEND INTEGRATION - FUTURE
// ==========================================

/*
async function loadMealPlanDetails() {

    showLoading();

    try {

        const params = new URLSearchParams(window.location.search);

        const planId = params.get("id");

        if (!planId) {
            throw new Error("Missing meal plan ID");
        }

        const response = await fetch(
            `/api/meal-plans/${encodeURIComponent(planId)}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch meal plan");
        }

        const plan = await response.json();

        currentMealPlan = plan;

        renderMealPlan(plan);

        hideLoading();

    } catch (error) {

        console.error(error);

        showError();
    }
}
*/


// ==========================================
// EVENT LISTENERS
// ==========================================

function initializeMealPlanDetailsPage() {

    loadMealPlanDetails();

    const editPlanButton =
        document.getElementById("editPlanButton");

    if (editPlanButton) {

        editPlanButton.addEventListener("click", event => {

            event.preventDefault();

            if (!currentMealPlan) return;

            // Save the current plan before opening the update screen
            localStorage.setItem(
                `mealPlan_${currentMealPlan.id}`,
                JSON.stringify(currentMealPlan)
            );

            window.location.href =
                `manage_meal_plan_update.html?id=${currentMealPlan.id}`;

        });

    }

    if (retryButton) {

        retryButton.addEventListener("click", () => {

            loadMealPlanDetails();

        });

    }
}


// ==========================================
// INITIALIZE
// ==========================================

document.addEventListener(
    "DOMContentLoaded",
    initializeMealPlanDetailsPage
);


// ==========================================
// REPLACE MEAL FUNCTIONALITY
// ==========================================


// ==========================================
// REPLACEMENT FOOD CATALOG
// Contains both initial meals and alternatives.
// ==========================================

const replacementCatalog = {

    Breakfast: [
        {
            id: 101,
            name: "Oatmeal, banana & chia",
            calories: 420,
            protein: 14,
            carbs: 68,
            fat: 10
        },
        {
            id: 201,
            name: "Greek yogurt with berries",
            calories: 320,
            protein: 22,
            carbs: 38,
            fat: 8
        },
        {
            id: 202,
            name: "Whole-grain avocado toast",
            calories: 350,
            protein: 12,
            carbs: 42,
            fat: 15
        },
        {
            id: 203,
            name: "Scrambled eggs with toast",
            calories: 390,
            protein: 24,
            carbs: 35,
            fat: 17
        }
    ],

    Lunch: [
        {
            id: 102,
            name: "Grilled chicken rice bowl",
            calories: 650,
            protein: 45,
            carbs: 70,
            fat: 18
        },
        {
            id: 204,
            name: "Grilled salmon quinoa bowl",
            calories: 580,
            protein: 42,
            carbs: 55,
            fat: 20
        },
        {
            id: 205,
            name: "Turkey avocado sandwich",
            calories: 520,
            protein: 35,
            carbs: 48,
            fat: 18
        },
        {
            id: 206,
            name: "Chicken caesar salad",
            calories: 460,
            protein: 38,
            carbs: 25,
            fat: 22
        }
    ],

    Snack: [
        {
            id: 103,
            name: "Yogurt, granola & berries",
            calories: 400,
            protein: 18,
            carbs: 52,
            fat: 12
        },
        {
            id: 207,
            name: "Greek yogurt and almonds",
            calories: 280,
            protein: 20,
            carbs: 22,
            fat: 12
        },
        {
            id: 208,
            name: "Banana and peanut butter",
            calories: 250,
            protein: 7,
            carbs: 30,
            fat: 13
        }
    ],

    Dinner: [
        {
            id: 104,
            name: "Salmon & steamed veggies",
            calories: 610,
            protein: 41,
            carbs: 55,
            fat: 26
        },
        {
            id: 209,
            name: "Grilled chicken with sweet potato",
            calories: 540,
            protein: 45,
            carbs: 48,
            fat: 16
        },
        {
            id: 210,
            name: "Tofu vegetable rice bowl",
            calories: 490,
            protein: 25,
            carbs: 62,
            fat: 14
        },
        {
            id: 211,
            name: "Baked cod with vegetables",
            calories: 430,
            protein: 40,
            carbs: 32,
            fat: 12
        }
    ]

};


// ==========================================
// MODAL ELEMENTS
// ==========================================

const replaceMealModal =
    document.getElementById("replaceMealModal");

const replaceModalOverlay =
    document.getElementById("replaceModalOverlay");

const replacementList =
    document.getElementById("replacementList");

const replaceMealSubtitle =
    document.getElementById("replaceMealSubtitle");

const closeReplaceModal =
    document.getElementById("closeReplaceModal");

const cancelReplacement =
    document.getElementById("cancelReplacement");

const confirmReplacement =
    document.getElementById("confirmReplacement");


// ==========================================
// CURRENT REPLACEMENT SELECTION
// ==========================================

let selectedMealId = null;

let selectedReplacement = null;


// ==========================================
// GET CURRENT FOOD ID
// ==========================================

function getSelectedFoodId(meal) {

    if (!meal.foods || meal.foods.length === 0) {
        return null;
    }

    return meal.foods[0].id;
}


// ==========================================
// GET AVAILABLE REPLACEMENT OPTIONS
// ==========================================

function getReplacementOptions(meal) {

    const catalogOptions = replacementCatalog[meal.type] || [];

    // Copy the catalog to avoid modifying the original data.
    const options = [...catalogOptions];

    // Include the current food if it is not already in the catalog.
    // This also supports foods loaded from future API responses.
    meal.foods.forEach(currentFood => {

        const alreadyExists = options.some(
            food => String(food.id) === String(currentFood.id)
        );

        if (!alreadyExists) {

            options.push({ ...currentFood });

        }

    });

    return options;
}


// ==========================================
// OPEN REPLACE MEAL MODAL
// ==========================================

function openReplaceMealModal(mealId) {

    const meal = currentMealPlan.meals.find(
        item => String(item.id) === String(mealId)
    );

    if (!meal) {

        console.error("Meal not found:", mealId);

        return;
    }

    selectedMealId = meal.id;

    // Reset the temporary selection.
    selectedReplacement = null;

    replaceMealSubtitle.textContent =
        `Choose an alternative for ${meal.type}.`;

    // The user must select a different option before confirming.
    confirmReplacement.disabled = true;

    renderReplacementOptions(meal);

    replaceMealModal.classList.remove("hidden");

    document.body.classList.add("modal-open");
}


// ==========================================
// RENDER REPLACEMENT OPTIONS
// ==========================================

function renderReplacementOptions(meal) {

    const options = getReplacementOptions(meal);

    const currentFoodId = getSelectedFoodId(meal);

    replacementList.innerHTML = "";

    if (options.length === 0) {

        replacementList.innerHTML = `
            <p class="replacement-empty">
                No alternatives available.
            </p>
        `;

        return;
    }

    options.forEach(food => {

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
                    ${escapeHTML(food.name)}
                </p>

                <p class="replacement-macros">
                    ${formatMacros(food)}
                </p>

            </div>

            <span class="replacement-calories">
                ${formatNumber(food.calories)} kcal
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

    const foodId = event.target.value;

    const meal = currentMealPlan.meals.find(
        item => String(item.id) === String(selectedMealId)
    );

    if (!meal) return;

    const options = getReplacementOptions(meal);

    selectedReplacement = options.find(
        food => String(food.id) === String(foodId)
    );

    // Update selected option appearance.
    document.querySelectorAll(".replacement-option").forEach(option => {

        option.classList.remove("selected");

    });

    event.target.closest(".replacement-option").classList.add("selected");

    // Disable confirmation if the user selected the current food.
    const currentFoodId = getSelectedFoodId(meal);

    const isUnchanged =
        String(currentFoodId) === String(selectedReplacement.id);

    confirmReplacement.disabled =
        !selectedReplacement || isUnchanged;

});


// ==========================================
// CONFIRM MEAL REPLACEMENT
// ==========================================

function confirmMealReplacement() {

    if (!selectedMealId || !selectedReplacement) {
        return;
    }

    const meal = currentMealPlan.meals.find(
        item => String(item.id) === String(selectedMealId)
    );

    if (!meal) return;

    const currentFoodId = getSelectedFoodId(meal);

    // Prevent confirming the same food.
    if (
        String(currentFoodId) ===
        String(selectedReplacement.id)
    ) {
        return;
    }

    // Replace the current meal with the selected food.
    // Current mock data uses one food item per meal.
    meal.foods = [
        { ...selectedReplacement }
    ];

    // Refresh the meal plan and nutrition summary.
    renderMealPlan(currentMealPlan);

    // Persist temporarily for the existing frontend workflow.
    localStorage.setItem(
        `mealPlan_${currentMealPlan.id}`,
        JSON.stringify(currentMealPlan)
    );

    closeReplaceMealModal();
}


// ==========================================
// CLOSE REPLACE MEAL MODAL
// ==========================================

function closeReplaceMealModal() {

    replaceMealModal.classList.add("hidden");

    document.body.classList.remove("modal-open");

    selectedMealId = null;

    selectedReplacement = null;
}


// ==========================================
// MODAL EVENT LISTENERS
// ==========================================

closeReplaceModal.addEventListener(
    "click",
    closeReplaceMealModal
);

cancelReplacement.addEventListener(
    "click",
    closeReplaceMealModal
);

replaceModalOverlay.addEventListener(
    "click",
    closeReplaceMealModal
);

confirmReplacement.addEventListener(
    "click",
    confirmMealReplacement
);


// ==========================================
// CONNECT REPLACE BUTTONS
// Using event delegation
// ==========================================

mealsContainer.addEventListener("click", event => {

    const replaceButton = event.target.closest(
        '[data-action="replace-meal"]'
    );

    if (!replaceButton) return;

    const mealId = replaceButton.dataset.mealId;

    openReplaceMealModal(mealId);

});

// ==========================================
// REMOVE MEAL PLAN FUNCTIONALITY
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const deletePlanButton =
    document.getElementById("deletePlanButton");

const deletePlanModal =
    document.getElementById("deletePlanModal");

const deleteModalOverlay =
    document.getElementById("deleteModalOverlay");

const deletePlanName =
    document.getElementById("deletePlanName");

const cancelDeletePlan =
    document.getElementById("cancelDeletePlan");

const confirmDeletePlan =
    document.getElementById("confirmDeletePlan");


// ==========================================
// OPEN DELETE CONFIRMATION MODAL
// ==========================================

function openDeletePlanModal() {

    if (!currentMealPlan) {
        console.error("No meal plan is currently loaded.");
        return;
    }

    // Display the current plan name
    deletePlanName.textContent = currentMealPlan.name;

    // Show modal
    deletePlanModal.classList.remove("hidden");

    deletePlanModal.setAttribute("aria-hidden", "false");

    // Prevent background scrolling
    document.body.classList.add("modal-open");

    // Move focus to Cancel button
    cancelDeletePlan.focus();
}


// ==========================================
// CLOSE DELETE CONFIRMATION MODAL
// ==========================================

function closeDeletePlanModal() {

    deletePlanModal.classList.add("hidden");

    deletePlanModal.setAttribute("aria-hidden", "true");

    document.body.classList.remove("modal-open");

    // Return focus to Delete button
    deletePlanButton.focus();
}


// ==========================================
// CONFIRM DELETE PLAN
// ==========================================

function confirmDeleteMealPlan() {

    if (!currentMealPlan) {
        return;
    }

    const planId = currentMealPlan.id;

    try {

        // Remove the plan from localStorage
        localStorage.removeItem(`mealPlan_${planId}`);

        // Clear current plan data
        currentMealPlan = null;

        // Close modal
        deletePlanModal.classList.add("hidden");

        document.body.classList.remove("modal-open");

        // Navigate back to My Meal Plans
        window.location.href = "manage_meal_plan.html";

    } catch (error) {

        console.error("Failed to delete meal plan:", error);

        alert("Unable to delete this meal plan. Please try again.");

    }
}


// ==========================================
// EVENT LISTENERS
// ==========================================


// Open modal

deletePlanButton.addEventListener(
    "click",
    openDeletePlanModal
);


// Cancel deletion

cancelDeletePlan.addEventListener(
    "click",
    closeDeletePlanModal
);


// Click outside modal to close

deleteModalOverlay.addEventListener(
    "click",
    closeDeletePlanModal
);


// Confirm deletion

confirmDeletePlan.addEventListener(
    "click",
    confirmDeleteMealPlan
);


// Close modal using Escape key

document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        !deletePlanModal.classList.contains("hidden")
    ) {
        closeDeletePlanModal();
    }

});