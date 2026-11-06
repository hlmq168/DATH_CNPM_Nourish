
document.addEventListener("DOMContentLoaded", () => {
    const calculateButton = document.querySelector(".calculate-goals-button");

    // Only initialize Stage 1 logic on the Stage 1 page.
    if (!calculateButton) return;

    const currentWeightInput = document.getElementById("currentWeight");
    const targetWeightInput = document.getElementById("targetWeight");
    const heightInput = document.getElementById("height");

    const goalOptions = document.querySelector(".goal-options");
    const activityOptions = document.querySelector(".activity-options");

    if (
        !calculateButton ||
        !currentWeightInput ||
        !targetWeightInput ||
        !heightInput ||
        !goalOptions ||
        !activityOptions
    ) {
        console.error("Nutrition Goals form elements could not be found.");
        return;
    }

    // -----------------------------
    // Error handling
    // -----------------------------

    function showError(element, message) {
        const parent = element.closest(".weight-field, .height-field") ||
            element.closest(".preference-section");

        if (!parent) return;

        parent.classList.add("has-error");

        let errorElement = parent.querySelector(".error-message");

        if (!errorElement) {
            errorElement = document.createElement("p");
            errorElement.className = "error-message";
            parent.appendChild(errorElement);
        }

        errorElement.textContent = message;
        errorElement.classList.add("show");
    }

    function clearError(element) {
        const parent = element.closest(".weight-field, .height-field") ||
            element.closest(".preference-section");

        if (!parent) return;

        parent.classList.remove("has-error");

        const errorElement = parent.querySelector(".error-message");

        if (errorElement) {
            errorElement.textContent = "";
            errorElement.classList.remove("show");
        }
    }

    function validateNumber(input, label, min, max) {
        const value = Number(input.value.trim());

        if (input.value.trim() === "") {
            showError(input, `${label} is required.`);
            return null;
        }

        if (!Number.isFinite(value) || value < min || value > max) {
            showError(input, `${label} must be between ${min} and ${max}.`);
            return null;
        }

        clearError(input);
        return value;
    }

    // -----------------------------
    // Validate goal and activity
    // -----------------------------

    function getSelectedValue(name) {
        return document.querySelector(`input[name="${name}"]:checked`)?.value || null;
    }

    function validateRadioGroup(container, name, message) {
        const selectedValue = getSelectedValue(name);

        container.classList.toggle("has-error", !selectedValue);

        let errorElement = container.querySelector(".error-message");

        if (!errorElement) {
            errorElement = document.createElement("p");
            errorElement.className = "error-message";
            container.appendChild(errorElement);
        }

        errorElement.textContent = selectedValue ? "" : message;
        errorElement.classList.toggle("show", !selectedValue);

        return selectedValue;
    }

    // -----------------------------
    // Validate the entire screen
    // -----------------------------

    function validateForm() {
        let isValid = true;

        const mainGoal = validateRadioGroup(
            goalOptions,
            "mainGoal",
            "Please select a nutrition goal."
        );

        const activityLevel = validateRadioGroup(
            activityOptions,
            "activityLevel",
            "Please select your activity level."
        );

        const currentWeight = validateNumber(
            currentWeightInput,
            "Current weight",
            20,
            300
        );

        const targetWeight = validateNumber(
            targetWeightInput,
            "Target weight",
            20,
            300
        );

        const height = validateNumber(
            heightInput,
            "Height",
            50,
            300
        );

        if (
            !mainGoal ||
            !activityLevel ||
            currentWeight === null ||
            targetWeight === null ||
            height === null
        ) {
            isValid = false;
        }

        // Check whether the target weight matches the selected goal.
        if (
            currentWeight !== null &&
            targetWeight !== null &&
            mainGoal
        ) {
            if (mainGoal === "lose" && targetWeight >= currentWeight) {
                showError(
                    targetWeightInput,
                    "Target weight must be lower than current weight."
                );
                isValid = false;
            } else if (mainGoal === "gain" && targetWeight <= currentWeight) {
                showError(
                    targetWeightInput,
                    "Target weight must be higher than current weight."
                );
                isValid = false;
            } else if (
                mainGoal === "maintain" &&
                targetWeight !== currentWeight
            ) {
                showError(
                    targetWeightInput,
                    "Target weight should match your current weight."
                );
                isValid = false;
            }
        }

        return isValid;
    }

    // -----------------------------
    // Collect form data
    // -----------------------------

    function collectFormData() {
        return {
            mainGoal: getSelectedValue("mainGoal"),
            currentWeight: Number(currentWeightInput.value),
            targetWeight: Number(targetWeightInput.value),
            height: Number(heightInput.value),
            activityLevel: getSelectedValue("activityLevel")
        };
    }

    // -----------------------------
    // Toast notification
    // -----------------------------

    function showToast(message) {
        let toast = document.querySelector(".toast-message");

        if (!toast) {
            toast = document.createElement("div");
            toast.className = "toast-message";
            document.body.appendChild(toast);
        }

        toast.textContent = message;
        toast.classList.add("show");

        setTimeout(() => {
            toast.classList.remove("show");
        }, 2500);
    }

    // -----------------------------
    // Handle goal selection
    // -----------------------------

    function handleGoalChange() {
        const selectedGoal = getSelectedValue("mainGoal");

        if (selectedGoal === "maintain") {
            targetWeightInput.value = currentWeightInput.value;
            targetWeightInput.readOnly = true;
            targetWeightInput.classList.add("readonly");
            clearError(targetWeightInput);
        } else {
            targetWeightInput.readOnly = false;
            targetWeightInput.classList.remove("readonly");
        }
    }

    // Update target weight when current weight changes.
    currentWeightInput.addEventListener("input", () => {
        if (getSelectedValue("mainGoal") === "maintain") {
            targetWeightInput.value = currentWeightInput.value;
        }
    });

    // -----------------------------
    // Button event
    // -----------------------------

    calculateButton.addEventListener("click", (event) => {
        event.preventDefault();

        if (!validateForm()) {
            return;
        }

        const nutritionGoalsData = collectFormData();

        // Store Stage 1 data temporarily for Stage 2.
        sessionStorage.setItem(
            "nutritionGoalsStage1",
            JSON.stringify(nutritionGoalsData)
        );

        console.log("Nutrition Goals - Stage 1:", nutritionGoalsData);

        // Notify other scripts that Stage 1 is complete.
        document.dispatchEvent(
            new CustomEvent("nutritionGoalsStage1Complete", {
                detail: nutritionGoalsData
            })
        );
        // Navigate to Stage 2.
        window.location.href = "nutrition_goals_stage2.html";
    });

    // -----------------------------
    // Clear errors when users edit
    // -----------------------------

    [currentWeightInput, targetWeightInput, heightInput].forEach((input) => {
        input.addEventListener("input", () => clearError(input));
    });

    document.querySelectorAll('input[name="mainGoal"]').forEach((input) => {
        input.addEventListener("change", () => {
            validateRadioGroup(
                goalOptions,
                "mainGoal",
                "Please select a nutrition goal."
            );

            clearError(targetWeightInput);
            handleGoalChange();
        });
    });

    document.querySelectorAll('input[name="activityLevel"]').forEach((input) => {
        input.addEventListener("change", () => {
            validateRadioGroup(
                activityOptions,
                "activityLevel",
                "Please select your activity level."
            );
        });
    });
    handleGoalChange();
});

