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
        const parent =
            element.closest(".weight-field, .height-field") ||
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
        const parent =
            element.closest(".weight-field, .height-field") ||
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
        return (
            document.querySelector(`input[name="${name}"]:checked`)?.value ||
            null
        );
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
            } else if (
                mainGoal === "gain" &&
                targetWeight <= currentWeight
            ) {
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

        // Clear data from any previous nutrition-goals flow.
        sessionStorage.removeItem("recommendedNutritionGoals");
        sessionStorage.removeItem("savedNutritionGoals");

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
    initializeNutritionGoalsStage3();
    initializeNutritionGoalsStage4();
});

// ========================================
// Stage 2: Recommended Goals
// ========================================

function initializeNutritionGoalsStage2() {
    const recommendationCard = document.getElementById("recommendationCard");

    // Only execute on Stage 2.
    if (!recommendationCard) return;

    const dailyCaloriesElement = document.getElementById("dailyCaloriesValue");
    const proteinElement = document.getElementById("proteinValue");
    const carbohydratesElement = document.getElementById("carbohydratesValue");
    const fatElement = document.getElementById("fatValue");

    if (
        !dailyCaloriesElement ||
        !proteinElement ||
        !carbohydratesElement ||
        !fatElement
    ) {
        console.error("One or more recommendation value elements are missing.");
        return;
    }

    const savedData = sessionStorage.getItem("nutritionGoalsStage1");

    if (!savedData) {
        console.warn("Stage 1 data not found.");
        window.location.href = "nutrition-goals.html";
        return;
    }

    try {
        console.log(
            "Nutrition Goals - Stage 2:",
            JSON.parse(savedData)
        );
    } catch (error) {
        console.error("Unable to read Stage 1 data:", error);
        return;
    }

    // Read the original recommendations from the page only once.
    // After this, sessionStorage is the source of truth for Stage 2.
    function readRecommendationsFromPage() {
        const goals = {
            dailyCalories: Number(
                dailyCaloriesElement.textContent.replace(/,/g, "").trim()
            ),
            protein: Number(proteinElement.textContent.trim()),
            carbohydrates: Number(carbohydratesElement.textContent.trim()),
            fat: Number(fatElement.textContent.trim())
        };

        if (
            Object.values(goals).some(
                (value) => !Number.isFinite(value) || value <= 0
            )
        ) {
            console.error(
                "The recommended values in the Stage 2 page are invalid.",
                goals
            );
            return null;
        }

        return goals;
    }

    function getOriginalRecommendations() {
        const storedRecommendations = sessionStorage.getItem(
            "recommendedNutritionGoals"
        );

        if (storedRecommendations) {
            try {
                const goals = JSON.parse(storedRecommendations);

                if (
                    goals &&
                    ["dailyCalories", "protein", "carbohydrates", "fat"].every(
                        (key) =>
                            Number.isFinite(Number(goals[key])) &&
                            Number(goals[key]) > 0
                    )
                ) {
                    return {
                        dailyCalories: Number(goals.dailyCalories),
                        protein: Number(goals.protein),
                        carbohydrates: Number(goals.carbohydrates),
                        fat: Number(goals.fat)
                    };
                }
            } catch (error) {
                console.error(
                    "Unable to parse the stored recommended goals:",
                    error
                );
            }
        }

        // First visit to Stage 2: capture the original values from its HTML.
        const originalGoals = readRecommendationsFromPage();

        if (!originalGoals) return null;

        sessionStorage.setItem(
            "recommendedNutritionGoals",
            JSON.stringify(originalGoals)
        );

        return originalGoals;
    }

    function renderOriginalRecommendations() {
        const goals = getOriginalRecommendations();

        if (!goals) return;

        dailyCaloriesElement.textContent =
            goals.dailyCalories.toLocaleString("en-US");
        proteinElement.textContent = goals.protein;
        carbohydratesElement.textContent = goals.carbohydrates;
        fatElement.textContent = goals.fat;
    }

    // Render on initial page load.
    renderOriginalRecommendations();

    // Also restore the original recommendations when returning through
    // browser history / the back-forward cache.
    window.addEventListener("pageshow", renderOriginalRecommendations);

    // Always collect from the immutable recommendation object,
    // never from savedNutritionGoals or the editable Stage 3 fields.
    function collectRecommendedGoals() {
        return getOriginalRecommendations();
    }

    // ------------------------------------
    // Use Recommended Goals
    // ------------------------------------

    const useRecommendedGoalsButton = document.getElementById(
        "useRecommendedGoalsButton"
    );

    if (useRecommendedGoalsButton) {
        useRecommendedGoalsButton.addEventListener("click", () => {
            const recommendedGoals = collectRecommendedGoals();

            if (!recommendedGoals) return;

            // The user's final goals are the recommended values.
            sessionStorage.setItem(
                "savedNutritionGoals",
                JSON.stringify(recommendedGoals)
            );

            console.log("Selected Recommended Goals:", recommendedGoals);

            window.location.href = "nutrition_goals_stage4.html";
        });
    }

    // ------------------------------------
    // Customize Goals
    // ------------------------------------

    const customizeGoalsButton = document.getElementById(
        "customizeGoalsButton"
    );

    if (customizeGoalsButton) {
        customizeGoalsButton.addEventListener("click", () => {
            const recommendedGoals = collectRecommendedGoals();

            if (!recommendedGoals) return;

            // Ensure the original recommendations remain stored separately.
            // Do not write customized values to this key.
            sessionStorage.setItem(
                "recommendedNutritionGoals",
                JSON.stringify(recommendedGoals)
            );

            console.log(
                "Original recommendations sent to Stage 3:",
                recommendedGoals
            );

            window.location.href = "nutrition_goals_stage3.html";
        });
    }
}

