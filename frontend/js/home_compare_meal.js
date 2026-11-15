// ==========================================
// ELEMENTS
// ==========================================

const backButton =
    document.getElementById("backButton");

const doneButton =
    document.getElementById("doneButton");

const editRecordButton =
    document.getElementById("editRecordButton");

const recordSubtitle =
    document.getElementById("recordSubtitle");

const beforeFoodName =
    document.getElementById("beforeFoodName");

const afterFoodName =
    document.getElementById("afterFoodName");

const beforeCalories =
    document.getElementById("beforeCalories");

const afterCalories =
    document.getElementById("afterCalories");

const beforeServings =
    document.getElementById("beforeServings");

const afterServings =
    document.getElementById("afterServings");

const comparisonRows =
    document.getElementById("comparisonRows");

const insightTitle =
    document.getElementById("insightTitle");

const insightDescription =
    document.getElementById("insightDescription");

const compareMessage =
    document.getElementById("compareMessage");


// ==========================================
// URL PARAMETERS
// ==========================================

const params =
    new URLSearchParams(window.location.search);

const recordId =
    params.get("recordId");


// ==========================================
// CONSTANTS
// ==========================================

const BEFORE_STORAGE_PREFIX =
    "nourish_record_before_";

const NUTRIENTS = [
    {
        key: "calories",
        label: "Calories",
        unit: "kcal",
        decimals: 0
    },
    {
        key: "proteinGrams",
        label: "Protein",
        unit: "g",
        decimals: 1
    },
    {
        key: "carbohydrateGrams",
        label: "Carbs",
        unit: "g",
        decimals: 1
    },
    {
        key: "fatGrams",
        label: "Fat",
        unit: "g",
        decimals: 1
    }
];


// ==========================================
// HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]
    );
}


function formatNumber(value, decimals = 0) {
    const number = Number(value) || 0;

    return number.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
}


function getFoodName(record) {
    return (
        record.food?.name ||
        record.customFoodName ||
        record.foodName ||
        "Manual food entry"
    );
}


function getNutrition(record) {
    const nutrition = record?.nutrition || {};

    return {
        calories: Number(nutrition.calories) || 0,
        proteinGrams: Number(nutrition.proteinGrams) || 0,
        carbohydrateGrams:
            Number(nutrition.carbohydrateGrams) || 0,
        fatGrams: Number(nutrition.fatGrams) || 0
    };
}


function formatMealType(mealType) {
    if (!mealType) {
        return "Meal";
    }

    return String(mealType)
        .toLowerCase()
        .replace(/\b\w/g, character => character.toUpperCase());
}


