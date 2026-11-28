const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const homeScript = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "home.js"),
    "utf8"
);

function loadHomeScript() {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) {
                elements.set(id, { addEventListener() {} });
            }
            return elements.get(id);
        },
        addEventListener() {}
    };
    const context = {
        document,
        window: { location: { search: "" } },
        URLSearchParams,
        Date,
        Intl,
        console,
        setTimeout,
        clearTimeout,
        alert() {},
        confirm() { return true; }
    };

    vm.createContext(context);
    vm.runInContext(homeScript, context);
    return context;
}

function record(id, overrides = {}) {
    return {
        id,
        mealType: "LUNCH",
        food: { id: 8, name: "Beef pho" },
        foodName: "Beef pho",
        consumedAt: `2026-11-28T${String(11 + id).padStart(2, "0")}:00:00`,
        servings: 1,
        nutritionPerServing: {
            servingSize: 1,
            servingUnit: "bowl",
            calories: 620,
            proteinGrams: 38,
            carbohydrateGrams: 80,
            fatGrams: 14
        },
        nutrition: { calories: 620 },
        comparison: null,
        eaten: true,
        ...overrides
    };
}

test("groups matching logs in Home while retaining each timestamp and record action", () => {
    const context = loadHomeScript();
    const records = [
        record(1, { consumedAt: "2026-11-28T12:00:00" }),
        record(2, { consumedAt: "2026-11-28T13:00:00" }),
        record(3, { consumedAt: "2026-11-28T14:00:00" }),
        record(4, { consumedAt: "2026-11-28T15:00:00" }),
        record(5, { consumedAt: "2026-11-28T16:00:00" }),
        record(6, { mealType: "DINNER" }),
        record(7, {
            nutritionPerServing: {
                servingSize: 1,
                servingUnit: "bowl",
                calories: 700,
                proteinGrams: 38,
                carbohydrateGrams: 80,
                fatGrams: 14
            }
        }),
        record(8, { comparison: { plannedMealId: 71 } })
    ];
    context.records = records;

    const groupedIds = JSON.parse(vm.runInContext(
        "JSON.stringify(groupRecords(records).map(group => group.map(item => item.id)))",
        context
    ));
    const groupedCard = vm.runInContext(
        "createCompletedRecordGroupCard(groupRecords(records)[0])",
        context
    );

    assert.deepEqual(groupedIds, [[1, 2, 3, 4, 5], [6], [7], [8]]);
    assert.match(groupedCard, /Last logged 16:00/);
    assert.match(groupedCard, /5 eaten servings · 3,100 kcal/);
    const actionIds = Array.from(
        groupedCard.matchAll(/data-action="toggle-record"\s+data-record-id="([^"]+)"/g),
        match => match[1]
    );
    assert.deepEqual(actionIds, ["1", "2", "3", "4", "5"]);
    for (const time of ["12:00", "13:00", "14:00", "15:00", "16:00"]) {
        assert.ok(groupedCard.includes(time));
    }
});

test("keeps all logs linked to a planned meal together in its Home card", () => {
    const context = loadHomeScript();
    const records = Array.from({ length: 5 }, (_, index) =>
        record(index + 1, {
            comparison: { plannedMealId: 71 }
        })
    );
    context.records = records;
    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = {
            meals: [{
                id: 71,
                mealType: "LUNCH",
                foods: [{ foodId: 8, name: "Beef pho" }]
            }]
        };
        renderMealRecords();
    `, context);

    const renderedHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);

    assert.match(renderedHtml, /5 logs/);
    assert.equal(
        (renderedHtml.match(/data-action="toggle-record"/g) || []).length,
        5
    );
    assert.equal((renderedHtml.match(/class="meal-record-group"/g) || []).length, 1);
});

test("uneaten duplicate logs remain visible but are excluded from totals", () => {
    const context = loadHomeScript();
    const records = [
        record(1, { eaten: true }),
        record(2, { eaten: true }),
        record(3, { eaten: false })
    ];
    context.records = records;

    const groupedCard = vm.runInContext(
        "createCompletedRecordGroupCard(groupRecords(records)[0])",
        context
    );
    const totals = JSON.parse(vm.runInContext(
        "JSON.stringify(calculateDailyNutrition(records))",
        context
    ));

    assert.match(groupedCard, /2 of 3 eaten/);
    assert.match(groupedCard, /2 eaten servings · 1,240 kcal/);
    assert.match(groupedCard, /NOT EATEN/);
    assert.equal(totals.calories, 1240);
});

test("repeat action pre-fills the existing food or manual nutrition in a new log form", () => {
    const context = loadHomeScript();
    const records = [
        record(1, { comparison: { plannedMealId: 71 } }),
        record(2, {
            food: null,
            foodName: "Homemade soup",
            nutritionPerServing: {
                calories: 300,
                proteinGrams: 20,
                carbohydrateGrams: 30,
                fatGrams: 10
            }
        })
    ];
    context.records = records;
    vm.runInContext(`
        currentRecords = records;
        selectedDate = new Date(2026, 10, 28);
    `, context);

    vm.runInContext(
        'openRepeatRecord({ dataset: { recordId: "1" } })',
        context
    );
    const foodUrl = new URL(context.window.location.href, "http://localhost");
    assert.equal(foodUrl.pathname, "/home_record_meal.html");
    assert.equal(foodUrl.searchParams.get("date"), "2026-11-28");
    assert.equal(foodUrl.searchParams.get("mealType"), "LUNCH");
    assert.equal(foodUrl.searchParams.get("foodId"), "8");
    assert.equal(foodUrl.searchParams.get("plannedMealId"), "71");

    vm.runInContext(
        'openRepeatRecord({ dataset: { recordId: "2" } })',
        context
    );
    const manualUrl = new URL(context.window.location.href, "http://localhost");
    assert.equal(manualUrl.pathname, "/home_record_meal_manual.html");
    assert.equal(manualUrl.searchParams.get("foodName"), "Homemade soup");
    assert.equal(manualUrl.searchParams.get("calories"), "300");
    assert.equal(manualUrl.searchParams.get("proteinGrams"), "20");
});
