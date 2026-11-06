// ==========================================
// UC07 - MANAGE MEAL PLANS
// Stage 1: Display My Meal Plans
// ==========================================


// ==========================================
// MOCK DATA
// Simulates the backend API response
// ==========================================

const mockMealPlans = [
    {
        id: 1,
        name: "Recommended plan",
        status: "Active",
        date: "Today · Thu, 15 Oct 2026",
        calories: 2080,
        mealCount: 4,
        progress: 92
    },
    {
        id: 2,
        name: "High-protein day",
        status: "Manual",
        date: "Fri, 16 Oct 2026",
        calories: 2120,
        mealCount: 4,
        progress: 65
    },
    {
        id: 3,
        name: "Light vegetarian day",
        status: "Recommended",
        date: "Sat, 17 Oct 2026",
        calories: 1980,
        mealCount: 4,
        progress: 45
    },
    {
        id: 4,
        name: "Weekend family meals",
        status: "Manual",
        date: "Sun, 18 Oct 2026",
        calories: 2200,
        mealCount: 3,
        progress: 0
    }
];


// ==========================================
// DOM ELEMENTS
// ==========================================

const mealPlansContainer =
    document.getElementById("mealPlansContainer");

const plansCount =
    document.getElementById("plansCount");

const emptyPlansMessage =
    document.getElementById("emptyPlansMessage");

const loadingPlansMessage =
    document.getElementById("loadingPlansMessage");

const errorPlansMessage =
    document.getElementById("errorPlansMessage");

const retryLoadButton =
    document.getElementById("retryLoadButton");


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


function getProgress(value) {

    const progress = Number(value);

    if (!Number.isFinite(progress)) {
        return 0;
    }

    return Math.min(100, Math.max(0, progress));
}


function formatCalories(calories) {

    return Number(calories).toLocaleString("en-US");
}


function getStatusClass(status) {

    switch (status) {

        case "Active":
            return "active-status";

        case "Manual":
            return "manual-status";

        case "Recommended":
            return "recommended-status";

        default:
            return "manual-status";
    }
}


// ==========================================
// RENDER MEAL PLAN CARD
// ==========================================

function createMealPlanCard(plan) {

    const isActive = plan.status === "Active";

    const cardClass = isActive ? "active-plan" : "";

    const statusClass = getStatusClass(plan.status);

    return `
        <a href="manage_meal_plan_details.html?id=${encodeURIComponent(plan.id)}"
           class="meal-plan-card ${cardClass}">

            <div class="meal-plan-header">

                <h3>${escapeHTML(plan.name)}</h3>

                <span class="plan-status ${statusClass}">
                    ${escapeHTML(plan.status)}
                </span>

            </div>

            <p class="plan-date">
                ${escapeHTML(plan.date)}
            </p>

            <p class="plan-meta">
                ${formatCalories(plan.calories)} kcal
                · ${Number(plan.mealCount)} meals
            </p>

            <div class="progress-track">

                <div class="progress-fill"
                     style="width: ${getProgress(plan.progress)}%">
                </div>

            </div>

        </a>
    `;
}


// ==========================================
// RENDER ALL MEAL PLANS
// ==========================================

function renderMealPlans(mealPlans) {

    plansCount.textContent =
        `YOUR PLANS (${mealPlans.length})`;

    if (mealPlans.length === 0) {

        mealPlansContainer.innerHTML = "";

        emptyPlansMessage.hidden = false;

        return;
    }

    emptyPlansMessage.hidden = true;

    mealPlansContainer.innerHTML = mealPlans
        .map(plan => createMealPlanCard(plan))
        .join("");
}


// ==========================================
// UI STATE MANAGEMENT
// ==========================================

function showLoading() {

    loadingPlansMessage.hidden = false;

    emptyPlansMessage.hidden = true;
    errorPlansMessage.hidden = true;

    mealPlansContainer.innerHTML = "";
}


function showError() {

    loadingPlansMessage.hidden = true;

    emptyPlansMessage.hidden = true;
    errorPlansMessage.hidden = false;

    mealPlansContainer.innerHTML = "";
}


// ==========================================
// LOAD MEAL PLANS
// ==========================================

async function loadMealPlans() {

    showLoading();

    try {

        // Simulate a short loading delay
        await new Promise(resolve => setTimeout(resolve, 300));

        const mealPlans = mockMealPlans;

        renderMealPlans(mealPlans);

        loadingPlansMessage.hidden = true;

    } catch (error) {

        console.error("Failed to load meal plans:", error);

        showError();
    }
}


// ==========================================
// BACKEND INTEGRATION - FUTURE
// ==========================================

/*
async function loadMealPlans() {

    showLoading();

    try {

        const response = await fetch("/api/meal-plans");

        if (!response.ok) {
            throw new Error("Failed to fetch meal plans");
        }

        const mealPlans = await response.json();

        renderMealPlans(mealPlans);

        loadingPlansMessage.hidden = true;

    } catch (error) {

        console.error("Failed to load meal plans:", error);

        showError();
    }
}
*/


// ==========================================
// INITIALIZE PAGE
// ==========================================

function initializeMealPlansPage() {

    loadMealPlans();

    if (retryLoadButton) {

        retryLoadButton.addEventListener("click", () => {
            loadMealPlans();
        });
    }

}


document.addEventListener(
    "DOMContentLoaded",
    initializeMealPlansPage
);