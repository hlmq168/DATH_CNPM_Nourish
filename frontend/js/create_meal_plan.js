// ==========================================
// UC-06 - CREATE MEAL PLAN
// Stage 1: Choose Creation Method
// ==========================================


// ==========================================
// USER NUTRITION GOALS (loaded from the API)
// ==========================================

const userNutritionGoal = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0
};

let hasNutritionGoal = false;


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

const goalSummaryElement = document.getElementById("goalSummary");
const dislikedFoodsElement = document.getElementById("dislikedFoods");
const recommendedOptionDesc = document.querySelector(".recommended-option .option-description");


// ==========================================
// PAGE STATE
// ==========================================

let selectedMethod = "recommended";

// Opened for a specific day (?date=yyyy-MM-dd, e.g. from Home): the new plan
// is used on that day. Otherwise it is only saved to the plan list and the
// user picks the day later.
const planDate = (() => {
    const requested = new URLSearchParams(window.location.search).get("date");
    return /^\d{4}-\d{2}-\d{2}$/.test(requested || "") ? requested : null;
})();

const planNameInput = document.getElementById("planNameInput");
const planScheduleNote = document.getElementById("planScheduleNote");

function getPlanName() {
    const name = planNameInput ? planNameInput.value.trim() : "";
    // Empty: the server gives a numbered default name ("Recommended plan 2").
    return name || null;
}


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function formatNumber(value) {
    return Number(value).toLocaleString("en-US");
}

function getDateISO(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function setContinueLabel(text) {
    const btnSpan = continueButton.querySelector("span");
    if (btnSpan) btnSpan.textContent = text;
    else continueButton.textContent = text;
}


// ==========================================
// LOAD USER GOALS AND PREFERENCES
// ==========================================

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
    try {
        const goal = await nutritionGoalApi.getGoal();
        userNutritionGoal.calories = Number(goal.dailyCalories || 0);
        userNutritionGoal.protein = Number(goal.proteinGrams || 0);
        userNutritionGoal.carbs = Number(goal.carbohydrateGrams || 0);
        userNutritionGoal.fat = Number(goal.fatGrams || 0);
        hasNutritionGoal = true;
        renderUserGoals();
    } catch (err) {
        hasNutritionGoal = false;
        if (goalSummaryElement) {
            goalSummaryElement.textContent = err.status === 404
                ? "No nutrition goal yet. Set your goals in Profile to get recommendations."
                : "Could not load your nutrition goals.";
        }
    }
}

async function loadPreferencesFromApi() {
    if (!dislikedFoodsElement) return;
    try {
        const prefs = await preferenceApi.getPreferences();
        const avoided = [...(prefs.allergies || []), ...(prefs.dislikedFoods || [])]
            .map(food => food.name);
        dislikedFoodsElement.textContent = avoided.length > 0
            ? `Avoiding: ${avoided.join(", ")}`
            : "No allergies or disliked foods set.";
    } catch (err) {
        dislikedFoodsElement.textContent = "";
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
// CREATE PLANS THROUGH THE API
// ==========================================

async function createRecommendedMealPlan() {
    const recommendation = await mealPlanApi.recommend(planDate);

    // Deviations are evaluated on the returned totals; the algorithm
    // minimizes them but a restricted food catalog cannot guarantee a match.
    const actual = recommendation.dailyTotal || {};
    const goal = recommendation.target || {};
    const limits = [
        ["calories", "Calories", 5],
        ["proteinGrams", "Protein", 15],
        ["carbohydrateGrams", "Carbs", 15],
        ["fatGrams", "Fat", 15]
    ];
    const outside = limits.flatMap(([key, label, tolerance]) => {
        const targetValue = Number(goal[key]);
        if (!Number.isFinite(targetValue) || targetValue <= 0) return [];
        const percent = Math.abs(Number(actual[key] || 0) - targetValue) / targetValue * 100;
        return percent > tolerance + 0.01
            ? [`${label}: ${percent.toFixed(1)}% difference (target ≤ ${tolerance}%)`]
            : [];
    });
    if (outside.length) {
        const proceed = confirm("The available foods could not meet every nutrition target:\n" +
            outside.join("\n") + "\n\nSave the closest plan anyway?");
        if (!proceed) return null;
    }

    // Recommendations are only a PREVIEW at this stage; don't persist
    // until the user explicitly presses Save plan in the editor.
    return recommendation;
}

// ==========================================
// CONTINUE TO PLAN DETAILS
// ==========================================

async function continueToNextScreen() {
    if (!selectedMethod) {
        return;
    }

    if (selectedMethod === "recommended" && !hasNutritionGoal) {
        alert("Please set your nutrition goals in Profile before generating a recommended plan.");
        return;
    }

    continueButton.disabled = true;
    setContinueLabel("Creating plan...");

    try {
        if (selectedMethod === "recommended") {
            const recommendation = await createRecommendedMealPlan();
            if (!recommendation) {
                continueButton.disabled = false;
                setContinueLabel("Continue");
                return;
            }
            sessionStorage.setItem("nourish_recommendation_draft", JSON.stringify({
                date: planDate,
                name: getPlanName() || "Recommended plan",
                target: recommendation.target,
                meals: recommendation.meals || []
            }));
            const params = new URLSearchParams({ new: "1", kind: "recommended" });
            if (planDate) params.set("date", planDate);
            window.location.href = `manage_meal_plan_update.html?${params}`;
        } else {
            // An unsaved manual draft lives entirely in the edit page.
            // Pressing Back/Cancel does not leave an empty plan in MySQL.
            const params = new URLSearchParams({ new: "1" });
            if (planDate) params.set("date", planDate);
            if (getPlanName()) params.set("name", getPlanName());
            window.location.href = `manage_meal_plan_update.html?${params}`;
        }
    } catch (error) {
        console.error("Failed to create meal plan:", error);

        continueButton.disabled = false;
        setContinueLabel("Continue");

        alert(mealPlanView.errorMessage(error, "Unable to create your meal plan. Please try again."));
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
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }
    loadUserGoalsFromApi();
    loadPreferencesFromApi();
    selectCreationMethod("recommended");

    if (planScheduleNote) {
        planScheduleNote.textContent = planDate
            ? `This plan will be used on ${mealPlanView.formatDate(planDate)}.`
            : "The plan is saved to your list. Choose the day to use it on from the plan's page.";
    }
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeCreateMealPlanPage
    );
} else {
    initializeCreateMealPlanPage();
}
