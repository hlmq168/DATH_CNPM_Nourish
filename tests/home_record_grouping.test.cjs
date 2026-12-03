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
    assert.match(renderedHtml, /class="meal-record-row meal-record-group-row"/);
    assert.equal(
        (renderedHtml.match(/data-action="toggle-record"/g) || []).length,
        5
    );
    assert.equal((renderedHtml.match(/class="meal-record-group"/g) || []).length, 1);
    assert.equal((renderedHtml.match(/data-action="repeat-record"/g) || []).length, 1);
});

test("uses the scheduled time only for linked records in a mixed group", () => {
    const context = loadHomeScript();
    context.records = [
        record(52, {
            mealType: "DINNER",
            consumedAt: "2026-12-03T16:54:00",
            comparison: { plannedMealId: 61 },
            isEdited: true,
            eaten: false
        }),
        record(54, {
            id: 54,
            mealType: "DINNER",
            consumedAt: "2026-12-03T17:15:00",
            isEdited: true,
            eaten: false
        })
    ];
    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = {
            meals: [{
                id: 61,
                mealType: "DINNER",
                time: "19:00",
                foods: [{ foodId: 8, name: "Beef pho" }]
            }]
        };
        renderMealRecords();
    `, context);

    const renderedHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);

    assert.match(renderedHtml, /DINNER\s+· PLANNED\s+· 19:00\s+· NOT EATEN/);
    assert.match(renderedHtml, /17:15\s+· NOT EATEN/);
    assert.doesNotMatch(renderedHtml, /17:15\s+· PLANNED/);
    assert.doesNotMatch(renderedHtml, /17:15\s+· NOT EATEN[\s\S]*19:00\s+· NOT EATEN/);
});

test("shows the repeat action for a single record linked to a planned meal", () => {
    const context = loadHomeScript();
    context.records = [record(1, { comparison: { plannedMealId: 71 } })];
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
    assert.equal((renderedHtml.match(/data-action="repeat-record"/g) || []).length, 1);
});

test("shows an unchecked plan-linked record instead of duplicating its planned meal", () => {
    const context = loadHomeScript();
    context.records = [
        record(52, {
            mealType: "DINNER",
            food: { id: 1, name: "Beef pho" },
            foodName: "Beef pho",
            consumedAt: "2026-12-03T16:54:00",
            comparison: { plannedMealId: 61 },
            eaten: false
        }),
        record(53, {
            mealType: "DINNER",
            food: { id: 1, name: "Beef pho" },
            foodName: "Beef pho",
            consumedAt: "2026-12-03T17:00:00",
            comparison: { plannedMealId: 61 },
            eaten: false
        })
    ];
    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = {
            id: 12,
            name: "Dinner plan",
            meals: [{
                id: 61,
                plannedMealId: 61,
                mealType: "DINNER",
                time: "19:00",
                foods: [{ foodId: 1, name: "Beef pho", calories: 450 }]
            }]
        };
        renderMealRecords();
    `, context);

    const renderedHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);

    assert.doesNotMatch(renderedHtml, /data-action="log-planned"/);
    assert.match(renderedHtml, /data-record-id="52"/);
    assert.match(renderedHtml, /data-record-id="53"/);
    assert.equal((renderedHtml.match(/class="meal-record-card"/g) || []).length, 2);
    assert.equal(
        (renderedHtml.match(/DINNER\s+· PLANNED\s+· 19:00\s+· NOT EATEN/g) || []).length,
        2
    );
});