// ========================================
// Stage 3: Customize Goals
// ========================================

function initializeNutritionGoalsStage3() {
    const form = document.getElementById("customizeGoalsForm");
    const saveButton = document.getElementById("saveGoalsButton");

    // Only execute on Stage 3.
    if (!form || !saveButton) return;

    const fields = [
        {
            id: "dailyCaloriesInput",
            errorId: "dailyCaloriesError",
            key: "dailyCalories",
            label: "Daily calories"
        },
        {
            id: "proteinInput",
            errorId: "proteinError",
            key: "protein",
            label: "Protein"
        },
        {
            id: "carbohydratesInput",
            errorId: "carbohydratesError",
            key: "carbohydrates",
            label: "Carbohydrates"
        },
        {
            id: "fatInput",
            errorId: "fatError",
            key: "fat",
            label: "Fat"
        }
    ];

    // Load original recommendations from Stage 2.
    const savedRecommendations = sessionStorage.getItem(
        "recommendedNutritionGoals"
    );

    if (!savedRecommendations) {
        console.warn("Recommended nutrition goals not found.");
        return;
    }

    let recommendations;

    try {
        recommendations = JSON.parse(savedRecommendations);
    } catch (error) {
        console.error("Unable to read recommended goals:", error);
        return;
    }

    // Populate the four input fields.
    fields.forEach((field) => {
        const input = document.getElementById(field.id);

        if (input && recommendations[field.key] !== undefined) {
            input.value = recommendations[field.key];
        }
    });

    console.log("Nutrition Goals - Stage 3:", recommendations);

    // Clear errors when users edit fields.
    fields.forEach((field) => {
        const input = document.getElementById(field.id);

        if (input) {
            input.addEventListener("input", () => {
                clearStage3Error(input, field.errorId);
            });
        }
    });

    // Save customized goals.
    saveButton.addEventListener("click", (event) => {
        event.preventDefault();

        if (!validateStage3Goals(fields)) return;

        const customizedGoals = {
            dailyCalories: Number(
                document.getElementById("dailyCaloriesInput").value
            ),
            protein: Number(
                document.getElementById("proteinInput").value
            ),
            carbohydrates: Number(
                document.getElementById("carbohydratesInput").value
            ),
            fat: Number(
                document.getElementById("fatInput").value
            )
        };

        // Save only the final customized values.
        // Keep recommendedNutritionGoals unchanged.
        sessionStorage.setItem(
            "savedNutritionGoals",
            JSON.stringify(customizedGoals)
        );

        console.log("Customized Nutrition Goals:", customizedGoals);

        window.location.href = "nutrition_goals_stage4.html";
    });
}

// ========================================
// Stage 3: Validation
// ========================================

function validateStage3Goals(fields) {
    let isValid = true;
    let firstInvalidInput = null;

    fields.forEach((field) => {
        const input = document.getElementById(field.id);
        const errorElement = document.getElementById(field.errorId);

        const value = Number(input.value);
        const rawValue = input.value.trim();

        let message = "";

        if (rawValue === "") {
            message = `${field.label} is required.`;
        } else if (!Number.isFinite(value)) {
            message = `Please enter a valid ${field.label.toLowerCase()}.`;
        } else if (
            value < Number(input.min) ||
            value > Number(input.max)
        ) {
            message = `${field.label} must be between ${input.min} and ${input.max}.`;
        } else if (input.validity.stepMismatch) {
            message = `${field.label} must be a whole number.`;
        }

        if (message) {
            input.closest(".customize-field")?.classList.add("has-error");
            input.setAttribute("aria-invalid", "true");

            if (errorElement) {
                errorElement.textContent = message;
                errorElement.classList.add("show");
            }

            isValid = false;

            if (!firstInvalidInput) {
                firstInvalidInput = input;
            }
        } else {
            clearStage3Error(input, field.errorId);
        }
    });

    if (firstInvalidInput) {
        firstInvalidInput.focus();
    }

    return isValid;
}

// ========================================
// Stage 3: Clear Validation Errors
// ========================================

function clearStage3Error(input, errorId) {
    input.closest(".customize-field")?.classList.remove("has-error");
    input.removeAttribute("aria-invalid");

    const errorElement = document.getElementById(errorId);

    if (errorElement) {
        errorElement.textContent = "";
        errorElement.classList.remove("show");
    }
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

    let goals;

    try {
        goals = JSON.parse(savedGoals);
    } catch (error) {
        console.error("Unable to read saved nutrition goals:", error);
        return;
    }

    // Display selected nutrition goals.
    dailyCaloriesElement.textContent =
        Number(goals.dailyCalories).toLocaleString("en-US");

    document.getElementById("proteinValue").textContent = goals.protein;
    document.getElementById("carbohydratesValue").textContent =
        goals.carbohydrates;
    document.getElementById("fatValue").textContent = goals.fat;

    console.log("Nutrition Goals - Stage 4:", goals);
}