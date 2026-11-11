// ==========================================
// UC-04 - MANAGE DIETARY PREFERENCES
// Allergies, disliked foods and preferred foods are lists of foods from the
// food database (GET/PATCH /api/users/me/dietary-preferences).
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    const sections = document.querySelectorAll(".food-pref-section");
    const doneButton = document.querySelector(".done-button");
    const successToast = document.getElementById("successToast");
    const toastMessage = document.getElementById("toastMessage");
    const statusElement = document.getElementById("preferenceStatus");

    if (!sections.length || !doneButton) {
        console.error("Dietary Preferences: Required HTML elements not found.");
        return;
    }

    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    // Selected foods per section: { allergy: Map<id, name>, disliked: ..., preferred: ... }
    const selected = {
        allergy: new Map(),
        disliked: new Map(),
        preferred: new Map()
    };

    const LABELS = {
        allergy: "an allergy",
        disliked: "a disliked food",
        preferred: "a preferred food"
    };

    // ========================================
    // Helpers
    // ========================================

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function setStatus(message, isError = false) {
        if (!statusElement) return;
        statusElement.textContent = message;
        statusElement.hidden = !message;
        statusElement.classList.toggle("error", isError);
    }

    let toastTimeout;
    function showToast(message) {
        if (!successToast || !toastMessage) return;
        toastMessage.textContent = message;
        successToast.classList.add("show");
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            successToast.classList.remove("show");
        }, 3000);
    }

    /** The section a food already belongs to, if any. */
    function findOwner(foodId) {
        return Object.keys(selected).find(key => selected[key].has(String(foodId)));
    }

    // ========================================
    // Render chips
    // ========================================

    function renderChips(section) {
        const key = section.dataset.preference;
        const container = section.querySelector(".selected-foods");
        const foods = Array.from(selected[key].entries());

        if (foods.length === 0) {
            container.innerHTML = `<span class="empty-preference">None selected.</span>`;
            return;
        }

        container.innerHTML = foods
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([id, name]) => `
                <span class="preference-chip" data-food-id="${escapeHTML(id)}">
                    ${escapeHTML(name)}
                    <button type="button" aria-label="Remove ${escapeHTML(name)}">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                            <path d="m18 6-12 12M6 6l12 12" />
                        </svg>
                    </button>
                </span>
            `)
            .join("");
    }

    function renderAll() {
        sections.forEach(renderChips);
    }

    // ========================================
    // Food search per section
    // ========================================

    function setupSection(section) {
        const key = section.dataset.preference;
        const input = section.querySelector(".preference-search");
        const results = section.querySelector(".food-search-results");
        const chips = section.querySelector(".selected-foods");
        let searchTimer = null;
        let requestCounter = 0;

        function hideResults() {
            results.classList.remove("show");
            results.innerHTML = "";
        }

        async function search(query) {
            const requestId = ++requestCounter;
            try {
                const response = await foodApi.searchFoods(query, 0, 15);
                if (requestId !== requestCounter) return;

                const foods = (response?.items || []).filter(food => !selected[key].has(String(food.id)));
                if (foods.length === 0) {
                    results.innerHTML = `<div class="no-search-results">No matching foods found.</div>`;
                } else {
                    results.innerHTML = foods.map(food => `
                        <button type="button" class="food-search-result"
                                data-food-id="${escapeHTML(food.id)}"
                                data-food-name="${escapeHTML(food.name)}">
                            ${escapeHTML(food.name)}
                        </button>
                    `).join("");
                }
                results.classList.add("show");
            } catch (error) {
                if (requestId !== requestCounter) return;
                results.innerHTML = `<div class="no-search-results">${escapeHTML(error.message || "Search failed.")}</div>`;
                results.classList.add("show");
            }
        }

        input.addEventListener("input", () => {
            clearTimeout(searchTimer);
            const query = input.value.trim();
            if (!query) {
                requestCounter++;
                hideResults();
                return;
            }
            searchTimer = setTimeout(() => search(query), 250);
        });

        results.addEventListener("click", event => {
            const button = event.target.closest("[data-food-id]");
            if (!button) return;

            const foodId = button.dataset.foodId;
            const owner = findOwner(foodId);
            if (owner && owner !== key) {
                // A food can have only one preference type: move it here.
                selected[owner].delete(String(foodId));
                showToast(`${button.dataset.foodName} moved to ${LABELS[key]}.`);
            }
            selected[key].set(String(foodId), button.dataset.foodName);
            input.value = "";
            hideResults();
            renderAll();
        });

        chips.addEventListener("click", event => {
            const removeButton = event.target.closest(".preference-chip button");
            if (!removeButton) return;
            const chip = removeButton.closest(".preference-chip");
            selected[key].delete(chip.dataset.foodId);
            renderChips(section);
        });

        document.addEventListener("click", event => {
            if (!section.contains(event.target)) {
                results.classList.remove("show");
            }
        });
    }

    // ========================================
    // Load / save
    // ========================================

    function fillFromResponse(response) {
        selected.allergy = new Map((response?.allergies || []).map(f => [String(f.id), f.name]));
        selected.disliked = new Map((response?.dislikedFoods || []).map(f => [String(f.id), f.name]));
        selected.preferred = new Map((response?.preferredFoods || []).map(f => [String(f.id), f.name]));
        renderAll();
    }

    async function loadPreferences() {
        setStatus("Loading your preferences...");
        try {
            fillFromResponse(await preferenceApi.getPreferences());
            setStatus("");
            doneButton.disabled = false;
        } catch (error) {
            console.error("Failed to load dietary preferences:", error);
            setStatus(error.message || "Unable to load your preferences.", true);
        }
    }

    doneButton.addEventListener("click", async () => {
        const originalText = doneButton.textContent;
        doneButton.disabled = true;
        doneButton.textContent = "Saving...";
        try {
            const saved = await preferenceApi.updatePreferences({
                allergyFoodIds: Array.from(selected.allergy.keys()).map(Number),
                dislikedFoodIds: Array.from(selected.disliked.keys()).map(Number),
                preferredFoodIds: Array.from(selected.preferred.keys()).map(Number)
            });
            fillFromResponse(saved);
            setStatus("");
            showToast("Preferences saved.");
        } catch (error) {
            console.error("Failed to save dietary preferences:", error);
            setStatus(mealPlanView.errorMessage(error, "Unable to save your preferences."), true);
        } finally {
            doneButton.disabled = false;
            doneButton.textContent = originalText;
        }
    });

    sections.forEach(setupSection);
    renderAll();
    loadPreferences();
});
