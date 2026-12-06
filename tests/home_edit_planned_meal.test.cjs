const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const script = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "home_edit_record.js"),
    "utf8"
);

function createContext() {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) {
                elements.set(id, {
                    addEventListener() {},
                    setAttribute() {},
                    focus() {},
                    classList: {
                        add() {},
                        remove() {},
                        toggle() {}
                    }
                });
            }
            return elements.get(id);
        },
        querySelectorAll() {
            return [];
        },
        addEventListener() {}
    };
    const createCalls = [];
    const context = {
        document,
        window: {
            location: {
                search: "?plannedMealId=501&date=2026-12-03",
                href: ""
            }
        },
        URLSearchParams,
        Date,
        Intl,
        console,
        confirm() {
            return true;
        },
        sessionStorage: {
            setItem() {},
            removeItem() {}
        },
        mealPlanApi: {
            async getActivePlanForDate() {
                return {
                    meals: [{
                        slot: "LUNCH",
                        time: "12:00",
                        foods: [{
                            plannedMealId: 501,
                            foodId: 8,
                            name: "Beef pho",
                            servings: 1.5,
                            calories: 930,
                            protein: 57,
                            carbs: 120,
                            fat: 21
                        }]
                    }]
                };
            }
        },
        mealPlanView: {
            toPlan(plan) {
                return plan;
            }
        },
        foodRecordApi: {
            async getRecords() {
                return [];
            },
            async createRecord(request) {
                createCalls.push(request);
                return { id: 901 };
            },
            async createManualRecord(request) {
                createCalls.push(request);
                return { id: 901 };
            }
        },
        foodApi: {
            async getFood(id) {
                return {
                    id,
                    name: "Beef pho",
                    calories: 620,
                    proteinGrams: 38,
                    carbohydrateGrams: 80,
                    fatGrams: 14
                };
            }
        },
        preferenceWarning: {
            async load() {},
            check() {
                return null;
            },
            render() {}
        }
    };

    vm.createContext(context);
    vm.runInContext(script, context);

    return { context, elements, createCalls };
}

test("opening a planned meal does not create a record before Save", async () => {
    const { context, elements, createCalls } = createContext();

    await vm.runInContext("loadPlannedMeal()", context);

    assert.equal(createCalls.length, 0);
    assert.equal(elements.get("deleteRecordButton").disabled, true);
    assert.equal(elements.get("saveChangesButton").disabled, false);
    assert.equal(elements.get("saveChangesButton").textContent, "Record Meal");

    await vm.runInContext("saveChanges()", context);

    assert.equal(createCalls.length, 1);
    assert.equal(createCalls[0].plannedMealId, 501);
    assert.equal(createCalls[0].eaten, false);
    assert.equal(context.window.location.href, "home_compare_meal.html?recordId=901");
});
