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

test("shows every food diary record separately with its timestamp and record action", () => {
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

    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = null;
        renderMealRecords();
    `, context);

    const diaryHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);

    assert.match(diaryHtml, /Food Diary/);
    assert.match(diaryHtml, /8 records/);
    assert.equal((diaryHtml.match(/class="meal-category-divider"/g) || []).length, 1);
    const actionIds = Array.from(
        diaryHtml.matchAll(/data-action="toggle-record"\s+data-record-id="([^"]+)"/g),
        match => match[1]
    );
    assert.deepEqual(actionIds, ["1", "2", "3", "4", "5", "7", "8", "6"]);
    for (const time of ["12:00", "13:00", "14:00", "15:00", "16:00"]) {
        assert.ok(diaryHtml.includes(time));
    }
    assert.doesNotMatch(diaryHtml, /meal-record-group/);
});

test("renders planned meals and every linked record in separate sections", () => {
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

    assert.match(renderedHtml, /Meal Plan[\s\S]*1 planned/);
    assert.match(renderedHtml, /Food Diary[\s\S]*5 records/);
    assert.match(renderedHtml, /LUNCH[\s\S]*Beef pho[\s\S]*Logged ✓/);
    assert.equal(
        (renderedHtml.match(/data-action="toggle-record"/g) || []).length,
        5
    );
    assert.equal((renderedHtml.match(/data-action="toggle-planned-meal"/g) || []).length, 1);
    assert.match(renderedHtml, /data-action="toggle-planned-meal"[\s\S]*?aria-pressed="true"/);
    assert.doesNotMatch(renderedHtml, /planned-meal-record-entries|LOGGED RECORDS/);
});

test("adds a divider between meal types but not between same-type records", () => {
    const context = loadHomeScript();
    context.records = [
        record(1, { mealType: "DINNER", consumedAt: "2026-11-28T19:00:00" }),
        record(2, { mealType: "DINNER", consumedAt: "2026-11-28T20:00:00" }),
        record(3, { mealType: "SNACK", consumedAt: "2026-11-28T21:00:00" })
    ];
    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = null;
        renderMealRecords();
    `, context);

    const diaryHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);

    assert.equal((diaryHtml.match(/class="meal-category-divider"/g) || []).length, 1);
});

test("shows planned beside linked record times but not independent record times", () => {
    const context = loadHomeScript();
    const linkedRecord = record(1, {
        comparison: { plannedMealId: 71 }
    });
    const manualRecord = record(2);
    Object.assign(context, { linkedRecord, manualRecord });

    const linkedCard = vm.runInContext(
        "createCompletedRecordCard(linkedRecord)",
        context
    );
    const manualCard = vm.runInContext(
        "createCompletedRecordCard(manualRecord)",
        context
    );

    assert.match(linkedCard, /LUNCH\s+· PLANNED\s+· \d{2}:\d{2}/);
    assert.doesNotMatch(manualCard, /PLANNED/);
});

test("shows scheduled plan status separately from actual record times", () => {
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

    assert.match(renderedHtml, /DINNER\s+· 19:00/);
    assert.match(renderedHtml, /Pending/);
    assert.match(renderedHtml, /DINNER\s+· PLANNED\s+· 16:54\s+· NOT EATEN/);
    assert.match(renderedHtml, /17:15\s+· NOT EATEN/);
    assert.match(renderedHtml, /Food Diary[\s\S]*2 records/);
    assert.doesNotMatch(renderedHtml, /17:15\s+· PLANNED/);
});

test("does not show an add-another action beside a planned meal", () => {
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
    assert.doesNotMatch(renderedHtml, /data-action="repeat-planned-meal"/);
    assert.doesNotMatch(renderedHtml, /class="repeat-meal-button"/);
});

