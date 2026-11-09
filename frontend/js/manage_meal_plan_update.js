// ==========================================
// MOCK MEAL PLAN DATA
// ==========================================

const mockMealPlan = {
    id: 1,
    name: "Recommended plan",
    date: "Thu, 15 Oct 2026",
    calorieGoal: 2150,

    meals: [
        {
            type: "Breakfast",
            foods: [
                {
                    id: 1,
                    name: "Oatmeal, banana & chia",
                    calories: 420,
                    protein: 14,
                    carbs: 68,
                    fat: 10
                }
            ]
        },
        {
            type: "Lunch",
            foods: [
                {
                    id: 2,
                    name: "Grilled chicken rice bowl",
                    calories: 650,
                    protein: 45,
                    carbs: 70,
                    fat: 18
                }
            ]
        },
        {
            type: "Snack",
            foods: []
        },
        {
            type: "Dinner",
            foods: [
                {
                    id: 3,
                    name: "Salmon & steamed veggies",
                    calories: 610,
                    protein: 42,
                    carbs: 38,
                    fat: 30
                }
            ]
        }
    ]
};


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


// ==========================================
// CURRENT MEAL PLAN
// ==========================================

const STORAGE_KEY = `mealPlan_${mockMealPlan.id}`;

let currentMealPlan = structuredClone(mockMealPlan);

let originalPlan = null;

let nextFoodId = 4;


// ==========================================
// HELPER FUNCTIONS
// ==========================================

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


function formatNumber(value) {
    return Number(value).toLocaleString("en-US");
}


function showToast(message) {
    toastMessage.textContent = message;
    toastMessage.classList.add("show");

    setTimeout(() => {
        toastMessage.classList.remove("show");
    }, 2500);
}

// ==========================================
// LOAD EXISTING MEAL PLAN
// ==========================================

function loadExistingMealPlan() {

    const params = new URLSearchParams(window.location.search);

    const planId = params.get("id") || mockMealPlan.id;

    const savedPlan = localStorage.getItem(
        `mealPlan_${planId}`
    );

    if (!savedPlan) {

        // Fallback when the page is opened directly
        currentMealPlan = structuredClone(mockMealPlan);

        originalPlan = {
            id: mockMealPlan.id,
            name: mockMealPlan.name,
            date: mockMealPlan.date,
            status: "Active",

            nutrition: {
                calorieGoal: mockMealPlan.calorieGoal,

                protein: { goal: 120 },
                carbs: { goal: 250 },
                fat: { goal: 70 }
            }
        };

        return;
    }

    originalPlan = JSON.parse(savedPlan);

    // Convert the Details screen data structure
    // into the structure used by this update screen
    currentMealPlan = {

        id: originalPlan.id,

        name: originalPlan.name,

        date: originalPlan.date,

        calorieGoal: originalPlan.nutrition.calorieGoal,

        meals: originalPlan.meals.map(meal => ({

            type: meal.type,

            foods: meal.foods.map(food => ({
                ...food
            }))

        }))

    };

    // Generate unique IDs for newly added foods
    const existingIds = currentMealPlan.meals
        .flatMap(meal => meal.foods)
        .map(food => Number(food.id) || 0);

    nextFoodId = Math.max(0, ...existingIds) + 1;

    // Sync calorie goal with user's real goal from database
    if (window.nutritionGoalApi) {
        nutritionGoalApi.getGoal()
            .then(goal => {
                if (goal && currentMealPlan) {
                    currentMealPlan.calorieGoal = Number(goal.dailyCalories || currentMealPlan.calorieGoal);
                    renderPlanSummary();
                }
            })
            .catch(() => {});
    }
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
                totalCalories += Number(food.calories);
            });
        }
    });

    return {
        totalCalories,
        totalMeals
    };
}


// ==========================================
// CREATE FOOD ROW
// ==========================================

function createFoodRow(food, mealType) {

    return `
        <div class="meal-food-row">

            <div class="food-card">

                <div class="food-thumbnail">
                    <img
                        src="../../../assets/icon/utensils.svg"
                        alt=""
                    >
                </div>

                <div class="food-information">

                    <p class="food-name">
                        ${escapeHTML(food.name)}
                    </p>

                    <p class="food-macros">
                        P ${food.protein}g ·
                        C ${food.carbs}g ·
                        F ${food.fat}g
                    </p>

                </div>

                <span class="food-calories">
                    ${formatNumber(food.calories)} kcal
                </span>

            </div>

            <button
                type="button"
                class="remove-food-button"
                data-action="remove-food"
                data-meal="${escapeHTML(mealType)}"
                data-food-id="${food.id}"
                aria-label="Remove ${escapeHTML(food.name)}"
            >
                <img
                    src="../../../assets/icon/icon_x.svg"
                    alt=""
                >
            </button>

        </div>
    `;
}


// ==========================================
// CREATE MEAL SECTION
// ==========================================

function createMealSection(meal) {

    const foodContent = meal.foods.length > 0

        ? meal.foods.map(food =>
            createFoodRow(food, meal.type)
        ).join("")

        : `
            <button
                type="button"
                class="add-food-button"
                data-action="add-food"
                data-meal="${escapeHTML(meal.type)}"
            >
                <span>+</span>
                Add food to ${escapeHTML(meal.type.toLowerCase())}
            </button>
        `;

    return `
        <section class="meal-section">

            <h2 class="meal-section-title">
                ${escapeHTML(meal.type)}
            </h2>

            ${foodContent}

        </section>
    `;
}


// ==========================================
// RENDER ALL MEAL SECTIONS
// ==========================================

function renderMealSections() {

    mealSections.innerHTML = currentMealPlan.meals
        .map(meal => createMealSection(meal))
        .join("");
}


