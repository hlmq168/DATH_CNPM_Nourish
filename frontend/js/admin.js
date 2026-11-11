// ==========================================
// ADMIN DASHBOARD
// UC-10 Manage User Accounts  (pages/admin/users.html)
// UC-11 Manage Food Data      (pages/admin/foods.html)
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.adminPage;

    const user = sessionService.getUser();

    if (!sessionService.isAuthenticated() || user?.role !== "ADMIN") {
        window.location.href = "../user/auth/login.html";
        return;
    }

    document.getElementById("logoutButton").addEventListener("click", () => {
        authApi.logout();
        window.location.href = "../user/auth/login.html";
    });

    if (page === "users") {
        initUsersPage();
    } else if (page === "foods") {
        initFoodsPage();
    }
});


// ==========================================
// SHARED HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatNumber(value) {
    if (value === null || value === undefined || value === "") return "-";
    return Number(value).toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function capitalize(value) {
    const text = String(value || "").toLowerCase();
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "-";
}

function showMessage(element, message, success = false) {
    element.textContent = message;
    element.classList.toggle("success", success);
    element.hidden = !message;
}

function errorText(error, fallback) {
    const details = Array.isArray(error?.details) ? error.details : [];
    const messages = details.map(detail => detail.message).filter(Boolean);
    return messages.length > 0 ? messages.join(" ") : (error?.message || fallback);
}

