// ==========================================
// UC-06 - CREATE MEAL PLAN
// Stage 1: Choose Creation Method
// ==========================================


// ==========================================
// MOCK USER NUTRITION GOALS
// Replaced dynamically by MySQL API data
// ==========================================

const userNutritionGoal = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0
};


// ==========================================
// DOM ELEMENTS
// ==========================================

const creationOptions = document.querySelectorAll(
    ".creation-option"
);

const continueButton = document.getElementById(
    "continueButton"
);

const calorieGoalElement = document.getElementById(
    "calorieGoal"
);

const proteinGoalElement = document.getElementById(
    "proteinGoal"
);

const carbsGoalElement = document.getElementById(
    "carbsGoal"
);

const fatGoalElement = document.getElementById(
    "fatGoal"
);


// ==========================================
// PAGE STATE
// ==========================================

let selectedMethod = "recommended";


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function formatNumber(value) {
    return Number(value).toLocaleString("en-US");
}


function getFormattedDate(date = new Date()) {

    return date.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric"
    });

}


function getDateISO(date = new Date()) {

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// ==========================================
// LOAD USER GOALS
// ==========================================

const goalSummaryElement = document.getElementById("goalSummary");
const recommendedOptionDesc = document.querySelector(".recommended-option .option-description");

function renderUserGoals() {

    if (calorieGoalElement) {
        calorieGoalElement.textContent = formatNumber(userNutritionGoal.calories);
    }

    if (proteinGoalElement) {
        proteinGoalElement.textContent = `${userNutritionGoal.protein}g`;
    }

    if (carbsGoalElement) {
        carbsGoalElement.textContent = `${userNutritionGoal.carbs}g`;
    }

    if (fatGoalElement) {
        fatGoalElement.textContent = `${userNutritionGoal.fat}g`;
    }

    if (goalSummaryElement) {
        goalSummaryElement.textContent =
            `${formatNumber(userNutritionGoal.calories)} kcal · P ${userNutritionGoal.protein} g · C ${userNutritionGoal.carbs} g · F ${userNutritionGoal.fat} g`;
    }

    if (recommendedOptionDesc) {
        recommendedOptionDesc.textContent =
            `Rule-based meals generated from your ${formatNumber(userNutritionGoal.calories)} kcal goal and dietary preferences.`;
    }

}

async function loadUserGoalsFromApi() {
    if (window.nutritionGoalApi) {
        try {
            const goal = await nutritionGoalApi.getGoal();
            console.log("[Nourish API] Successfully loaded goal from MySQL:", goal);
            if (goal) {
                userNutritionGoal.calories = Number(goal.dailyCalories || 0);
                userNutritionGoal.protein = Number(goal.proteinGrams || 0);
                userNutritionGoal.carbs = Number(goal.carbohydrateGrams || 0);
                userNutritionGoal.fat = Number(goal.fatGrams || 0);
                renderUserGoals();
            }
        } catch (err) {
            console.warn("[Nourish API] Could not load goals from API:", err);
            if (goalSummaryElement) {
                goalSummaryElement.textContent = "No active nutrition goal found. Please set goals in Profile.";
            }
        }
    }
}


// ==========================================
// SELECT CREATION METHOD
// ==========================================

function selectCreationMethod(method) {

    selectedMethod = method;

    creationOptions.forEach(option => {

        const isSelected =
            option.dataset.method === method;

        option.classList.toggle(
            "selected",
            isSelected
        );

        option.setAttribute(
            "aria-pressed",
            String(isSelected)
        );

    });

}


// ==========================================
// GENERATE PLAN ID
// ==========================================

function generatePlanId() {

    return Date.now();

}


// ==========================================
// CREATE RECOMMENDED MEAL PLAN
// ==========================================

function createRecommendedMealPlan() {

    const planId = generatePlanId();

    return {

        id: planId,

        name: "Recommended plan",

        date: getFormattedDate(),

        status: "Active",

        creationMethod: "recommended",

        nutrition: {

            calories: 2080,

            calorieGoal: userNutritionGoal.calories,

            protein: {
                current: 118,
                goal: userNutritionGoal.protein
            },

            carbs: {
                current: 245,
                goal: userNutritionGoal.carbs
            },

            fat: {
                current: 66,
                goal: userNutritionGoal.fat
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
                        carbs: 55,
                        fat: 12
                    }

                ]
            },


            {
                id: 4,
                type: "Dinner",
                time: "19:00",

                foods: [

                    {
                        id: 104,
                        name: "Salmon & steamed veggies",
                        calories: 610,
                        protein: 41,
                        carbs: 52,
                        fat: 26
                    }

                ]
            }

        ]

    };

}


