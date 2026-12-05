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
                    classList: {
                        values: new Set(id === "customizeGoalsButton" ? ["primary"] : []),
                        add(value) { this.values.add(value); },
                        remove(value) { this.values.delete(value); },
                        contains(value) { return this.values.has(value); }
                    },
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
    assert.equal(elements.get("recalculateGoalsButton").hidden, false);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(elements.get("useRecommendedGoalsButton").hidden, true);
    assert.equal(elements.get("recalculateGoalsButton").hidden, false);
    const customizeButton = elements.get("customizeGoalsButton");
    assert.equal(customizeButton.classList.contains("primary"), true);
    await customizeButton.handlers.click();

    assert.equal(context.window.location.href, "nutrition_goals_stage3.html");
    assert.equal(recommendationCalls, 0);
    assert.equal(storage.has("goalAdjustMode"), false);
    assert.equal(
        JSON.parse(storage.get("recommendedNutritionGoals")).dailyCalories,
        1900
    );
});

test("recalculating a saved goal starts Stage 1 in adjust mode", async () => {
    const elements = new Map();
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
                    classList: {
                        values: new Set(id === "customizeGoalsButton" ? ["primary"] : []),
                        add(value) { this.values.add(value); },
                        remove(value) { this.values.delete(value); },
                        contains(value) { return this.values.has(value); }
                    },
                    disabled: false
                });
            }
            return elements.get(id);
        },
        querySelector() {
            return { textContent: "", setAttribute() {} };
        },
        addEventListener() {}
    };
    elements.set("recommendationCard", recommendationCard);
    const storage = new Map([
        ["nutritionGoalsStage1", JSON.stringify({ mainGoal: "lose" })],
        ["recommendedNutritionGoals", JSON.stringify({ dailyCalories: 1900 })]
    ]);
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
    const nutritionGoalApi = {
        async getGoal() {
            return {
                dailyCalories: 1900,
                proteinGrams: 110,
                carbohydrateGrams: 210,
                fatGrams: 65
            };
        }
    };
    const context = {
        document,
        window: { location: { href: "" }, nutritionGoalApi },
        nutritionGoalApi,
        sessionStorage,
        console
    };

    vm.createContext(context);
    vm.runInContext(script, context);
    vm.runInContext("initializeNutritionGoalsStage2()", context);
    await new Promise(resolve => setImmediate(resolve));

    await elements.get("recalculateGoalsButton").handlers.click();

    assert.equal(context.window.location.href, "nutrition_goals.html");
    assert.equal(storage.get("goalAdjustMode"), "true");
    assert.equal(storage.has("nutritionGoalsStage1"), false);
    assert.equal(storage.has("recommendedNutritionGoals"), false);
});

test("keeps the save action visible for newly calculated recommendations", async () => {
    const elements = new Map();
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
                    classList: {
                        values: new Set(id === "customizeGoalsButton" ? ["primary"] : []),
                        add(value) { this.values.add(value); },
                        remove(value) { this.values.delete(value); },
                        contains(value) { return this.values.has(value); }
                    },
                    hidden: false,
                    disabled: false
                });
            }
            return elements.get(id);
        },
        querySelector() {
            return { textContent: "", setAttribute() {} };
        },
        addEventListener() {}
    };
    elements.set("recommendationCard", recommendationCard);
    const storage = new Map([
        ["calculatedNutritionGoals", JSON.stringify({
            dailyCalories: 1900,
            protein: 110,
            carbohydrates: 210,
            fat: 65
        })]
    ]);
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
    const nutritionGoalApi = {
        async getGoal() {
            throw { status: 404 };
        }
    };
    const context = {
        document,
        window: { location: { href: "" }, nutritionGoalApi },
        nutritionGoalApi,
        sessionStorage,
        console
    };

    vm.createContext(context);
    vm.runInContext(script, context);
    vm.runInContext("initializeNutritionGoalsStage2()", context);
    assert.equal(elements.get("recalculateGoalsButton").hidden, true);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(elements.get("useRecommendedGoalsButton").hidden, false);
    assert.equal(elements.get("useRecommendedGoalsButton").textContent, "Use Recommended Goals");
    assert.equal(elements.get("customizeGoalsButton").textContent, "Customize Recommended Goals");
    assert.equal(elements.get("customizeGoalsButton").classList.contains("primary"), false);
    assert.equal(elements.get("recalculateGoalsButton").hidden, true);
});
