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
        },

        {
            id: 4,
            type: "Dinner",
            time: "18:30",

            foods: [
                {
                    id: 104,
                    name: "Salmon & steamed veggies",
                    calories: 610,

                    protein: 41,
                    carbs: 55,
                    fat: 26
                }
            ]
        }
    ]
};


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


                <a href="replace_meal.html?mealId=${encodeURIComponent(meal.id)}"
                   class="replace-button">

                    <img src="../../../assets/icon/swap.svg"
                         alt=""
                         class="replace-icon">

                    <span>Replace</span>

                </a>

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
// LOAD MEAL PLAN DETAILS
// ==========================================

async function loadMealPlanDetails() {

    showLoading();

    try {

        // Simulate a short loading delay
        await new Promise(resolve => setTimeout(resolve, 300));


        // Get plan ID from URL
        const params = new URLSearchParams(window.location.search);

        const planId = params.get("id");


        // For now, use mock data
        // Later, retrieve the plan using its ID from the API
        const plan = mockMealPlan;

        if (!plan) {
            throw new Error("Meal plan not found");
        }


        renderMealPlan(plan);

        hideLoading();

    } catch (error) {

        console.error(
            "Failed to load meal plan details:",
            error
        );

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