/**
 * Centralized API client for Nourish application.
 * Connects frontend with Spring Boot REST API.
 */
const API_BASE_URL = "http://localhost:8080/api";
const LOGIN_PAGE_PATH = "/frontend/pages/user/auth/login.html";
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

window.API_BASE_URL = API_BASE_URL;
window.ApiException = ApiException;
window.sessionService = sessionService;
window.authApi = authApi;
window.nutritionGoalApi = nutritionGoalApi;
window.foodApi = foodApi;
window.foodRecordApi = foodRecordApi;
window.progressApi = progressApi;

