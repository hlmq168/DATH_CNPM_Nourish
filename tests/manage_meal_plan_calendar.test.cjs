const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const script = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "manage_meal_plan.js"),
    "utf8"
);
const styles = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "css", "manage_meal_plan.css"),
    "utf8"
);
const responsiveStyles = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "css", "responsive.css"),
    "utf8"
);

function createElement() {
    return {
        addEventListener(type, handler) {
            this.handlers = this.handlers || {};
            this.handlers[type] = handler;
        },
        classList: {
            toggle() {}
        },
        dataset: {},
        hidden: false,
        innerHTML: "",
        textContent: "",
        querySelector() {
            return createElement();
        },
        setAttribute() {}
    };
}

function createCalendarContext() {
    const elements = new Map();
    const tabs = ["saved", "schedule"].map(planList => {
        const tab = createElement();
        tab.dataset.planList = planList;
        return tab;
    });
    const document = {
        addEventListener() {},
        getElementById(id) {
            if (!elements.has(id)) {
                elements.set(id, createElement());
            }
            return elements.get(id);
        },
        querySelectorAll() {
            return tabs;
        }
    };
    const context = {
        document,
        window: { location: { search: "" } },
        URLSearchParams,
        console,
        Date
    };

    vm.createContext(context);
    vm.runInContext(script, context);
    vm.runInContext("initializeScheduleCalendar()", context);

    return { context, elements };
}

const scheduledPlans = [
    {
        id: 21,
        name: "Dinner plan",
        dateISO: "2026-02-14",
        date: "Feb 14, 2026",
        status: "Active",
        calories: 1800,
        mealCount: 3,
        progress: 75
    },
    {
        id: 22,
        name: "Weekend plan",
        dateISO: "2026-02-20",
        date: "Feb 20, 2026",
        status: "Manual",
        calories: 1600,
        mealCount: 2,
        progress: 65
    }
];

function showFebruaryCalendar(context) {
    context.scheduledPlans = scheduledPlans;
    vm.runInContext(`
        mealPlansByList.schedule = scheduledPlans;
        selectedPlanList = "schedule";
        calendarVisibleMonth = new Date(2026, 1, 1);
        calendarSelectedDateKey = "2026-02-14";
        renderSelectedPlanList();
    `, context);
}

test("calendar highlights scheduled days and displays the selected day's plan", () => {
    const { context, elements } = createCalendarContext();
    showFebruaryCalendar(context);

    const calendarHtml = elements.get("calendarDays").innerHTML;

    assert.equal(elements.get("scheduleCalendar").hidden, false);
    assert.match(elements.get("calendarMonthTitle").textContent, /February 2026/);
    assert.match(calendarHtml, /class="calendar-day has-plan selected"[^>]*data-calendar-date="2026-02-14"/);
    assert.match(calendarHtml, /class="calendar-day has-plan"[^>]*data-calendar-date="2026-02-20"/);
    assert.match(calendarHtml, /data-calendar-date="2026-02-14"[^>]*aria-pressed="true"/);
    assert.match(elements.get("calendarSelectedDate").textContent, /Saturday, February 14, 2026/);
    assert.match(elements.get("calendarPlanList").innerHTML, /Dinner plan/);
    assert.doesNotMatch(elements.get("calendarPlanList").innerHTML, /Weekend plan/);
});

test("clicking a calendar day changes the plan details shown below", () => {
    const { context, elements } = createCalendarContext();
    showFebruaryCalendar(context);

    elements.get("calendarDays").handlers.click({
        target: {
            closest() {
                return { dataset: { calendarDate: "2026-02-20" } };
            }
        }
    });

    assert.match(elements.get("calendarSelectedDate").textContent, /Friday, February 20, 2026/);
    assert.match(elements.get("calendarPlanList").innerHTML, /Weekend plan/);
    assert.doesNotMatch(elements.get("calendarPlanList").innerHTML, /Dinner plan/);
});

test("month navigation moves the calendar and selects its first day", () => {
    const { context, elements } = createCalendarContext();
    showFebruaryCalendar(context);

    elements.get("nextCalendarMonth").handlers.click();

    assert.match(elements.get("calendarMonthTitle").textContent, /March 2026/);
    assert.match(elements.get("calendarSelectedDate").textContent, /Sunday, March 1, 2026/);
    assert.equal(elements.get("calendarNoPlans").hidden, false);
});

test("keeps the saved plan list hidden against the desktop grid rule", () => {
    assert.match(responsiveStyles, /\.manage-meal-plan-page \.meal-plans-list\s*\{\s*display:\s*grid/);
    assert.match(styles, /\.manage-meal-plan-page \.meal-plans-list\[hidden\]\s*,\s*\.schedule-calendar\[hidden\]\s*\{\s*display:\s*none/);
});

test("keeps bottom navigation in the viewport while schedule content scrolls", () => {
    assert.match(styles, /\.manage-meal-plan-page\s*\{[^}]*height:\s*100vh;\s*height:\s*100dvh;[^}]*overflow:\s*hidden;/s);
    assert.match(styles, /\.manage-meal-plan-page \.main-content\s*\{[^}]*flex:\s*1;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/s);
    assert.match(styles, /\.manage-meal-plan-page \.bottom-navigation\s*\{[^}]*flex-shrink:\s*0;/s);
});