document.addEventListener("DOMContentLoaded", () => {
    initializeNutritionGoalsStage2();
    initializeNutritionGoalsStage4();
});

// ========================================
// Stage 2: Recommended Goals
// ========================================

function initializeNutritionGoalsStage2() {
    const recommendationCard = document.getElementById("recommendationCard");

    // Only execute on Stage 2.
    if (!recommendationCard) return;

    const savedData = sessionStorage.getItem("nutritionGoalsStage1");

    if (!savedData) {
        console.warn("Stage 1 data not found.");
        window.location.href = "nutrition-goals.html";
        return;
    }

    const nutritionGoalsData = JSON.parse(savedData);

    console.log("Nutrition Goals - Stage 2:", nutritionGoalsData);

    // ------------------------------------
    // Use Recommended Goals button
    // ------------------------------------

    const useRecommendedGoalsButton = document.getElementById(
        "useRecommendedGoalsButton"
    );

    if (!useRecommendedGoalsButton) {
        console.error("Use Recommended Goals button not found.");
        return;
    }

    useRecommendedGoalsButton.addEventListener("click", () => {
        const dailyCalories = document.getElementById("dailyCaloriesValue");
        const protein = document.getElementById("proteinValue");
        const carbohydrates = document.getElementById("carbohydratesValue");
        const fat = document.getElementById("fatValue");

        if (!dailyCalories || !protein || !carbohydrates || !fat) {
            console.error("Recommendation values could not be found.");
            return;
        }

        // Collect recommended nutrition values.
        const recommendedGoals = {
            dailyCalories: dailyCalories.textContent.trim(),
            protein: protein.textContent.trim(),
            carbohydrates: carbohydrates.textContent.trim(),
            fat: fat.textContent.trim()
        };

        // Store selected goals temporarily.
        sessionStorage.setItem(
            "savedNutritionGoals",
            JSON.stringify(recommendedGoals)
        );

        console.log("Selected Recommended Goals:", recommendedGoals);

        // Navigate to Stage 4.
        window.location.href = "nutrition_goals_stage4.html";
    });
}

// ========================================
// Stage 4: Confirmation
// ========================================

function initializeNutritionGoalsStage4() {
    const dailyCaloriesElement = document.getElementById("dailyCaloriesValue");

    // Only execute on Stage 4.
    if (!dailyCaloriesElement) return;

    const savedGoals = sessionStorage.getItem("savedNutritionGoals");

    if (!savedGoals) {
        console.warn("No saved nutrition goals found.");
        return;
    }

    const goals = JSON.parse(savedGoals);

    // Display selected nutrition goals.
    dailyCaloriesElement.textContent = goals.dailyCalories;

    document.getElementById("proteinValue").textContent = goals.protein;
    document.getElementById("carbohydratesValue").textContent = goals.carbohydrates;
    document.getElementById("fatValue").textContent = goals.fat;

    console.log("Nutrition Goals - Stage 4:", goals);
}