function formatRecordDate(consumedAt) {
    if (!consumedAt) {
        return "";
    }

    // LocalDateTime from the backend has no timezone suffix.
    const normalized = String(consumedAt).replace(" ", "T");
    const date = new Date(normalized);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


function formatDifference(value, unit, decimals) {
    const number = Number(value) || 0;

    if (Math.abs(number) < 0.0001) {
        return `0${unit === "kcal" ? "" : ` ${unit}`}`;
    }

    const sign = number > 0 ? "+" : "−";

    return `${sign}${formatNumber(Math.abs(number), decimals)}${unit === "kcal" ? "" : ` ${unit}`}`;
}


// ==========================================
// BEFORE VERSION
// ==========================================

function getBeforeRecord() {
    if (!recordId) {
        return null;
    }

    try {
        const raw = sessionStorage.getItem(
            `${BEFORE_STORAGE_PREFIX}${recordId}`
        );

        return raw ? JSON.parse(raw) : null;

    } catch (error) {
        console.error(
            "Failed to read previous record version:",
            error
        );

        return null;
    }
}


// ==========================================
// RENDER VERSION CARDS
// ==========================================

function renderVersionCards(before, after) {

    const beforeNutrition =
        getNutrition(before);

    const afterNutrition =
        getNutrition(after);

    beforeFoodName.textContent =
        getFoodName(before);

    afterFoodName.textContent =
        getFoodName(after);

    beforeCalories.textContent =
        `${formatNumber(beforeNutrition.calories)} kcal`;

    afterCalories.textContent =
        `${formatNumber(afterNutrition.calories)} kcal`;

    beforeServings.textContent =
        `${formatNumber(before.servings, 2)} serving(s)`;

    afterServings.textContent =
        `${formatNumber(after.servings, 2)} serving(s)`;

    const mealType =
        formatMealType(after.mealType);

    const date =
        formatRecordDate(after.consumedAt);

    recordSubtitle.textContent =
        date ? `${mealType} · ${date}` : mealType;
}


// ==========================================
// RENDER NUTRITION ROWS
// ==========================================

function renderNutritionComparison(before, after) {

    const beforeNutrition =
        getNutrition(before);

    const afterNutrition =
        getNutrition(after);

    comparisonRows.innerHTML =
        NUTRIENTS.map(nutrient => {

            const beforeValue =
                beforeNutrition[nutrient.key];

            const afterValue =
                afterNutrition[nutrient.key];

            const difference =
                afterValue - beforeValue;

            let differenceClass = "unchanged";

            if (difference > 0.0001) {
                differenceClass = "increased";
            } else if (difference < -0.0001) {
                differenceClass = "decreased";
            }

            return `
                <div class="comparison-row">

                    <span class="nutrient-name">
                        ${nutrient.label}
                    </span>

                    <span class="nutrient-value">
                        ${formatNumber(
                            beforeValue,
                            nutrient.decimals
                        )}${nutrient.unit === "kcal" ? "" : ` ${nutrient.unit}`}
                    </span>

                    <span class="nutrient-value">
                        ${formatNumber(
                            afterValue,
                            nutrient.decimals
                        )}${nutrient.unit === "kcal" ? "" : ` ${nutrient.unit}`}
                    </span>

                    <span class="nutrient-difference ${differenceClass}">
                        ${formatDifference(
                            difference,
                            nutrient.unit,
                            nutrient.decimals
                        )}
                    </span>

                </div>
            `;

        }).join("");
}


// ==========================================
// GENERATE INSIGHT
// ==========================================


function renderInsight(before, after) {

    const beforeNutrition = getNutrition(before);
    const afterNutrition = getNutrition(after);

    const nutrients = [
        {
            name: "Calories",
            before: beforeNutrition.calories,
            after: afterNutrition.calories,
            unit: "kcal"
        },
        {
            name: "Protein",
            before: beforeNutrition.proteinGrams,
            after: afterNutrition.proteinGrams,
            unit: "g"
        },
        {
            name: "Carbs",
            before: beforeNutrition.carbohydrateGrams,
            after: afterNutrition.carbohydrateGrams,
            unit: "g"
        },
        {
            name: "Fat",
            before: beforeNutrition.fatGrams,
            after: afterNutrition.fatGrams,
            unit: "g"
        }
    ];

    const changes = nutrients.map(nutrient => {

        const percentage =
            nutrient.before === 0
                ? (nutrient.after === 0 ? 0 : null)
                : ((nutrient.after - nutrient.before) /
                    nutrient.before) * 100;

        return {
            ...nutrient,
            difference: nutrient.after - nutrient.before,
            percentage,
            magnitude: percentage === null
                ? (nutrient.after === 0 ? 0 : 100)
                : Math.abs(percentage)
        };
    });

    // Select the two largest meaningful changes.
    const topChanges = changes
        .filter(item => item.magnitude >= 5)
        .sort((a, b) => b.magnitude - a.magnitude)
        .slice(0, 2);

    insightTitle.textContent = "Nutrition Insight";

    if (topChanges.length === 0) {
        insightDescription.textContent =
            "Your meal's nutritional composition remains largely unchanged. Continue making choices that support your daily nutrition goals.";
        return;
    }

    const changeDescriptions = topChanges.map(item => {

        const direction =
            item.difference > 0 ? "increased" : "decreased";

        return `${item.name.toLowerCase()} ${direction}`;
    });

    let summary;

    if (topChanges.length === 1) {
        summary =
            `The most noticeable change is that ${changeDescriptions[0]}.`;
    } else {
        summary =
            `The most noticeable changes are that ${changeDescriptions[0]} and ${changeDescriptions[1]}.`;
    }

    // Generate a practical suggestion.
    const changed = new Set(
        topChanges.map(item => item.name)
    );

    let suggestion =
        "Consider adjusting your other meals or snacks to maintain a balanced daily nutrition intake.";

    if (changed.has("Protein") &&
        topChanges.find(item => item.name === "Protein").difference < 0) {

        suggestion =
            "Consider adding a protein-rich snack, such as Greek yogurt or eggs, to support your daily protein intake.";

    } else if (
        changed.has("Calories") &&
        topChanges.find(item => item.name === "Calories").difference > 0
    ) {

        suggestion =
            "You could choose a lighter snack later in the day to help balance your overall calorie intake.";

    } else if (
        changed.has("Fat") &&
        topChanges.find(item => item.name === "Fat").difference > 0
    ) {

        suggestion =
            "Consider choosing a snack with less fat to balance your overall daily nutrition.";

    } else if (
        changed.has("Carbs") &&
        topChanges.find(item => item.name === "Carbs").difference > 0
    ) {

        suggestion =
            "Consider pairing your next snack with a protein-rich option to diversify your daily nutrient intake.";
    }

    insightDescription.textContent =
        `${summary} ${suggestion}`;
}



// ==========================================
// PLANNED VS ACTUAL
// ==========================================

// Date of the loaded record, used to return to the right day on Home.
let currentRecordDate = "";

/** The planned meal of a linked record, shaped like a food record. */
function toPlannedRecord(record) {

    const comparison = record.comparison;

    return {
        id: record.id,
        mealType: record.mealType,
        consumedAt: record.consumedAt,
        food: {
            name: comparison.plannedFoodName || "Planned meal"
        },
        servings: Number(comparison.plannedServings) || 1,
        nutrition: {
            calories: comparison.plannedCalories,
            proteinGrams: comparison.plannedProteinGrams,
            carbohydrateGrams: comparison.plannedCarbohydrateGrams,
            fatGrams: comparison.plannedFatGrams
        }
    };
}


function usePlannedLabels() {

    document.title = "Planned vs Actual | Nourish";

    const heading = document.querySelector("h1");

    if (heading) {
        heading.textContent = "Planned vs Actual";
    }

    const labels = document.querySelectorAll(".version-label");

    if (labels[0]) labels[0].textContent = "PLANNED";
    if (labels[1]) labels[1].textContent = "ACTUAL";

    const headers = document.querySelectorAll(".comparison-table-header span");

    if (headers[1]) headers[1].textContent = "Planned";
    if (headers[2]) headers[2].textContent = "Actual";
}


// ==========================================
// LOAD COMPARISON
// ==========================================

async function loadComparison() {

    if (!recordId) {

        compareMessage.textContent =
            "A record ID is required to display this comparison.";

        compareMessage.hidden = false;

        return;
    }

    // Opened from Home (mode=plan) or without a saved edit: compare the
    // record with its planned meal instead of with a previous version.
    const planMode =
        params.get("mode") === "plan";

    const savedBefore =
        planMode ? null : getBeforeRecord();

    try {

        const afterRecord =
            await foodRecordApi.getRecord(recordId);

        currentRecordDate =
            String(afterRecord.consumedAt || "").slice(0, 10);

        let beforeRecord = savedBefore;

        if (!beforeRecord) {

            if (!afterRecord.comparison) {

                compareMessage.textContent = planMode
                    ? "This record is not linked to a planned meal."
                    : "The previous version is unavailable. Please open this screen immediately after saving your changes.";

                compareMessage.hidden = false;

                return;
            }

            beforeRecord =
                toPlannedRecord(afterRecord);

            usePlannedLabels();
        }

        renderVersionCards(
            beforeRecord,
            afterRecord
        );

        renderNutritionComparison(
            beforeRecord,
            afterRecord
        );

        renderInsight(
            beforeRecord,
            afterRecord
        );

    } catch (error) {

        console.error(
            "Failed to load record comparison:",
            error
        );

        compareMessage.textContent =
            error.message ||
            "Unable to load the comparison. Please try again.";

        compareMessage.hidden = false;
    }
}


// ==========================================
// NAVIGATION
// ==========================================

function navigateHome() {

    // Prefer the (possibly edited) date of the record itself.
    const consumedAt =
        currentRecordDate || getBeforeRecord()?.consumedAt;

    let dateParameter = "";

    if (consumedAt) {
        dateParameter =
            `?date=${encodeURIComponent(
                String(consumedAt).slice(0, 10)
            )}`;
    }

    window.location.href =
        `home.html${dateParameter}`;
}


backButton.addEventListener("click", () => {
    // Opened from Home: go back there instead of to the edit screen.
    if (params.get("mode") === "plan") {
        navigateHome();
        return;
    }

    goBackToEdit();
});

function goBackToEdit() {
    window.location.href =
        `home_edit_record.html?recordId=${encodeURIComponent(recordId)}`;
}

doneButton.addEventListener("click", navigateHome);

editRecordButton.addEventListener("click", () => {

    if (!recordId) {
        navigateHome();
        return;
    }

    window.location.href =
        `home_edit_record.html?recordId=${encodeURIComponent(recordId)}`;
});


// ==========================================
// INITIALIZATION
// ==========================================

loadComparison();