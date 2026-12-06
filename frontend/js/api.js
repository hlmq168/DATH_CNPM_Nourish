/**
 * Centralized API client for Nourish application.
 * Connects frontend with Spring Boot REST API.
 */
// When the pages are served by Spring Boot itself (port 8080) the API is on the same origin;
// otherwise (e.g. VS Code Live Server) it is the backend on localhost:8080.
const API_BASE_URL =
    window.location.protocol.startsWith("http") && window.location.port === "8080"
        ? `${window.location.origin}/api`
        : "http://localhost:8080/api";

// The login page relative to the "pages" folder, so it works whether the frontend is served
// from "/pages/..." (Spring Boot) or "/frontend/pages/..." (Live Server).
const LOGIN_PAGE_PATH = (() => {
    const path = window.location.pathname;
    const index = path.indexOf("/pages/");
    const root = index >= 0 ? path.slice(0, index) : "";
    return `${root}/pages/user/auth/login.html`;
})();
const TOKEN_KEY = "nourish_access_token";
const USER_KEY = "nourish_user";

class ApiException extends Error {
    constructor(status, code, message, details = []) {
        super(message || "An unexpected error occurred");
        this.name = "ApiException";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

/**
 * Session storage / local storage helpers
 */
const sessionService = {
    getToken() {
        return localStorage.getItem(TOKEN_KEY);
    },

    getUser() {
        try {
            const raw = localStorage.getItem(USER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            localStorage.removeItem(USER_KEY);
            return null;
        }
    },

    setAuth(accessToken, user) {
        if (!accessToken) {
            throw new Error("Access token is required.");
        }

        localStorage.setItem(TOKEN_KEY, accessToken);

        if (user) {
            localStorage.setItem(USER_KEY, JSON.stringify(user));
        } else {
            localStorage.removeItem(USER_KEY);
        }
    },

    clearAuth() {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
    },

    isAuthenticated() {
        return !!this.getToken();
    }
};

/**
 * Universal fetch wrapper
 */

async function request(endpoint, options = {}) {
    const url = endpoint.startsWith("http")
        ? endpoint
        : `${API_BASE_URL}${endpoint}`;

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    const isPublicAuthEndpoint =
        /^\/auth\/(login|register)(\/|\?|$)/.test(endpoint);

    const token = sessionService.getToken();

    // Remove existing Authorization headers.
    for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === "authorization") {
            delete headers[key];
        }
    }

    // Attach JWT only to protected endpoints.
    if (!isPublicAuthEndpoint && token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const config = {
        ...options,
        headers
    };

    let response;

    try {
        response = await fetch(url, config);
    } catch (networkError) {
        console.error("Network error connecting to API:", networkError);

        throw new ApiException(
            0,
            "NETWORK_ERROR",
            "Cannot connect to the Nourish server. Please ensure the backend is running."
        );
    }

    if (response.status === 204) {
        return null;
    }

    let data;
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        data = await response.json();
    } else {
        data = await response.text();
    }

    if (!response.ok) {
        if (response.status === 401 && !isPublicAuthEndpoint) {
            sessionService.clearAuth();

            if (!window.location.pathname.includes("/auth/")) {
                window.location.href = LOGIN_PAGE_PATH;
            }
        }

        const errorCode =
            data && data.code ? data.code : `HTTP_${response.status}`;

        const errorMessage =
            data && data.message ? data.message : response.statusText;

        const details =
            data && data.details ? data.details : [];

        throw new ApiException(
            response.status,
            errorCode,
            errorMessage,
            details
        );
    }

    return data;
}


/**
 * Auth API
 */
const authApi = {
    async login(credentials) {
        sessionService.clearAuth();

        const res = await request("/auth/login", {
            method: "POST",
            body: JSON.stringify(credentials)
        });

        if (!res || !res.accessToken) {
            throw new Error("Login failed: the server did not return an access token.");
        }
        sessionService.setAuth(res.accessToken, res.user);
        return res;
    },

    async register(data) {
        return request("/auth/register", {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    logout() {
        sessionService.clearAuth();
    }
};

/**
 * Nutrition Goal API (UC-05)
 */
const nutritionGoalApi = {
    async getGoal() {
        return request("/nutrition-goals", { method: "GET" });
    },

    async createGoal(goalData) {
        return request("/nutrition-goals", {
            method: "POST",
            body: JSON.stringify(goalData)
        });
    },

    async updateGoal(goalData) {
        return request("/nutrition-goals", {
            method: "PATCH",
            body: JSON.stringify(goalData)
        });
    },

    /**
     * Recommended targets from the profile (age, gender) and
     * { mainGoal, currentWeightKg, targetWeightKg, heightCm, activityLevel }.
     */
    async recommendGoal(data) {
        return request("/nutrition-goals/recommendations", {
            method: "POST",
            body: JSON.stringify(data)
        });
    }
};

/**
 * User Profile API (UC-03)
 */
const userApi = {
    async getProfile() {
        return request("/users/me", { method: "GET" });
    },

    async updateProfile(data) {
        return request("/users/me", {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    },

    async changeUsername(data) {
        return request("/users/me/security/username", {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    },

    async changePassword(data) {
        return request("/users/me/security/password", {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    }
};

/**
 * Food Search API
 */
const foodApi = {
    async searchFoods(query = "", page = 0, size = 20) {
        const params = new URLSearchParams();
        if (query) params.append("query", query);
        params.append("page", page);
        params.append("size", size);
        return request(`/foods?${params.toString()}`, { method: "GET" });
    },

    async getFood(foodId) {
        return request(`/foods/${foodId}`, { method: "GET" });
    }
};

/**
 * Food Records API (UC-08)
 */
const foodRecordApi = {
    async getRecords(date) {
        const query = date ? `?date=${encodeURIComponent(date)}` : "";
        return request(`/food-records${query}`, { method: "GET" });
    },

    async getDeletedPlannedMealIds(date) {
        const query = `?date=${encodeURIComponent(date)}`;
        return request(
            `/food-records/deleted-planned-meal-ids${query}`,
            { method: "GET" }
        );
    },

    async getRecord(recordId) {
        return request(`/food-records/${recordId}`, { method: "GET" });
    },

    async createRecord(recordData) {
        return request("/food-records", {
            method: "POST",
            body: JSON.stringify(recordData)
        });
    },

    async createManualRecord(recordData) {
        return request("/food-records/manual", {
            method: "POST",
            body: JSON.stringify(recordData)
        });
    },

    async updateRecord(recordId, updateData) {
        return request(`/food-records/${recordId}`, {
            method: "PATCH",
            body: JSON.stringify(updateData)
        });
    },

    async setEaten(recordId, eaten) {
        return request(`/food-records/${encodeURIComponent(recordId)}/eaten`, {
            method: "PATCH",
            body: JSON.stringify({ eaten })
        });
    },

    async deleteRecord(recordId) {
        return request(`/food-records/${recordId}`, {
            method: "DELETE"
        });
    }
};

/**
 * Nutrition Progress API (UC-09)
 */
const progressApi = {
    async getProgress(from, to) {
        const params = new URLSearchParams();
        if (from) params.append("from", from);
        if (to) params.append("to", to);
        const query = params.toString() ? `?${params.toString()}` : "";
        return request(`/nutrition/progress${query}`, { method: "GET" });
    }
};

/**
 * Dietary Preferences API (UC-04)
 */
const preferenceApi = {
    async getPreferences() {
        return request("/users/me/dietary-preferences", { method: "GET" });
    },

    /** { allergyFoodIds?, dislikedFoodIds?, preferredFoodIds? }: each sent list replaces that list. */
    async updatePreferences(data) {
        return request("/users/me/dietary-preferences", {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    }
};

/**
 * Warns (without blocking) when a recorded food is one of the user's
 * allergies or disliked foods. Database foods are matched by id, manually
 * typed foods by name.
 */
const preferenceWarning = {
    _preferences: null,

    async load() {
        if (this._preferences) {
            return this._preferences;
        }
        try {
            this._preferences = await preferenceApi.getPreferences();
        } catch (error) {
            this._preferences = { allergies: [], dislikedFoods: [], preferredFoods: [] };
        }
        return this._preferences;
    },

    /** { foodId?, name? } -> warning text, or "" when the food is fine. */
    check({ foodId = null, name = "" } = {}) {
        const prefs = this._preferences;
        if (!prefs) {
            return "";
        }

        const typed = String(name || "").trim().toLowerCase();

        const matches = food => {
            if (foodId != null && String(food.id) === String(foodId)) {
                return true;
            }
            const listed = String(food.name || "").toLowerCase();
            return typed.length >= 3 && listed.length >= 3 &&
                (typed === listed || typed.includes(listed) || listed.includes(typed));
        };

        const allergy = (prefs.allergies || []).find(matches);
        if (allergy) {
            return `Warning: ${allergy.name} is listed as one of your allergies.`;
        }

        const disliked = (prefs.dislikedFoods || []).find(matches);
        if (disliked) {
            return `Note: ${disliked.name} is listed as a food you dislike.`;
        }

        return "";
    },

    /** Shows the warning in (or right after) an element, creating the box once. */
    render(anchor, message, boxId = "preferenceWarningBox") {
        if (!anchor) {
            return;
        }
        let box = document.getElementById(boxId);
        if (!box) {
            box = document.createElement("p");
            box.id = boxId;
            box.className = "preference-warning";
            box.setAttribute("role", "alert");
            anchor.insertAdjacentElement("afterend", box);
        }
        box.textContent = message;
        box.hidden = !message;
        box.classList.toggle("allergy", message.startsWith("Warning"));
    }
};

/**
 * Meal Plan API (UC-06, UC-07)
 */
const mealPlanApi = {
    /** { date } or { from, to } or nothing for all plans. */
    async getPlans(filters = {}) {
        const params = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value) params.append(key, value);
        });
        const query = params.toString() ? `?${params.toString()}` : "";
        return request(`/meal-plans${query}`, { method: "GET" });
    },

    async getPlan(planId) {
        return request(`/meal-plans/${encodeURIComponent(planId)}`, { method: "GET" });
    },

    /** The ACTIVE plan of a date (yyyy-MM-dd) with its meals, or null. */
    async getActivePlanForDate(date) {
        const plans = await this.getPlans({ date });
        const active = (plans || []).find(plan => plan.status === "ACTIVE");
        return active ? this.getPlan(active.id) : null;
    },

    async recommend(date, mealSlots) {
        return request("/meal-plans/recommendations", {
            method: "POST",
            body: JSON.stringify({ date, mealSlots })
        });
    },

    /** Uses a saved plan on a day (yyyy-MM-dd); a plan already used on another day is copied. */
    async applyPlan(planId, date, confirmReplace = false) {
        return request(`/meal-plans/${encodeURIComponent(planId)}/apply`, {
            method: "POST",
            body: JSON.stringify({ date, confirmReplace })
        });
    },

    /**
     * { name?, date?, creationType: RECOMMENDED|MANUAL, meals: [{ slot, foodId, servings }] }
     * Without a date the plan is only saved to the list.
     */
    async createPlan(data) {
        return request("/meal-plans", {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    /** { name?, date?, meals?: [{ id?, slot, foodId, servings }] } */
    async updatePlan(planId, data) {
        return request(`/meal-plans/${encodeURIComponent(planId)}`, {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    },

    async deletePlan(planId) {
        return request(`/meal-plans/${encodeURIComponent(planId)}`, { method: "DELETE" });
    },

    async getAlternatives(planId, mealId) {
        return request(
            `/meal-plans/${encodeURIComponent(planId)}/meals/${encodeURIComponent(mealId)}/alternatives`,
            { method: "GET" }
        );
    },

    /** { foodId?, servings?, slot? } */
    async updateMeal(planId, mealId, data) {
        return request(
            `/meal-plans/${encodeURIComponent(planId)}/meals/${encodeURIComponent(mealId)}`,
            { method: "PATCH", body: JSON.stringify(data) }
        );
    }
};

/**
 * Converts API meal plan data into the structure used by the meal plan screens:
 * meals are grouped by slot, each slot holding its foods.
 */
const mealPlanView = {
    SLOTS: ["BREAKFAST", "LUNCH", "SNACK", "DINNER"],

    SLOT_TIMES: {
        BREAKFAST: "7:00",
        LUNCH: "12:00",
        SNACK: "15:30",
        DINNER: "19:00"
    },

    slotLabel(slot) {
        const value = String(slot || "").toLowerCase();
        return value.charAt(0).toUpperCase() + value.slice(1);
    },

    formatDate(isoDate) {
        if (!isoDate) return "Not scheduled";
        const [year, month, day] = String(isoDate).split("-").map(Number);
        const date = new Date(year, month - 1, day);
        const label = date.toLocaleDateString("en-GB", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
        const today = new Date();
        const isToday =
            date.getFullYear() === today.getFullYear() &&
            date.getMonth() === today.getMonth() &&
            date.getDate() === today.getDate();
        return isToday ? `Today · ${label}` : label;
    },

    /** "Active" = followed on its day; a plan without a day is "Saved". */
    statusLabel(plan) {
        if (plan.status === "ACTIVE") return "Active";
        if (!plan.date) return "Saved";
        return plan.creationType === "RECOMMENDED" ? "Recommended" : "Manual";
    },

    round(value) {
        return Math.round((Number(value) || 0) * 10) / 10;
    },

    /** Backend PlannedMealResponse -> food item used by the screens. */
    toFood(meal) {
        return {
            id: meal.id,
            plannedMealId: meal.id,
            foodId: meal.foodId,
            name: meal.foodName,
            servings: Number(meal.servings) || 1,
            calories: this.round(meal.calories),
            protein: this.round(meal.proteinGrams),
            carbs: this.round(meal.carbohydrateGrams),
            fat: this.round(meal.fatGrams)
        };
    },

    /** Backend MealPlanDetailResponse -> plan used by the screens. */
    toPlan(detail) {
        const target = detail.target || {};
        const total = detail.dailyTotal || {};
        return {
            id: detail.id,
            name: detail.name,
            dateISO: detail.date,
            date: this.formatDate(detail.date),
            status: this.statusLabel(detail),
            apiStatus: detail.status,
            creationMethod: String(detail.creationType || "").toLowerCase(),
            sourceTemplateId: detail.sourceTemplateId,
            templateModified: detail.templateModified === true,
            templateDeleted: detail.templateDeleted === true,
            nutrition: {
                calories: this.round(total.calories),
                calorieGoal: Number(target.calories) || 0,
                protein: { current: this.round(total.proteinGrams), goal: Number(target.proteinGrams) || 0 },
                carbs: { current: this.round(total.carbohydrateGrams), goal: Number(target.carbohydrateGrams) || 0 },
                fat: { current: this.round(total.fatGrams), goal: Number(target.fatGrams) || 0 }
            },
            meals: this.SLOTS.map(slot => ({
                id: slot,
                slot,
                type: this.slotLabel(slot),
                time: this.SLOT_TIMES[slot],
                foods: (detail.meals || [])
                    .filter(meal => meal.slot === slot)
                    .map(meal => this.toFood(meal))
            }))
        };
    },

    /** Turns API constraint/validation details into one readable message. */
    errorMessage(error, fallback) {
        const details = Array.isArray(error?.details) ? error.details : [];
        const messages = details.map(detail => detail.message).filter(Boolean);
        if (messages.length > 0) {
            return messages.join(" ");
        }
        return error?.message || fallback;
    }
};

/**
 * Administrator API (UC-10, UC-11)
 */
const adminApi = {
    async getUsers(query = "", page = 0, size = 50) {
        const params = new URLSearchParams({ page, size });
        if (query) params.append("query", query);
        return request(`/admin/users?${params.toString()}`, { method: "GET" });
    },

    async getUser(userId) {
        return request(`/admin/users/${encodeURIComponent(userId)}`, { method: "GET" });
    },

    async updateUserStatus(userId, status) {
        return request(`/admin/users/${encodeURIComponent(userId)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });
    },

    async getFoods(query = "", page = 0, size = 50) {
        const params = new URLSearchParams({ page, size });
        if (query) params.append("query", query);
        return request(`/admin/foods?${params.toString()}`, { method: "GET" });
    },

    async getFood(foodId) {
        return request(`/admin/foods/${encodeURIComponent(foodId)}`, { method: "GET" });
    },

    async createFood(data) {
        return request("/admin/foods", {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    async updateFood(foodId, data) {
        return request(`/admin/foods/${encodeURIComponent(foodId)}`, {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    },

    async deleteFood(foodId) {
        return request(`/admin/foods/${encodeURIComponent(foodId)}`, { method: "DELETE" });
    }
};

window.API_BASE_URL = API_BASE_URL;
window.userApi = userApi;
window.preferenceApi = preferenceApi;
window.preferenceWarning = preferenceWarning;
window.mealPlanApi = mealPlanApi;
window.mealPlanView = mealPlanView;
window.adminApi = adminApi;
window.ApiException = ApiException;
window.sessionService = sessionService;
window.authApi = authApi;
window.nutritionGoalApi = nutritionGoalApi;
window.foodApi = foodApi;
window.foodRecordApi = foodRecordApi;
window.progressApi = progressApi;

