// ==========================================
// UC07 - MANAGE MEAL PLANS
// Stage 1: Display My Meal Plans
// ==========================================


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

const planListTabs = document.querySelectorAll("[data-plan-list]");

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
        <a href="manage_meal_plan_details.html?id=${encodeURIComponent(plan.id)}${chosenDay ? `&date=${chosenDay}` : ""}"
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
                · ${Number(plan.mealCount)} foods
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

let mealPlansByList = { saved: [], schedule: [] };
let selectedPlanList = "saved";

function renderSelectedPlanList() {
    const mealPlans = mealPlansByList[selectedPlanList];
    const isSavedList = selectedPlanList === "saved";

    plansCount.textContent = isSavedList
        ? `SAVED PLANS (${mealPlans.length})`
        : `SCHEDULE (${mealPlans.length})`;

    if (mealPlans.length === 0) {

        mealPlansContainer.innerHTML = "";

        emptyPlansMessage.querySelector("h3").textContent = isSavedList
            ? "No saved plans yet"
            : "No scheduled plans yet";
        emptyPlansMessage.querySelector("p").textContent = isSavedList
            ? "Create a plan to reuse it on any date."
            : "Plans you apply to a date will appear here.";
        emptyPlansMessage.hidden = false;

        return;
    }

    emptyPlansMessage.hidden = true;

    mealPlansContainer.innerHTML = mealPlans
        .map(plan => createMealPlanCard(plan))
        .join("");
}

function renderMealPlans(mealPlans) {
    mealPlansByList = {
        saved: mealPlans.filter(plan => !plan.dateISO),
        schedule: mealPlans.filter(plan => Boolean(plan.dateISO))
    };
    renderSelectedPlanList();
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
// LOAD MEAL PLANS FROM THE API
// ==========================================

async function loadCalorieGoal() {
    try {
        const goal = await nutritionGoalApi.getGoal();
        return Number(goal.dailyCalories) || 0;
    } catch (error) {
        return 0;
    }
}

function toCardData(plan, calorieGoal) {
    const calories = Number(plan.totalCalories) || 0;
    return {
        id: plan.id,
        name: plan.name,
        status: mealPlanView.statusLabel(plan),
        dateISO: plan.date,
        date: mealPlanView.formatDate(plan.date),
        calories: Math.round(calories),
        mealCount: plan.mealCount,
        progress: calorieGoal > 0 ? (calories / calorieGoal) * 100 : 0
    };
}

async function loadMealPlans() {
    showLoading();

    try {
        const [mealPlans, calorieGoal] = await Promise.all([
            mealPlanApi.getPlans(),
            loadCalorieGoal()
        ]);

        renderMealPlans(
            (mealPlans || []).map(plan => toCardData(plan, calorieGoal))
        );

        loadingPlansMessage.hidden = true;
    } catch (error) {
        console.error("Failed to load meal plans:", error);
        showError();
    }
}


// ==========================================
// INITIALIZE PAGE
// ==========================================

function initializeMealPlansPage() {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }


    loadMealPlans();

    planListTabs.forEach(tab => {
        tab.addEventListener("click", () => {
            selectedPlanList = tab.dataset.planList;
            planListTabs.forEach(item => {
                const isSelected = item === tab;
                item.classList.toggle("active", isSelected);
                item.setAttribute("aria-selected", String(isSelected));
            });
            renderSelectedPlanList();
        });
    });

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

// ==========================================
// CHOOSING A PLAN FOR A DAY (?date=yyyy-MM-dd)
// Opened from Home for a day without a plan: each saved plan opens
// with that day pre-selected, and "+ New plan" creates one for it.
// ==========================================

const chosenDay = (() => {
    const requested = new URLSearchParams(window.location.search).get("date");
    return /^\d{4}-\d{2}-\d{2}$/.test(requested || "") ? requested : null;
})();

if (chosenDay) {
    const banner = document.getElementById("chooseDayBanner");
    const newPlanLink = document.getElementById("newPlanLink");

    if (banner) {
        banner.textContent =
            `Choose a saved plan to use on ${mealPlanView.formatDate(chosenDay)}, or create a new one.`;
        banner.hidden = false;
    }

    if (newPlanLink) {
        newPlanLink.href = `create_meal_plan.html?date=${chosenDay}`;
    }
}
