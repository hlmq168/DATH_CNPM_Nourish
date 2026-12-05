const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const script = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "home_record_meal.js"),
    "utf8"
);

function createContext(records, search = "") {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) {
                elements.set(id, {
                    handlers: {},
                    addEventListener(type, handler) {
                        this.handlers[type] = handler;
                    },
                    hidden: false,
                    textContent: "",
                    value: ""
                });
            }
            return elements.get(id);
        },
        querySelectorAll() {
            return [];
        },
        querySelector() {
            return null;
        },
        addEventListener() {}
    };
    const context = {
        document,
        window: { location: { search, href: "" } },
        URLSearchParams,
        Date,
        Intl,
        console,
        mealPlanApi: {
            async getActivePlanForDate() {
                return {
                    meals: [{
                        id: 501,
                        slot: "LUNCH",
                        foodId: 8,
                        foodName: "Beef pho",
                        calories: 620,
                        proteinGrams: 38,
                        carbohydrateGrams: 80,
                        fatGrams: 14,
                        servings: 1
                    }]
                };
            }
        },
        foodRecordApi: {
            async getRecords() {
                return records;
            }
        },
        foodApi: {
            async getFood(id) {
                return {
                    id,
                    name: "Beef pho",
                    servingSize: 1,
                    servingUnit: "bowl",
                    calories: 620,
                    proteinGrams: 38,
                    carbohydrateGrams: 80,
                    fatGrams: 14
                };
            }
        }
    };
    context.window.nutritionGoalApi = {};
    vm.createContext(context);
    vm.runInContext(script, context);
    context.showPreferenceWarning = () => {};
    vm.runInContext(`
        selectedMealType = "LUNCH";
        consumedDateInput.value = "2026-12-03";
    `, context);
    return { context, elements };
}

test("using a planned food links the new record to its planned meal", async () => {
    const { context, elements } = createContext([]);

    await vm.runInContext("loadMealPlanForDate()", context);

    assert.equal(elements.get("plannedMealCard").hidden, false);
    assert.equal(elements.get("usePlannedButton").textContent, "Use");

    await elements.get("usePlannedButton").handlers.click();
    vm.runInContext(`
        consumedTimeInput.value = "12:00";
    `, context);

    const request = JSON.parse(vm.runInContext(
        "JSON.stringify(createRecordRequest())",
        context
    ));

    assert.equal(request.foodId, 8);
    assert.equal(request.plannedMealId, 501);
    assert.equal(request.servings, 1);
});

test("does not offer an already-linked unchecked planned meal again", async () => {
    const { context, elements } = createContext([{
        id: 902,
        eaten: false,
        comparison: { plannedMealId: 501 }
    }]);

    await vm.runInContext("loadMealPlanForDate()", context);

    assert.equal(elements.get("plannedMealCard").hidden, true);
});

test("checking the planned meal hides its suggestion", async () => {
    const { context, elements } = createContext([{
        id: 902,
        eaten: true,
        comparison: { plannedMealId: 501 }
    }]);

    await vm.runInContext("loadMealPlanForDate()", context);

    assert.equal(elements.get("plannedMealCard").hidden, true);
});

test("an additional food stays unlinked even when its URL includes a planned meal ID", async () => {
    const { context, elements } = createContext(
        [],
        "?additional=1&foodId=8&plannedMealId=501"
    );

    await vm.runInContext("loadMealPlanForDate()", context);
    await elements.get("usePlannedButton").handlers.click();
    vm.runInContext(`
        selectedFood = { id: 8, name: "Beef pho" };
        selectedPortion = 1;
        consumedTimeInput.value = "12:00";
    `, context);

    const request = JSON.parse(vm.runInContext(
        "JSON.stringify(createRecordRequest())",
        context
    ));

    assert.equal(elements.get("plannedMealCard").hidden, true);
    assert.equal(request.plannedMealId, null);
});