function debounce(fn, delay) {
    let timer = null;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function statusBadge(active) {
    return `<span class="status-badge ${active ? "" : "inactive"}">${active ? "Active" : "Inactive"}</span>`;
}


// ==========================================
// USERS (UC-10)
// ==========================================

function initUsersPage() {
    const listView = document.getElementById("listView");
    const detailView = document.getElementById("detailView");
    const searchInput = document.getElementById("searchInput");
    const tableBody = document.getElementById("tableBody");
    const listMessage = document.getElementById("listMessage");
    const detailMessage = document.getElementById("detailMessage");
    const toggleStatusButton = document.getElementById("toggleStatusButton");

    const currentAdminId = sessionService.getUser()?.id;

    let currentUser = null;

    async function loadUsers() {
        showMessage(listMessage, "");
        tableBody.innerHTML = `<tr class="empty-row"><td colspan="6">Loading users...</td></tr>`;

        try {
            const page = await adminApi.getUsers(searchInput.value.trim());
            const users = page.items || [];

            if (users.length === 0) {
                tableBody.innerHTML = `<tr class="empty-row"><td colspan="6">No users found.</td></tr>`;
                return;
            }

            tableBody.innerHTML = users.map(u => `
                <tr>
                    <td>${escapeHTML(u.id)}</td>
                    <td>${escapeHTML(u.name)}</td>
                    <td>${escapeHTML(u.email)}</td>
                    <td>${u.role === "ADMIN" ? `<span class="status-badge admin">Admin</span>` : "User"}</td>
                    <td>${statusBadge(u.status === "ACTIVE")}</td>
                    <td><button type="button" class="details-link" data-user-id="${escapeHTML(u.id)}">Details</button></td>
                </tr>
            `).join("");
        } catch (error) {
            tableBody.innerHTML = "";
            showMessage(listMessage, errorText(error, "Unable to load users."));
        }
    }

    function renderDetail(u) {
        currentUser = u;

        const active = u.status === "ACTIVE";

        document.getElementById("detailName").textContent = u.name;

        const badge = document.getElementById("detailStatus");
        badge.textContent = active ? "Active" : "Inactive";
        badge.classList.toggle("inactive", !active);

        document.getElementById("detailUserName").textContent = u.name || "-";
        document.getElementById("detailAge").textContent = u.age ?? "-";
        document.getElementById("detailEmail").textContent = u.email;
        document.getElementById("detailGender").textContent = capitalize(u.gender);
        document.getElementById("detailRole").textContent = u.role === "ADMIN" ? "Administrator" : "User";
        document.getElementById("detailBody").textContent =
            u.heightCm || u.weightKg
                ? `${formatNumber(u.heightCm)} cm / ${formatNumber(u.weightKg)} kg`
                : "-";

        const isSelf = String(u.id) === String(currentAdminId);

        toggleStatusButton.textContent = active ? "Deactivate Account" : "Reactivate Account";
        toggleStatusButton.classList.toggle("danger", active);
        toggleStatusButton.classList.toggle("primary", !active);
        toggleStatusButton.disabled = isSelf;
        toggleStatusButton.title = isSelf ? "You cannot change the status of your own account." : "";
    }

    async function openDetail(userId) {
        showMessage(detailMessage, "");
        listView.hidden = true;
        detailView.hidden = false;

        try {
            renderDetail(await adminApi.getUser(userId));
        } catch (error) {
            showMessage(detailMessage, errorText(error, "Unable to load this user."));
        }
    }

    function closeDetail() {
        detailView.hidden = true;
        listView.hidden = false;
        loadUsers();
    }

    toggleStatusButton.addEventListener("click", async () => {
        if (!currentUser) return;

        const activate = currentUser.status !== "ACTIVE";
        const question = activate
            ? `Reactivate ${currentUser.name}'s account?`
            : `Deactivate ${currentUser.name}'s account? The user will no longer be able to log in.`;

        if (!confirm(question)) return;

        toggleStatusButton.disabled = true;

        try {
            const updated = await adminApi.updateUserStatus(currentUser.id, activate ? "ACTIVE" : "INACTIVE");
            renderDetail(updated);
            showMessage(detailMessage, activate ? "Account reactivated." : "Account deactivated.", true);
        } catch (error) {
            toggleStatusButton.disabled = false;
            showMessage(detailMessage, errorText(error, "Unable to update this account."));
        }
    });

    tableBody.addEventListener("click", event => {
        const button = event.target.closest("[data-user-id]");
        if (button) openDetail(button.dataset.userId);
    });

    document.getElementById("backButton").addEventListener("click", closeDetail);
    searchInput.addEventListener("input", debounce(loadUsers, 300));

    loadUsers();
}


// ==========================================
// FOODS (UC-11)
// ==========================================

function initFoodsPage() {
    const listView = document.getElementById("listView");
    const detailView = document.getElementById("detailView");
    const searchInput = document.getElementById("searchInput");
    const tableBody = document.getElementById("tableBody");
    const listMessage = document.getElementById("listMessage");
    const detailMessage = document.getElementById("detailMessage");
    const form = document.getElementById("foodForm");
    const saveButton = document.getElementById("saveButton");
    const deleteButton = document.getElementById("deleteButton");
    const restoreButton = document.getElementById("restoreButton");
    const detailName = document.getElementById("detailName");
    const detailStatus = document.getElementById("detailStatus");

    const inputs = {
        name: document.getElementById("foodName"),
        servingSize: document.getElementById("servingSize"),
        servingUnit: document.getElementById("servingUnit"),
        calories: document.getElementById("calories"),
        proteinGrams: document.getElementById("proteinGrams"),
        carbohydrateGrams: document.getElementById("carbohydrateGrams"),
        fatGrams: document.getElementById("fatGrams")
    };

    let currentFood = null;   // null = creating a new food

    async function loadFoods() {
        showMessage(listMessage, "");
        tableBody.innerHTML = `<tr class="empty-row"><td colspan="7">Loading foods...</td></tr>`;

        try {
            const page = await adminApi.getFoods(searchInput.value.trim(), 0, 100);
            const foods = page.items || [];

            if (foods.length === 0) {
                tableBody.innerHTML = `<tr class="empty-row"><td colspan="7">No foods found.</td></tr>`;
                return;
            }

            tableBody.innerHTML = foods.map(f => `
                <tr>
                    <td>${escapeHTML(f.id)}</td>
                    <td>${escapeHTML(f.name)}</td>
                    <td>${formatNumber(f.servingSize)} ${escapeHTML(f.servingUnit || "")}</td>
                    <td>${formatNumber(f.calories)} kcal</td>
                    <td>${formatNumber(f.proteinGrams)} / ${formatNumber(f.carbohydrateGrams)} / ${formatNumber(f.fatGrams)}</td>
                    <td>${statusBadge(f.active)}</td>
                    <td><button type="button" class="details-link" data-food-id="${escapeHTML(f.id)}">Details</button></td>
                </tr>
            `).join("");
        } catch (error) {
            tableBody.innerHTML = "";
            showMessage(listMessage, errorText(error, "Unable to load foods."));
        }
    }

    function fillForm(food) {
        currentFood = food;

        Object.keys(inputs).forEach(key => {
            inputs[key].value = food ? (food[key] ?? "") : "";
        });

        detailName.textContent = food ? food.name : "New food";

        detailStatus.hidden = !food;
        if (food) {
            detailStatus.textContent = food.active ? "Active" : "Inactive";
            detailStatus.classList.toggle("inactive", !food.active);
        }

        deleteButton.hidden = !food || !food.active;
        restoreButton.hidden = !food || food.active;
        saveButton.textContent = food ? "Save changes" : "Create food";
    }

    function showDetail() {
        showMessage(detailMessage, "");
        listView.hidden = true;
        detailView.hidden = false;
    }

    async function openDetail(foodId) {
        showDetail();

        try {
            fillForm(await adminApi.getFood(foodId));
        } catch (error) {
            showMessage(detailMessage, errorText(error, "Unable to load this food."));
        }
    }

    function openCreate() {
        fillForm(null);
        showDetail();
        inputs.name.focus();
    }

    function closeDetail() {
        detailView.hidden = true;
        listView.hidden = false;
        loadFoods();
    }

    function readForm() {
        const name = inputs.name.value.trim();
        const unit = inputs.servingUnit.value.trim();

        if (!name) throw new Error("Food name is required.");
        if (!unit) throw new Error("Serving unit is required.");

        const numbers = {};

        ["servingSize", "calories", "proteinGrams", "carbohydrateGrams", "fatGrams"].forEach(key => {
            const raw = inputs[key].value.trim();
            const value = Number(raw);

            if (raw === "" || !Number.isFinite(value) || value < 0) {
                throw new Error("Please enter valid, non-negative numbers for serving size and nutrition.");
            }

            numbers[key] = value;
        });

        if (numbers.servingSize <= 0) {
            throw new Error("Serving size must be greater than zero.");
        }

        return { name, servingUnit: unit, ...numbers };
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        let data;

        try {
            data = readForm();
        } catch (error) {
            showMessage(detailMessage, error.message);
            return;
        }

        saveButton.disabled = true;

        try {
            const saved = currentFood
                ? await adminApi.updateFood(currentFood.id, data)
                : await adminApi.createFood(data);

            fillForm(saved);
            showMessage(detailMessage, "Food saved.", true);
        } catch (error) {
            showMessage(detailMessage, errorText(error, "Unable to save this food."));
        } finally {
            saveButton.disabled = false;
        }
    });

    deleteButton.addEventListener("click", async () => {
        if (!currentFood) return;

        const question = `Delete ${currentFood.name}? It will be hidden from search and meal plans; ` +
            "existing records keep their values.";

        if (!confirm(question)) return;

        try {
            await adminApi.deleteFood(currentFood.id);
            closeDetail();
        } catch (error) {
            showMessage(detailMessage, errorText(error, "Unable to delete this food."));
        }
    });

    restoreButton.addEventListener("click", async () => {
        if (!currentFood) return;

        try {
            fillForm(await adminApi.updateFood(currentFood.id, { active: true }));
            showMessage(detailMessage, "Food restored.", true);
        } catch (error) {
            showMessage(detailMessage, errorText(error, "Unable to restore this food."));
        }
    });

    tableBody.addEventListener("click", event => {
        const button = event.target.closest("[data-food-id]");
        if (button) openDetail(button.dataset.foodId);
    });

    document.getElementById("createButton").addEventListener("click", openCreate);
    document.getElementById("backButton").addEventListener("click", closeDetail);
    searchInput.addEventListener("input", debounce(loadFoods, 300));

    loadFoods();
}