// ==========================================
// UPDATE PLAN SUMMARY
// ==========================================

function updatePlanSummary() {

    const {
        totalCalories,
        totalMeals
    } = calculatePlanTotals();

    const calorieGoal = currentMealPlan.calorieGoal;

    const progress = calorieGoal > 0
        ? Math.min((totalCalories / calorieGoal) * 100, 100)
        : 0;

    mealCountElement.textContent =
        `Plan total · ${totalMeals} meals`;

    calorieSummaryElement.textContent =
        `${formatNumber(totalCalories)} / ${formatNumber(calorieGoal)} kcal`;

    summaryProgressFill.style.width = `${progress}%`;

    updateWarning(totalCalories);
}


// ==========================================
// UPDATE WARNING
// ==========================================

function updateWarning(totalCalories) {

    const calorieGoal = currentMealPlan.calorieGoal;

    const isBelowGoal = totalCalories < calorieGoal;

    warningCard.hidden = !isBelowGoal;

    if (isBelowGoal) {

        const difference = calorieGoal - totalCalories;

        warningTitle.textContent = "Nutrition below your goal";

        warningMessage.textContent =
            `Your plan is now ${formatNumber(difference)} kcal below your goal. Add food or save as is.`;

    }
}


// ==========================================
// REMOVE FOOD
// ==========================================

function removeFood(mealType, foodId) {

    const meal = currentMealPlan.meals.find(
        item => item.type === mealType
    );

    if (!meal) return;

    meal.foods = meal.foods.filter(
        food => food.id !== foodId
    );

    renderMealSections();
    updatePlanSummary();

    showToast("Food removed from your plan.");
}


// ==========================================
// ADD FOOD
// ==========================================

function addFood(mealType) {

    const meal = currentMealPlan.meals.find(
        item => item.type === mealType
    );

    if (!meal) return;

    const foodName = prompt("Enter food name:");

    if (!foodName || !foodName.trim()) {
        return;
    }

    const caloriesInput = prompt("Enter calories (kcal):");

    if (
        caloriesInput === null ||
        caloriesInput.trim() === "" ||
        !Number.isFinite(Number(caloriesInput)) ||
        Number(caloriesInput) < 0
    ) {
        showToast("Please enter a valid calorie value.");
        return;
    }

    const newFood = {
        id: nextFoodId++,
        name: foodName.trim(),
        calories: Number(caloriesInput),
        protein: 0,
        carbs: 0,
        fat: 0
    };

    meal.foods.push(newFood);

    renderMealSections();
    updatePlanSummary();

    showToast("Food added to your plan.");
}


// ==========================================
// EVENT DELEGATION
// ==========================================

mealSections.addEventListener("click", event => {

    const actionButton = event.target.closest("[data-action]");

    if (!actionButton) return;

    const action = actionButton.dataset.action;
    const mealType = actionButton.dataset.meal;

    if (action === "remove-food") {

        const foodId = Number(actionButton.dataset.foodId);

        removeFood(mealType, foodId);

    }

    if (action === "add-food") {

        addFood(mealType);

    }
});


// ==========================================
// SAVE CHANGES
// ==========================================

function saveChanges() {

    const totals = calculatePlanTotals();

    const totalMacros = {
        protein: 0,
        carbs: 0,
        fat: 0
    };

    currentMealPlan.meals.forEach(meal => {

        meal.foods.forEach(food => {

            totalMacros.protein += Number(food.protein) || 0;
            totalMacros.carbs += Number(food.carbs) || 0;
            totalMacros.fat += Number(food.fat) || 0;

        });

    });

    const savedPlan = {

        ...originalPlan,

        id: currentMealPlan.id,

        name: currentMealPlan.name,

        date: currentMealPlan.date,

        nutrition: {

            ...originalPlan.nutrition,

            calories: totals.totalCalories,

            calorieGoal: currentMealPlan.calorieGoal,

            protein: {
                current: totalMacros.protein,
                goal: originalPlan.nutrition.protein.goal
            },

            carbs: {
                current: totalMacros.carbs,
                goal: originalPlan.nutrition.carbs.goal
            },

            fat: {
                current: totalMacros.fat,
                goal: originalPlan.nutrition.fat.goal
            }

        },

        meals: currentMealPlan.meals.map(meal => {

            const previousMeal = originalPlan.meals.find(
                item => item.type === meal.type
            );

            return {

                id: previousMeal?.id ?? meal.type,

                type: meal.type,

                time: previousMeal?.time ?? "",

                foods: meal.foods.map(food => ({
                    ...food
                }))

            };

        })

    };

    localStorage.setItem(
        `mealPlan_${savedPlan.id}`,
        JSON.stringify(savedPlan)
    );

    showToast("Meal plan changes saved.");

    // Return to Plan Details after saving
    setTimeout(() => {

        window.location.href =
            `manage_meal_plan_details.html?id=${savedPlan.id}`;

    }, 500);
}


// ==========================================
// INITIALIZE PAGE
// ==========================================

function initializeUpdatePage() {

    loadExistingMealPlan();

    planSubtitle.textContent =
        `${currentMealPlan.name} · ${currentMealPlan.date}`;

    renderMealSections();

    updatePlanSummary();
}


// ==========================================
// BUTTON EVENTS
// ==========================================

saveButton.addEventListener("click", saveChanges);


cancelButton.addEventListener("click", () => {

    window.location.href =
        `manage_meal_plan_details.html?id=${currentMealPlan.id}`;

});


backButton.addEventListener("click", () => {

    window.location.href =
        `manage_meal_plan_details.html?id=${currentMealPlan.id}`;

});


// ==========================================
// START
// ==========================================

document.addEventListener("DOMContentLoaded", initializeUpdatePage);