test("groups an unlinked record under the matching planned food", () => {
    const context = loadHomeScript();
    context.records = [
        record(1),
        record(2, {
            mealType: "SNACK",
            food: { id: 99, name: "Apple" },
            foodName: "Apple"
        }),
        record(3, { consumedAt: "2026-11-28T15:00:00" })
    ];
    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = {
            id: 12,
            name: "Lunch plan",
            meals: [{
                id: 71,
                mealType: "LUNCH",
                foods: [{ foodId: 8, name: "Beef pho" }]
            }]
        };
        renderMealRecords();
    `, context);

    const renderedHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);

    assert.equal((renderedHtml.match(/class="meal-record-group"/g) || []).length, 1);
    assert.equal((renderedHtml.match(/data-action="toggle-record"[^>]*data-record-id="1"/g) || []).length, 1);
    assert.equal((renderedHtml.match(/data-action="toggle-record"[^>]*data-record-id="2"/g) || []).length, 1);
    assert.equal((renderedHtml.match(/data-action="toggle-record"[^>]*data-record-id="3"/g) || []).length, 1);
    assert.match(renderedHtml, /2 logs/);
    assert.match(renderedHtml, /PLANNED · Last logged/);
    assert.match(renderedHtml, /data-action="log-planned"/);
    assert.match(renderedHtml, /data-record-link="home_edit_record\.html\?plannedMealId=71/);
    assert.equal((renderedHtml.match(/class="meal-record-card"/g) || []).length, 4);
});

test("adds another planned food as an unlinked record from its plus action", () => {
    const context = loadHomeScript();
    vm.runInContext(`
        selectedDate = new Date(2026, 10, 28);
        currentMealPlan = {
            meals: [{
                id: 71,
                mealType: "LUNCH",
                foods: [{ foodId: 8, name: "Beef pho", servings: 1.5 }]
            }]
        };
    `, context);

    const plannedCard = vm.runInContext(
        "createPlannedMealCard(currentMealPlan.meals[0])",
        context
    );
    assert.match(plannedCard, /data-action="repeat-planned-meal"/);
    assert.match(plannedCard, /aria-label="Add another Beef pho"/);

    vm.runInContext(
        `openAdditionalPlannedMeal({ dataset: { plannedMealId: "71" } })`,
        context
    );
    const recordUrl = new URL(context.window.location.href, "http://localhost");
    assert.equal(recordUrl.pathname, "/home_record_meal.html");
    assert.equal(recordUrl.searchParams.get("date"), "2026-11-28");
    assert.equal(recordUrl.searchParams.get("mealType"), "LUNCH");
    assert.equal(recordUrl.searchParams.get("foodId"), "8");
    assert.equal(recordUrl.searchParams.get("servings"), "1.5");
    assert.equal(recordUrl.searchParams.get("additional"), "1");
    assert.equal(recordUrl.searchParams.has("plannedMealId"), false);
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

test("refreshes the grouped summary as its logs are checked or unchecked", async () => {
    const context = loadHomeScript();
    const records = [
        record(1),
        record(2, { consumedAt: "2026-11-28T13:00:00" })
    ];
    const groupDetails = {
        open: true,
        closest() {
            return { className: "meal-record-row" };
        }
    };
    const card = {
        closest(selector) {
            if (selector === ".meal-record-card") return this;
            if (selector === "details.meal-record-group") return groupDetails;
            return null;
        }
    };
    const updatedGroupDetails = { open: false };
    const updatedCard = {
        closest(selector) {
            return selector === "details.meal-record-group"
                ? updatedGroupDetails
                : null;
        },
        querySelector() {
            return { focus() {} };
        }
    };
    const homeContent = { scrollTop: 0 };
    const document = context.document;
    document.querySelector = () => homeContent;
    context.window.scrollY = 0;
    context.window.scrollTo = () => {};
    context.requestAnimationFrame = callback => callback();
    context.CSS = { escape: value => value };
    context.renderNutritionSummary = () => {};
    context.records = records;
    vm.runInContext(`
        currentRecords = records;
        selectedDate = new Date(2026, 10, 28);
        currentMealPlan = {
            meals: [{
                id: 71,
                mealType: "LUNCH",
                time: "07:00",
                foods: [{ foodId: 8, name: "Beef pho", calories: 620 }]
            }]
        };
        renderNutritionSummary = () => {};
    `, context);
    context.foodRecordApi = {
        async setEaten(id, eaten) {
            return { eaten, consumedAt: records.find(item => item.id === Number(id)).consumedAt };
        },
        async updateRecord(id, update) {
            return {
                ...records.find(item => item.id === Number(id)),
                ...update,
                eaten: true
            };
        }
    };
    const mealRecordsContainer = vm.runInContext("mealRecordsContainer", context);
    mealRecordsContainer.querySelector = () => updatedCard;

    for (const item of records) {
        await context.toggleRecord({
            dataset: { recordId: String(item.id) },
            closest() { return card; }
        });
    }

    assert.match(mealRecordsContainer.innerHTML, /0 of 2 eaten/);
    assert.doesNotMatch(
        mealRecordsContainer.innerHTML,
        /record-completion-checkbox checked group-completion-indicator/
    );
    assert.match(mealRecordsContainer.innerHTML, /data-action="log-planned"/);
    assert.match(mealRecordsContainer.innerHTML, /LUNCH · PLANNED\s+· 07:00/);
    assert.match(mealRecordsContainer.innerHTML, /12:00\s+· NOT EATEN/);
    assert.equal(updatedGroupDetails.open, true);

    for (const item of records) {
        await context.toggleRecord({
            dataset: { recordId: String(item.id) },
            closest() { return card; }
        });
    }

    assert.match(mealRecordsContainer.innerHTML, /2 of 2 eaten/);
    assert.match(
        mealRecordsContainer.innerHTML,
        /record-completion-checkbox checked group-completion-indicator/
    );
    assert.match(mealRecordsContainer.innerHTML, /data-action="log-planned"/);
    assert.match(mealRecordsContainer.innerHTML, /LUNCH · PLANNED\s+· 07:00/);
    assert.equal(updatedGroupDetails.open, true);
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
    assert.equal(foodUrl.searchParams.get("plannedMealId"), null);
    assert.equal(foodUrl.searchParams.get("servings"), "1");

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