test("shows an unchecked planned meal as pending and keeps records in the diary", () => {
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

    assert.match(renderedHtml, /data-action="toggle-planned-meal"/);
    assert.match(renderedHtml, /data-action="toggle-planned-meal"[\s\S]*?aria-pressed="false"/);
    assert.match(renderedHtml, /data-record-id="52"/);
    assert.match(renderedHtml, /data-record-id="53"/);
    assert.equal((renderedHtml.match(/class="meal-record-card"/g) || []).length, 2);
    assert.match(renderedHtml, /Meal Plan[\s\S]*1 planned/);
    assert.match(renderedHtml, /DINNER\s+· 19:00/);
    assert.match(renderedHtml, /Pending/);
    assert.match(renderedHtml, /Food Diary[\s\S]*2 records/);
    assert.match(renderedHtml, /DINNER\s+· PLANNED\s+· 16:54\s+· NOT EATEN/);
    assert.match(renderedHtml, /DINNER\s+· PLANNED\s+· 17:00\s+· NOT EATEN/);
});

test("keeps a matching independent record in the diary without logging the plan", () => {
    const context = loadHomeScript();
    context.records = [
        record(1, { eaten: false }),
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

    assert.match(renderedHtml, /Meal Plan[\s\S]*1 planned/);
    assert.match(renderedHtml, /Food Diary[\s\S]*3 records/);
    assert.equal((renderedHtml.match(/data-action="toggle-record"[^>]*data-record-id="1"/g) || []).length, 1);
    assert.equal((renderedHtml.match(/data-action="toggle-record"[^>]*data-record-id="2"/g) || []).length, 1);
    assert.equal((renderedHtml.match(/data-action="toggle-record"[^>]*data-record-id="3"/g) || []).length, 1);
    assert.match(renderedHtml, /data-action="toggle-planned-meal"/);
    assert.match(renderedHtml, /data-action="toggle-planned-meal"[\s\S]*?aria-pressed="false"/);
    assert.doesNotMatch(renderedHtml, /data-record-link="home_edit_record\.html\?plannedMealId=71/);
    const recordStart = renderedHtml.indexOf('data-record-id="1"');
    const recordCardHtml = renderedHtml.slice(
        recordStart,
        renderedHtml.indexOf("</article>", recordStart)
    );
    assert.match(recordCardHtml, /NOT EATEN/);
    assert.doesNotMatch(recordCardHtml, /PLANNED|Pending/);
});

test("planned checkbox creates and removes only its own record", async () => {
    const context = loadHomeScript();
    const manualRecord = record(9, {
        comparison: null,
        consumedAt: "2026-12-04T12:15:00"
    });
    const apiRecords = [manualRecord];
    const createdRequests = [];
    const deletedRecordIds = [];
    context.apiRecords = apiRecords;
    context.foodRecordApi = {
        async getRecords() {
            return apiRecords;
        },
        async createRecord(request) {
            createdRequests.push(request);
            apiRecords.push(record(10, {
                comparison: { plannedMealId: 71 },
                consumedAt: request.consumedAt,
                eaten: true
            }));
        },
        async createManualRecord() {
            throw new Error("This plan uses a catalog food.");
        },
        async deleteRecord(id) {
            deletedRecordIds.push(id);
            const index = apiRecords.findIndex(item => item.id === id);
            apiRecords.splice(index, 1);
        }
    };
    context.renderNutritionSummary = () => {};
    vm.runInContext(`
        selectedDate = new Date();
        currentMealPlan = {
            meals: [{
                id: 71,
                mealType: "LUNCH",
                time: "07:00",
                foods: [{
                    foodId: 8,
                    name: "Beef pho",
                    servings: 1,
                    calories: 620,
                    protein: 38,
                    carbs: 80,
                    fat: 14
                }]
            }]
        };
        currentRecords = apiRecords;
    `, context);

    await context.togglePlannedMeal({
        dataset: { plannedMealId: "71" },
        disabled: false
    });

    assert.equal(createdRequests.length, 1);
    assert.equal(createdRequests[0].plannedMealId, 71);
    assert.equal(createdRequests[0].eaten, true);
    assert.deepEqual(apiRecords.map(item => item.id), [9, 10]);
    let renderedHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);
    assert.match(renderedHtml, /data-action="toggle-planned-meal"[\s\S]*?aria-pressed="true"/);
    assert.match(renderedHtml, /data-record-id="9"/);
    assert.match(renderedHtml, /data-record-id="10"/);

    await context.togglePlannedMeal({
        dataset: { plannedMealId: "71" },
        disabled: false
    });

    assert.deepEqual(deletedRecordIds, [10]);
    assert.deepEqual(apiRecords.map(item => item.id), [9]);
    renderedHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);
    assert.match(renderedHtml, /LUNCH\s+· 07:00/);
    assert.match(renderedHtml, /Pending/);
    assert.match(renderedHtml, /data-action="toggle-planned-meal"[\s\S]*?aria-pressed="false"/);
    assert.match(renderedHtml, /data-record-id="9"/);
    assert.doesNotMatch(renderedHtml, /data-record-id="10"/);
});

