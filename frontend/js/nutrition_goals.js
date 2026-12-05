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

    // Opened with "Adjust My Goals" for an existing goal.
    const isAdjustMode = sessionStorage.getItem("goalAdjustMode") === "true";

    if (isAdjustMode) {
        const stage1BackButton = document.querySelector(".back-button");
        if (stage1BackButton) {
            stage1BackButton.setAttribute("href", "nutrition_goals_stage2.html");
            stage1BackButton.setAttribute("aria-label", "Back to your current goals");
            stage1BackButton.addEventListener("click", () => {
                sessionStorage.removeItem("goalAdjustMode");
            });
        }

        // Pre-fill the answers given last time in this browser session.
        try {
            const previous = JSON.parse(sessionStorage.getItem("nutritionGoalsStage1") || "null");
            if (previous) {
                const goalInput = document.querySelector(`input[name="mainGoal"][value="${previous.mainGoal}"]`);
                const activityInput = document.querySelector(`input[name="activityLevel"][value="${previous.activityLevel}"]`);
                if (goalInput) goalInput.checked = true;
                if (activityInput) activityInput.checked = true;
                if (previous.targetWeight) targetWeightInput.value = previous.targetWeight;
            }
        } catch (error) {
            // Ignore unreadable data; the user can fill the form again.
        }
    }

    // Check if user already has an active nutrition goal
    if (window.nutritionGoalApi) {
        nutritionGoalApi.getGoal()
            .then((existingGoal) => {
                if (existingGoal) {
                    sessionStorage.setItem("hasExistingGoal", "true");
                    sessionStorage.setItem("existingNutritionGoal", JSON.stringify(existingGoal));
                }
            })
            .catch((err) => {
                if (err && err.status === 404) {
                    sessionStorage.setItem("hasExistingGoal", "false");
                    sessionStorage.removeItem("existingNutritionGoal");
                }
            });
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

    // Pre-fill weight and height from the profile when available.
    if (window.userApi) {
        userApi.getProfile()
            .then((profile) => {
                if (profile.weightKg && !currentWeightInput.value) {
                    currentWeightInput.value = profile.weightKg;
                    handleGoalChange();
                }
                if (profile.heightCm && !heightInput.value) {
                    heightInput.value = profile.heightCm;
                }
            })
            .catch(() => {});
    }

    // Stage 1 values -> body of POST /api/nutrition-goals/recommendations.
    function toRecommendationRequest(data) {
        return {
            mainGoal: String(data.mainGoal || "").toUpperCase(),
            currentWeightKg: data.currentWeight,
            targetWeightKg: data.targetWeight,
            heightCm: data.height,
            activityLevel: String(data.activityLevel || "").toUpperCase().replace(/-/g, "_")
        };
    }

    calculateButton.addEventListener("click", async (event) => {
        event.preventDefault();

        if (!validateForm()) {
            return;
        }

        const nutritionGoalsData = collectFormData();

        // Clear data from any previous nutrition-goals flow.
        sessionStorage.removeItem("recommendedNutritionGoals");
        sessionStorage.removeItem("savedNutritionGoals");
        sessionStorage.removeItem("calculatedNutritionGoals");

        // Store Stage 1 data temporarily for Stage 2.
        sessionStorage.setItem(
            "nutritionGoalsStage1",
            JSON.stringify(nutritionGoalsData)
        );

        const originalText = calculateButton.textContent;
        calculateButton.disabled = true;
        calculateButton.textContent = "Calculating...";

        try {
            // The backend calculates the targets (Mifflin-St Jeor BMR x activity
            // factor, adjusted for the goal) using age and gender from the profile.
            const recommendation = await nutritionGoalApi.recommendGoal(
                toRecommendationRequest(nutritionGoalsData)
            );

            sessionStorage.setItem(
                "calculatedNutritionGoals",
                JSON.stringify({
                    dailyCalories: Number(recommendation.dailyCalories),
                    protein: Number(recommendation.proteinGrams),
                    carbohydrates: Number(recommendation.carbohydrateGrams),
                    fat: Number(recommendation.fatGrams),
                    bmr: Number(recommendation.bmr),
                    tdee: Number(recommendation.tdee)
                })
            );

            // Adjusting an existing goal: go straight to customising the
            // recalculated targets (they are saved with PATCH there).
            if (isAdjustMode) {
                sessionStorage.setItem(
                    "recommendedNutritionGoals",
                    JSON.stringify({
                        dailyCalories: Number(recommendation.dailyCalories),
                        protein: Number(recommendation.proteinGrams),
                        carbohydrates: Number(recommendation.carbohydrateGrams),
                        fat: Number(recommendation.fatGrams)
                    })
                );
                sessionStorage.setItem("goalsFromCalculation", "true");
                window.location.href = "nutrition_goals_stage3.html";
                return;
            }

            window.location.href = "nutrition_goals_stage2.html";

        } catch (err) {
            console.error("Failed to calculate nutrition goals:", err);

            calculateButton.disabled = false;
            calculateButton.textContent = originalText;

            if (err.code === "PROFILE_INCOMPLETE") {
                const goToProfile = confirm(
                    "We need your gender and date of birth to calculate your goals.\n" +
                    "Open Personal Information now?"
                );

                if (goToProfile) {
                    window.location.href = "personal_information.html";
                }
                return;
            }

            const details = Array.isArray(err.details)
                ? err.details.map(detail => detail.message).filter(Boolean)
                : [];

            alert(details.length > 0
                ? details.join("\n")
                : (err.message || "Unable to calculate your nutrition goals."));
        }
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

    const useCurrentGoalsButton = document.getElementById(
        "useRecommendedGoalsButton"
    );
    const customizeGoalsButton = document.getElementById(
        "customizeGoalsButton"
    );
    const recalculateGoalsButton = document.getElementById(
        "recalculateGoalsButton"
    );
    const stageDescription = document.querySelector(".stage-description");
    const recommendationNote = recommendationCard.querySelector(".recommendation-note");
    const continueHelper = document.querySelector(".continue-helper");

    if (
        !dailyCaloriesElement ||
        !proteinElement ||
        !carbohydratesElement ||
        !fatElement
    ) {
        console.error("One or more nutrition goal elements are missing.");
        return;
    }

    if (useCurrentGoalsButton) {
        useCurrentGoalsButton.hidden = true;
    }
    if (recalculateGoalsButton) {
        const calculatedGoals = readCalculatedGoals();
        recalculateGoalsButton.hidden = Boolean(
            calculatedGoals && Number(calculatedGoals.dailyCalories) > 0
        );
    }

    // Read default recommendation values from HTML.
    function readDefaultGoals() {
        return {
            dailyCalories: Number(
                dailyCaloriesElement.textContent.replace(/,/g, "").trim()
            ),
            protein: Number(proteinElement.textContent.trim()),
            carbohydrates: Number(carbohydratesElement.textContent.trim()),
            fat: Number(fatElement.textContent.trim())
        };
    }

    // Convert backend response into the frontend goal structure.
    function mapApiGoal(goal) {
        return {
            dailyCalories: Number(goal.dailyCalories),
            protein: Number(goal.proteinGrams),
            carbohydrates: Number(goal.carbohydrateGrams),
            fat: Number(goal.fatGrams)
        };
    }

    // Store and display the original goals.
    function displayGoals(goals) {
        dailyCaloriesElement.textContent =
            goals.dailyCalories.toLocaleString("en-US");
        proteinElement.textContent = goals.protein;
        carbohydratesElement.textContent = goals.carbohydrates;
        fatElement.textContent = goals.fat;

        sessionStorage.setItem(
            "recommendedNutritionGoals",
            JSON.stringify(goals)
        );
    }

    // Targets calculated by the backend in Stage 1 of this flow, if any.
    function readCalculatedGoals() {
        try {
            const stored = sessionStorage.getItem("calculatedNutritionGoals");
            return stored ? JSON.parse(stored) : null;
        } catch (error) {
            return null;
        }
    }

    // Load the recommendation from Stage 1, or else the existing goal.
    async function loadGoals() {
        const calculated = readCalculatedGoals();

        // Find out whether the user already has a goal (POST vs PATCH).
        try {
            const existing = await nutritionGoalApi.getGoal();
            sessionStorage.setItem("hasExistingGoal", "true");
            sessionStorage.setItem("existingNutritionGoal", JSON.stringify(existing));
        } catch (err) {
            if (err.status === 404) {
                sessionStorage.setItem("hasExistingGoal", "false");
                sessionStorage.removeItem("existingNutritionGoal");
            }
        }

        if (calculated && Number(calculated.dailyCalories) > 0) {
            displayGoals({
                dailyCalories: Number(calculated.dailyCalories),
                protein: Number(calculated.protein),
                carbohydrates: Number(calculated.carbohydrates),
                fat: Number(calculated.fat)
            });
            sessionStorage.setItem("goalsFromCalculation", "true");

            // Label the screen as a recommendation rather than current goals.
            const heading = document.querySelector("h1");
            const cardTitle = recommendationCard.querySelector("h2");
            if (heading) heading.textContent = "Your Recommended Nutrition Goals";
            if (cardTitle) cardTitle.textContent = "Recommended daily goals";
            if (stageDescription) {
                stageDescription.textContent =
                    "Review your calculated targets, customize them, or recalculate with different information.";
            }
            if (recommendationNote) {
                recommendationNote.textContent =
                    "These are recommendations, not absolute requirements.";
            }
            if (useCurrentGoalsButton) useCurrentGoalsButton.textContent = "Use Recommended Goals";
            if (useCurrentGoalsButton) useCurrentGoalsButton.hidden = false;
            if (customizeGoalsButton) {
                customizeGoalsButton.textContent = "Customize Recommended Goals";
                customizeGoalsButton.classList.remove("primary");
            }
            if (continueHelper) {
                continueHelper.textContent =
                    "Use or customize these targets. Go back to change your details and recalculate.";
            }
            return;
        }

        sessionStorage.removeItem("goalsFromCalculation");

        try {
            if (!window.nutritionGoalApi) {
                throw new Error("Nutrition Goal API is unavailable.");
            }

            const existingGoal = await nutritionGoalApi.getGoal();

            const goals = mapApiGoal(existingGoal);

            if (
                Object.values(goals).some(
                    value => !Number.isFinite(value) || value <= 0
                )
            ) {
                throw new Error("The existing nutrition goal contains invalid values.");
            }

            // Existing user.
            sessionStorage.setItem("hasExistingGoal", "true");
            sessionStorage.setItem(
                "existingNutritionGoal",
                JSON.stringify(existingGoal)
            );

            displayGoals(goals);
            if (recalculateGoalsButton) {
                recalculateGoalsButton.hidden = false;
            }

            // Viewing the saved goal (opened from Profile): Back returns to Profile.
            const stage2BackButton = document.querySelector(".back-button");
            if (stage2BackButton) {
                stage2BackButton.setAttribute("href", "profile.html");
                stage2BackButton.setAttribute("aria-label", "Back to profile");
            }

            console.log("Loaded existing nutrition goals:", goals);

        } catch (err) {
            if (err.status === 404) {
                // New user: no existing goal.
                sessionStorage.setItem("hasExistingGoal", "false");
                sessionStorage.removeItem("existingNutritionGoal");

                // A new user must calculate the recommendation in Stage 1.
                window.location.href = "nutrition_goals.html";
                return;
            }

            // Other errors should not silently fall back to HTML values.
            console.error("Failed to load nutrition goals:", err);

            if (useCurrentGoalsButton) useCurrentGoalsButton.disabled = true;
            if (customizeGoalsButton) customizeGoalsButton.disabled = true;
            if (recalculateGoalsButton) recalculateGoalsButton.disabled = true;

            alert(err.message || "Unable to load your nutrition goals.");
        }
    }

    // Read the currently displayed original goals.
    function getCurrentGoals() {
        const storedGoals = sessionStorage.getItem(
            "recommendedNutritionGoals"
        );

        return storedGoals ? JSON.parse(storedGoals) : null;
    }

    // ------------------------------------
    // Use Current Goals
    // ------------------------------------

    if (useCurrentGoalsButton) {
        useCurrentGoalsButton.addEventListener("click", async () => {
            const currentGoals = getCurrentGoals();

            if (!currentGoals) return;

            const hasExisting =
                sessionStorage.getItem("hasExistingGoal") === "true";

            const payload = {
                dailyCalories: currentGoals.dailyCalories,
                proteinGrams: currentGoals.protein,
                carbohydrateGrams: currentGoals.carbohydrates,
                fatGrams: currentGoals.fat
            };

            const originalText = useCurrentGoalsButton.textContent;

            useCurrentGoalsButton.disabled = true;
            useCurrentGoalsButton.textContent = "Processing...";

            try {
                const fromCalculation =
                    sessionStorage.getItem("goalsFromCalculation") === "true";

                let saved = null;

                if (!hasExisting) {
                    // New user: create the first nutrition goal.
                    saved = await nutritionGoalApi.createGoal(payload);
                } else if (fromCalculation) {
                    // Existing user accepting a new recommendation: update.
                    saved = await nutritionGoalApi.updateGoal(payload);
                }
                // Existing user keeping the current goal: nothing to save.

                if (saved) {
                    sessionStorage.setItem(
                        "existingNutritionGoal",
                        JSON.stringify(saved)
                    );
                }

                sessionStorage.removeItem("calculatedNutritionGoals");
                sessionStorage.removeItem("goalsFromCalculation");
                sessionStorage.removeItem("goalAdjustMode");

                sessionStorage.setItem("hasExistingGoal", "true");
                sessionStorage.setItem(
                    "savedNutritionGoals",
                    JSON.stringify(currentGoals)
                );

                window.location.href = "nutrition_goals_stage4.html";

            } catch (err) {
                console.error("Failed to save nutrition goals:", err);
                alert(goalErrorMessage(err, "Failed to save nutrition goals."));

                useCurrentGoalsButton.disabled = false;
                useCurrentGoalsButton.textContent = originalText;
            }
        });
    }

    // ------------------------------------
    // Customize Goals
    // ------------------------------------

    if (customizeGoalsButton) {
        customizeGoalsButton.addEventListener("click", () => {
            const currentGoals = getCurrentGoals();

            if (!currentGoals) return;

            sessionStorage.setItem(
                "recommendedNutritionGoals",
                JSON.stringify(currentGoals)
            );

            // Existing goals are already loaded into the editable form.
            // Do not recalculate them unless the user explicitly starts
            // a new recommendation flow.
            sessionStorage.removeItem("goalAdjustMode");
            window.location.href = "nutrition_goals_stage3.html";
        });
    }

    if (recalculateGoalsButton) {
        recalculateGoalsButton.addEventListener("click", () => {
            const hasExistingGoal =
                sessionStorage.getItem("hasExistingGoal") === "true";

            sessionStorage.removeItem("recommendedNutritionGoals");
            sessionStorage.removeItem("calculatedNutritionGoals");
            sessionStorage.removeItem("goalsFromCalculation");
            sessionStorage.removeItem("nutritionGoalsStage1");

            if (hasExistingGoal) {
                sessionStorage.setItem("goalAdjustMode", "true");
            } else {
                sessionStorage.removeItem("goalAdjustMode");
            }

            window.location.href = "nutrition_goals.html";
        });
    }

    // Start loading goals when Stage 2 initializes.
    loadGoals();
}

// ========================================
// Stage 3: Customize Goals
// ========================================

function initializeNutritionGoalsStage3() {
    const form = document.getElementById("customizeGoalsForm");
    const saveButton = document.getElementById("saveGoalsButton");

    // Only execute on Stage 3.
    if (!form || !saveButton) return;

    // When adjusting an existing goal, Back returns to the weight/height screen.
    if (sessionStorage.getItem("goalAdjustMode") === "true") {
        const stage3BackButton = document.querySelector(".back-button");
        if (stage3BackButton) {
            stage3BackButton.setAttribute("href", "nutrition_goals.html");
        }
    }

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
    saveButton.addEventListener("click", async (event) => {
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

        const originalBtnText = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        const payload = {
            dailyCalories: customizedGoals.dailyCalories,
            proteinGrams: customizedGoals.protein,
            carbohydrateGrams: customizedGoals.carbohydrates,
            fatGrams: customizedGoals.fat
        };

        try {
            const hasExisting =
                sessionStorage.getItem("hasExistingGoal") === "true";

            // Compare the customized values with the original values.
            const hasChanges = fields.some((field) => {
                return (
                    Number(customizedGoals[field.key]) !==
                    Number(recommendations[field.key])
                );
            });

            let saved = null;

            // Values recalculated in Stage 1 differ from the saved goal
            // even when they are not edited here, so they must be saved.
            const fromCalculation =
                sessionStorage.getItem("goalsFromCalculation") === "true";

            if (hasExisting) {
                if (hasChanges || fromCalculation) {
                    // Existing user with modified values: PATCH.
                    if (!window.nutritionGoalApi) {
                        throw new Error("Nutrition Goal API is unavailable.");
                    }

                    saved = await nutritionGoalApi.updateGoal(payload);

                    console.log("Nutrition goals updated:", customizedGoals);
                } else {
                    // Existing user without modifications: no API request.
                    console.log("No changes detected. Skipping PATCH request.");
                }
            } else {
                // New user: POST to create the first nutrition goal.
                if (!window.nutritionGoalApi) {
                    throw new Error("Nutrition Goal API is unavailable.");
                }

                try {
                    saved = await nutritionGoalApi.createGoal(payload);
                } catch (createErr) {
                    if (createErr.status === 409) {
                        saved = await nutritionGoalApi.updateGoal(payload);
                    } else {
                        throw createErr;
                    }
                }

                console.log("Nutrition goals created:", customizedGoals);
            }

            sessionStorage.setItem("hasExistingGoal", "true");

            sessionStorage.setItem(
                "savedNutritionGoals",
                JSON.stringify(customizedGoals)
            );

            if (saved) {
                sessionStorage.setItem(
                    "existingNutritionGoal",
                    JSON.stringify(saved)
                );
            }

            sessionStorage.removeItem("calculatedNutritionGoals");
            sessionStorage.removeItem("goalsFromCalculation");
            sessionStorage.removeItem("goalAdjustMode");

            window.location.href = "nutrition_goals_stage4.html";

        } catch (err) {
            console.error("Failed to save goals:", err);
            alert(goalErrorMessage(err, "Failed to save customized goals."));

        } finally {
            saveButton.disabled = false;
            saveButton.textContent = originalBtnText;
        }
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
    const cal = Number(goals.dailyCalories || 0);
    const p = goals.protein ?? goals.proteinGrams ?? 0;
    const c = goals.carbohydrates ?? goals.carbohydrateGrams ?? 0;
    const f = goals.fat ?? goals.fatGrams ?? 0;

    dailyCaloriesElement.textContent = cal.toLocaleString("en-US");
    document.getElementById("proteinValue").textContent = p;
    document.getElementById("carbohydratesValue").textContent = c;
    document.getElementById("fatValue").textContent = f;

    console.log("Nutrition Goals - Stage 4:", goals);
}
// ========================================
// Error message with the backend's details
// (e.g. why the targets are inconsistent).
// ========================================
function goalErrorMessage(err, fallback) {
    const details = Array.isArray(err?.details)
        ? err.details.map(detail => detail.message).filter(Boolean)
        : [];

    if (details.length > 0) {
        return details.join("\n");
    }

    return err?.message || fallback;
}
