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
const scheduleCalendar = document.getElementById("scheduleCalendar");
const calendarMonthTitle = document.getElementById("calendarMonthTitle");
const calendarDays = document.getElementById("calendarDays");
const previousCalendarMonthButton =
    document.getElementById("previousCalendarMonth");
const nextCalendarMonthButton =
    document.getElementById("nextCalendarMonth");
const calendarSelectedDate =
    document.getElementById("calendarSelectedDate");
const calendarSelectedPlanCount =
    document.getElementById("calendarSelectedPlanCount");
const calendarPlanList = document.getElementById("calendarPlanList");
const calendarNoPlans = document.getElementById("calendarNoPlans");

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

function createMealPlanCard(plan, detailsDate = chosenDay) {

    const isActive = plan.status === "Active";

    const cardClass = isActive ? "active-plan" : "";

    const statusClass = getStatusClass(plan.status);
    const dateQuery = detailsDate
        ? `&date=${encodeURIComponent(detailsDate)}`
        : "";

    return `
        <a href="manage_meal_plan_details.html?id=${encodeURIComponent(plan.id)}${dateQuery}"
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
let calendarVisibleMonth = null;
let calendarSelectedDateKey = null;

function dateToKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function dateFromKey(dateKey) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey || "")) {
        return null;
    }

    const [year, month, day] = dateKey.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
        ? date
        : null;
}

function formatCalendarDate(dateKey, options) {
    const date = dateFromKey(dateKey);
    if (!date) {
        return "";
    }

    return date.toLocaleDateString("en-US", options);
}

function getSchedulePlansByDate() {
    return mealPlansByList.schedule.reduce((plansByDate, plan) => {
        if (!dateFromKey(plan.dateISO)) {
            return plansByDate;
        }

        if (!plansByDate.has(plan.dateISO)) {
            plansByDate.set(plan.dateISO, []);
        }
        plansByDate.get(plan.dateISO).push(plan);
        return plansByDate;
    }, new Map());
}

function renderCalendarSelection(plansByDate) {
    const plansForDate = [...(plansByDate.get(calendarSelectedDateKey) || [])]
        .sort((a, b) => Number(b.status === "Active") - Number(a.status === "Active"));
    const formattedDate = formatCalendarDate(calendarSelectedDateKey, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    });

    calendarSelectedDate.textContent = `Plans for ${formattedDate}`;
    calendarSelectedPlanCount.textContent =
        `${plansForDate.length} ${plansForDate.length === 1 ? "plan" : "plans"}`;
    calendarPlanList.innerHTML = plansForDate
        .map(plan => createMealPlanCard(plan, calendarSelectedDateKey))
        .join("");
    calendarNoPlans.hidden = plansForDate.length > 0;
}

function renderScheduleCalendar() {
    if (!calendarVisibleMonth || !calendarSelectedDateKey) {
        return;
    }

    const year = calendarVisibleMonth.getFullYear();
    const month = calendarVisibleMonth.getMonth();
    const plansByDate = getSchedulePlansByDate();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    calendarMonthTitle.textContent = calendarVisibleMonth.toLocaleDateString(
        "en-US",
        { month: "long", year: "numeric" }
    );

    for (let index = 0; index < firstWeekday; index++) {
        cells.push('<span class="calendar-day-placeholder" aria-hidden="true"></span>');
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = dateToKey(new Date(year, month, day));
        const plansForDate = plansByDate.get(dateKey) || [];
        const hasPlans = plansForDate.length > 0;
        const isSelected = dateKey === calendarSelectedDateKey;
        const classNames = [
            "calendar-day",
            hasPlans ? "has-plan" : "",
            isSelected ? "selected" : ""
        ].filter(Boolean).join(" ");
        const planDescription = hasPlans
            ? `, ${plansForDate.length} ${plansForDate.length === 1 ? "plan" : "plans"} scheduled`
            : ", no plan scheduled";

        cells.push(`
            <button
                type="button"
                class="${classNames}"
                data-calendar-date="${dateKey}"
                aria-label="${formatCalendarDate(dateKey, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric"
                })}${planDescription}"
                aria-pressed="${isSelected}"
                title="${hasPlans ? "View scheduled plan" : "No plan scheduled"}"
            >${day}</button>
        `);
    }

    while (cells.length % 7 !== 0) {
        cells.push('<span class="calendar-day-placeholder" aria-hidden="true"></span>');
    }

    calendarDays.innerHTML = cells.join("");
    renderCalendarSelection(plansByDate);
}

function initializeScheduleCalendar() {
    const initialDate = dateFromKey(chosenDay) || new Date();
    calendarSelectedDateKey = dateToKey(initialDate);
    calendarVisibleMonth = new Date(
        initialDate.getFullYear(),
        initialDate.getMonth(),
        1
    );

    previousCalendarMonthButton.addEventListener("click", () => {
        calendarVisibleMonth = new Date(
            calendarVisibleMonth.getFullYear(),
            calendarVisibleMonth.getMonth() - 1,
            1
        );
        calendarSelectedDateKey = dateToKey(calendarVisibleMonth);
        renderScheduleCalendar();
    });
    nextCalendarMonthButton.addEventListener("click", () => {
        calendarVisibleMonth = new Date(
            calendarVisibleMonth.getFullYear(),
            calendarVisibleMonth.getMonth() + 1,
            1
        );
        calendarSelectedDateKey = dateToKey(calendarVisibleMonth);
        renderScheduleCalendar();
    });
    calendarDays.addEventListener("click", event => {
        const selectedDay = event.target.closest("[data-calendar-date]");
        if (!selectedDay) {
            return;
        }

        calendarSelectedDateKey = selectedDay.dataset.calendarDate;
        renderScheduleCalendar();
    });
}

function renderSelectedPlanList() {
    const mealPlans = mealPlansByList[selectedPlanList];
    const isSavedList = selectedPlanList === "saved";

    plansCount.textContent = isSavedList
        ? `SAVED PLANS (${mealPlans.length})`
        : `SCHEDULE (${mealPlans.length})`;

    if (!isSavedList) {
        mealPlansContainer.hidden = true;
        emptyPlansMessage.hidden = true;
        scheduleCalendar.hidden = false;
        renderScheduleCalendar();
        return;
    }

    mealPlansContainer.hidden = false;
    scheduleCalendar.hidden = true;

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
    scheduleCalendar.hidden = true;

    mealPlansContainer.innerHTML = "";
}


function showError() {

    loadingPlansMessage.hidden = true;

    emptyPlansMessage.hidden = true;
    errorPlansMessage.hidden = false;
    scheduleCalendar.hidden = true;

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

    initializeScheduleCalendar();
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