test("planned meal cards do not render a plus action", () => {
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
    assert.doesNotMatch(plannedCard, /data-action="repeat-planned-meal"/);
    assert.doesNotMatch(plannedCard, /class="repeat-meal-button"/);
    assert.doesNotMatch(plannedCard, /data-record-link=/);
    assert.doesNotMatch(plannedCard, /role="link"/);
});

test("uneaten duplicate logs remain visible but are excluded from totals", () => {
    const context = loadHomeScript();
    const records = [
        record(1, { eaten: true }),
        record(2, { eaten: true }),
        record(3, { eaten: false })
    ];
    context.records = records;

    context.records = records;
    vm.runInContext(`
        currentRecords = records;
        currentMealPlan = null;
        renderMealRecords();
    `, context);
    const diaryHtml = vm.runInContext("mealRecordsContainer.innerHTML", context);
    const totals = JSON.parse(vm.runInContext(
        "JSON.stringify(calculateDailyNutrition(records))",
        context
    ));

    assert.match(diaryHtml, /3 records/);
    assert.equal((diaryHtml.match(/data-action="toggle-record"/g) || []).length, 3);
    assert.match(diaryHtml, /NOT EATEN/);
    assert.equal(totals.calories, 1240);
});

test("refreshes separate planned meal and record rows as records are checked", async () => {
    const context = loadHomeScript();
    const records = [
        record(1),
        record(2, { consumedAt: "2026-11-28T13:00:00" })
    ];
    const card = {
        closest(selector) {
            if (selector === ".meal-record-card") return this;
            return null;
        }
    };
    const updatedCard = {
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

    assert.equal(
        (mealRecordsContainer.innerHTML.match(/data-action="toggle-record"/g) || []).length,
        2
    );
    assert.doesNotMatch(
        mealRecordsContainer.innerHTML,
        /record-completion-checkbox checked group-completion-indicator/
    );
    assert.match(mealRecordsContainer.innerHTML, /data-action="toggle-planned-meal"/);
    assert.match(mealRecordsContainer.innerHTML, /aria-pressed="false"/);
    assert.match(mealRecordsContainer.innerHTML, /LUNCH\s+· 07:00/);
    assert.match(mealRecordsContainer.innerHTML, /Pending/);
    assert.match(mealRecordsContainer.innerHTML, /13:00\s+· NOT EATEN/);

    for (const item of records) {
        await context.toggleRecord({
            dataset: { recordId: String(item.id) },
            closest() { return card; }
        });
    }

    assert.equal(
        (mealRecordsContainer.innerHTML.match(/data-action="toggle-record"/g) || []).length,
        2
    );
    assert.equal(
        (mealRecordsContainer.innerHTML.match(/data-action="toggle-record"[^>]*aria-pressed="true"/g) || []).length,
        2
    );
    assert.match(mealRecordsContainer.innerHTML, /data-action="toggle-planned-meal"/);
    assert.match(mealRecordsContainer.innerHTML, /LUNCH\s+· 07:00/);
});

test("individual diary record cards do not show repeat actions", () => {
    const context = loadHomeScript();
    const records = [
        record(1),
        record(2, { consumedAt: "2026-11-28T13:00:00" })
    ];
    context.records = records;

    const cards = records.map(record => vm.runInContext(
        `createCompletedRecordCard(records.find(item => item.id === ${record.id}))`,
        context
    ));

    for (const card of cards) {
        assert.doesNotMatch(card, /repeat-meal-button|repeat-record/);
        assert.match(card, /data-action="toggle-record"/);
    }
});
