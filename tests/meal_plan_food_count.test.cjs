const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const script = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "manage_meal_plan_update.js"),
    "utf8"
);

test("plan totals count each planned food, including multiple foods in one slot", () => {
    const document = {
        getElementById() {
            return { addEventListener() {} };
        },
        addEventListener() {}
    };
    const context = {
        document,
        window: { location: { search: "" } },
        URLSearchParams,
        console
    };

    vm.createContext(context);
    vm.runInContext(script, context);

    const totals = JSON.parse(vm.runInContext(`
        currentMealPlan = {
            meals: [
                { foods: [{ calories: 300 }, { calories: 450 }] },
                { foods: [{ calories: 700 }] }
            ]
        };
        JSON.stringify(calculatePlanTotals());
    `, context));

    assert.deepEqual(totals, { totalCalories: 1450, totalMeals: 3 });
});