// ==========================================
// CREATE EMPTY MANUAL MEAL PLAN
// ==========================================

function createManualMealPlan() {

    const planId = generatePlanId();

    return {

        id: planId,

        name: "My meal plan",

        date: getFormattedDate(),

        status: "Active",

        creationMethod: "manual",

        nutrition: {

            calories: 0,

            calorieGoal: userNutritionGoal.calories,

            protein: {
                current: 0,
                goal: userNutritionGoal.protein
            },

            carbs: {
                current: 0,
                goal: userNutritionGoal.carbs
            },

            fat: {
                current: 0,
                goal: userNutritionGoal.fat
            }

        },

        meals: [

            {
                id: 1,
                type: "Breakfast",
                time: "7:00",
                foods: []
            },

            {
                id: 2,
                type: "Lunch",
                time: "12:00",
                foods: []
            },

            {
                id: 3,
                type: "Snack",
                time: "15:30",
                foods: []
            },

            {
                id: 4,
                type: "Dinner",
                time: "19:00",
                foods: []
            }

        ]

    };

}


// ==========================================
// SAVE MEAL PLAN
// ==========================================

function saveMealPlan(plan) {

    const storageKey = `mealPlan_${plan.id}`;

    localStorage.setItem(
        storageKey,
        JSON.stringify(plan)
    );

    // Store the latest created plan ID.
    localStorage.setItem(
        "latestMealPlanId",
        String(plan.id)
    );

}


// ==========================================
// CONTINUE TO PLAN DETAILS
// ==========================================

function continueToNextScreen() {

    if (!selectedMethod) {
        return;
    }

    continueButton.disabled = true;
    const btnSpan = continueButton.querySelector("span");
    if (btnSpan) btnSpan.textContent = "Creating plan...";
    else continueButton.textContent = "Creating plan...";

    try {

        let mealPlan;

        if (selectedMethod === "recommended") {

            mealPlan = createRecommendedMealPlan();

        } else {

            mealPlan = createManualMealPlan();

        }

        saveMealPlan(mealPlan);

        // Open the existing UC-07 Plan Details screen.
        window.location.href =
            `manage_meal_plan_details.html?id=${mealPlan.id}`;

    } catch (error) {

        console.error(
            "Failed to create meal plan:",
            error
        );

        continueButton.disabled = false;
        const btnSpan = continueButton.querySelector("span");
        if (btnSpan) btnSpan.textContent = "Continue";
        else continueButton.textContent = "Continue";

        alert(
            "Unable to create your meal plan. Please try again."
        );

    }

}


// ==========================================
// EVENT LISTENERS
// ==========================================

creationOptions.forEach(option => {

    option.addEventListener("click", () => {

        selectCreationMethod(
            option.dataset.method
        );

    });

});


continueButton.addEventListener(
    "click",
    continueToNextScreen
);


// ==========================================
// INITIALIZE
// ==========================================

function initializeCreateMealPlanPage() {

    loadUserGoalsFromApi();

    selectCreationMethod("recommended");

}


if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeCreateMealPlanPage
    );
} else {
    initializeCreateMealPlanPage();
}