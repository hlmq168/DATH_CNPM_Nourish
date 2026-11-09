
document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements
    const foodSearch = document.getElementById("foodSearch");
    const searchResults = document.getElementById("foodSearchResults");
    const selectedFoodsContainer = document.querySelector(".selected-foods");
    const doneButton = document.querySelector(".done-button");
    const successToast = document.getElementById("successToast");
    const toastMessage = document.getElementById("toastMessage");
    const otherCuisineInput = document.getElementById("otherCuisine");

    // Stop initialization if required elements are missing.
    if (
        !foodSearch ||
        !searchResults ||
        !selectedFoodsContainer ||
        !doneButton ||
        !successToast ||
        !otherCuisineInput
    ) {
        console.error("Dietary Preferences: Required HTML elements not found.");
        return;
    }

    // Temporary local food dataset.
    // Replace this with the food search API later.
    const availableFoods = [
        "Mushrooms",
        "Broccoli",
        "Carrots",
        "Onions",
        "Tomatoes",
        "Spinach",
        "Cucumber",
        "Bell Pepper",
        "Eggplant",
        "Cabbage",
        "Cauliflower",
        "Celery",
        "Seaweed",
        "Garlic"
    ];

    // ========================================
    // Allergy Selection
    // ========================================

    const noneCheckbox = document.querySelector(
        'input[name="allergies"][value="none"]'
    );

    const specificAllergies = document.querySelectorAll(
        'input[name="allergies"]:not([value="none"])'
    );

    function updateAllergySelection(changedCheckbox) {
        if (!noneCheckbox) return;

        if (changedCheckbox.value === "none") {
            if (noneCheckbox.checked) {
                specificAllergies.forEach((checkbox) => {
                    checkbox.checked = false;
                });
            } else {
                // Prevent an empty allergy selection.
                const hasSpecificAllergy = Array.from(
                    specificAllergies
                ).some((checkbox) => checkbox.checked);

                if (!hasSpecificAllergy) {
                    noneCheckbox.checked = true;
                }
            }

            return;
        }

        const hasSpecificAllergy = Array.from(
            specificAllergies
        ).some((checkbox) => checkbox.checked);

        noneCheckbox.checked = !hasSpecificAllergy;
    }

    document.querySelectorAll('input[name="allergies"]').forEach(
        (checkbox) => {
            checkbox.addEventListener("change", () => {
                updateAllergySelection(checkbox);
            });
        }
    );

    // ========================================
    // Selected Foods
    // ========================================

    function getSelectedFoods() {
        return Array.from(
            selectedFoodsContainer.querySelectorAll(".preference-chip")
        ).map((chip) => chip.dataset.food);
    }

    function addFood(foodName) {
        const normalizedName = foodName.trim();

        if (!normalizedName) return;

        const alreadySelected = getSelectedFoods().some(
            (food) => food.toLowerCase() === normalizedName.toLowerCase()
        );

        if (alreadySelected) return;

        const chip = document.createElement("span");
        chip.className = "preference-chip";
        chip.dataset.food = normalizedName;

        const foodLabel = document.createElement("span");
        foodLabel.textContent = normalizedName;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.setAttribute(
            "aria-label",
            `Remove ${normalizedName}`
        );

        removeButton.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg"
                width="14" height="14" viewBox="0 0 24 24"
                fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round">
                <path d="m18 6-12 12M6 6l12 12"/>
            </svg>
        `;

        chip.appendChild(foodLabel);
        chip.appendChild(removeButton);

        selectedFoodsContainer.appendChild(chip);
    }

    // One listener handles removing both initial and dynamic chips.
    selectedFoodsContainer.addEventListener("click", (event) => {
        const removeButton = event.target.closest(
            ".preference-chip button"
        );

        if (!removeButton) return;

        removeButton.closest(".preference-chip").remove();

        // Refresh results if the user is still searching.
        if (foodSearch.value.trim()) {
            renderSearchResults(foodSearch.value);
        }
    });

    // ========================================
    // Food Search
    // ========================================

        async function renderSearchResults(query) {
            searchResults.innerHTML = "";

            const normalizedQuery = query.trim().toLowerCase();

            if (!normalizedQuery) {
                searchResults.classList.remove("show");
                return;
            }

            const selectedFoods = getSelectedFoods();
            let foodPool = [...availableFoods];

                if (window.foodApi) {
                    try {
                        const apiRes = await foodApi.searchFoods(normalizedQuery, 0, 15);
                        if (apiRes && apiRes.items) {
                            const apiNames = apiRes.items.map(f => f.name || f.foodName);
                            foodPool = Array.from(new Set([...apiNames, ...foodPool]));
                        }
                    } catch (err) {
                        // fall back to availableFoods
                    }
                }

                const matchedFoods = foodPool.filter((food) => {
                    const matchesQuery = food.toLowerCase().includes(
                        normalizedQuery
                    );

                    const alreadySelected = selectedFoods.some(
                        (selectedFood) =>
                            selectedFood.toLowerCase() === food.toLowerCase()
                    );

                    return matchesQuery && !alreadySelected;
                });

                if (matchedFoods.length === 0) {
                    const emptyMessage = document.createElement("div");
                    emptyMessage.className = "no-search-results";
                    emptyMessage.textContent = "No matching foods found.";

                    searchResults.appendChild(emptyMessage);
                    searchResults.classList.add("show");
                    return;
                }

                matchedFoods.forEach((food) => {
                    const resultButton = document.createElement("button");

                    resultButton.type = "button";
                    resultButton.className = "food-search-result";
                    resultButton.textContent = food;

                    resultButton.addEventListener("click", () => {
                        addFood(food);

                        foodSearch.value = "";
                        searchResults.innerHTML = "";
                        searchResults.classList.remove("show");
                    });

                    searchResults.appendChild(resultButton);
                });

                searchResults.classList.add("show");
            }

    foodSearch.addEventListener("input", () => {
                renderSearchResults(foodSearch.value);
            });

            // Close suggestions when clicking outside the search area.
            document.addEventListener("click", (event) => {
                const clickedInsideSearch =
                    foodSearch.contains(event.target) ||
                    searchResults.contains(event.target);

                if (!clickedInsideSearch) {
                    searchResults.classList.remove("show");
                }
            });

            // ========================================
            // Collect Preferences
            // ========================================

            function collectPreferences() {
                const selectedDiet = document.querySelector(
                    'input[name="dietType"]:checked'
                );

                const selectedAllergies = Array.from(
                    document.querySelectorAll(
                        'input[name="allergies"]:checked'
                    )
                ).map((checkbox) => checkbox.value);

                const preferredCuisines = Array.from(
                    document.querySelectorAll(
                        'input[name="cuisines"]:checked'
                    )
                ).map((checkbox) => checkbox.value);

                return {
                    dietType: selectedDiet ? selectedDiet.value : null,
                    allergies: selectedAllergies,
                    dislikedFoods: getSelectedFoods(),
                    preferredCuisines: preferredCuisines,
                    otherCuisine: otherCuisineInput.value.trim()
                };
            }

            // ========================================
            // Notification
            // ========================================

            let toastTimeout;

            function showToast(message) {
                toastMessage.textContent = message;

                successToast.classList.add("show");

                clearTimeout(toastTimeout);

                toastTimeout = setTimeout(() => {
                    successToast.classList.remove("show");
                }, 3000);
            }

            // ========================================
            // Done Button
            // ========================================

            doneButton.addEventListener("click", () => {
                const dietaryPreferences = collectPreferences();

                console.log("Dietary preferences:", dietaryPreferences);

                showToast("Preferences collected. Saving is not connected yet.");

                // TODO: Send dietaryPreferences to the backend API.
            });

        });
