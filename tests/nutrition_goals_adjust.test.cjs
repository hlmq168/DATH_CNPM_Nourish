const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const script = fs.readFileSync(
    path.join(__dirname, "..", "frontend", "js", "nutrition_goals.js"),
    "utf8"
);

test("adjusting saved goals opens editable targets without recalculation", async () => {
    const elements = new Map();
    const backButton = { setAttribute() {} };
    const recommendationCard = {
        querySelector() {
            return { textContent: "" };
        }
    };
    const document = {
        getElementById(id) {
            if (!elements.has(id)) {
                elements.set(id, {
                    addEventListener(type, handler) {
                        this.handlers = this.handlers || {};
                        this.handlers[type] = handler;
                    },
                    textContent: "",
                    disabled: false
                });
            }
            return elements.get(id);
        },
        querySelector(selector) {
            if (selector === ".back-button") return backButton;
            return { textContent: "" };
        },
        addEventListener() {}
    };
    elements.set("recommendationCard", recommendationCard);
    const storage = new Map();
    const sessionStorage = {
        getItem(key) {
            return storage.has(key) ? storage.get(key) : null;
        },
        setItem(key, value) {
            storage.set(key, String(value));
        },
        removeItem(key) {
            storage.delete(key);
        }
    };
    let recommendationCalls = 0;
    const nutritionGoalApi = {
        async getGoal() {
            return {
                dailyCalories: 1900,
                proteinGrams: 110,
                carbohydrateGrams: 210,
                fatGrams: 65
            };
        },
        async recommendGoal() {
            recommendationCalls++;
            throw new Error("Should not recalculate when editing saved goals.");
        }
    };
    const context = {
        document,
        window: {
            location: { href: "" },
            nutritionGoalApi
        },
        nutritionGoalApi,
        sessionStorage,
        console
    };

    vm.createContext(context);
    vm.runInContext(script, context);
    vm.runInContext("initializeNutritionGoalsStage2()", context);
    await new Promise(resolve => setImmediate(resolve));

    const customizeButton = elements.get("customizeGoalsButton");
    await customizeButton.handlers.click();

    assert.equal(context.window.location.href, "nutrition_goals_stage3.html");
    assert.equal(recommendationCalls, 0);
    assert.equal(storage.has("goalAdjustMode"), false);
    assert.equal(
        JSON.parse(storage.get("recommendedNutritionGoals")).dailyCalories,
        1900
    );
});
