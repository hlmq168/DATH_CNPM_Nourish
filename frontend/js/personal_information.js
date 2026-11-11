// ==========================================
// UC-03 - MANAGE PERSONAL PROFILE
// GET/PATCH /api/users/me
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    function initializePersonalInformation() {
        const form = document.getElementById("personalInfoForm");

        if (!form) return;

        if (!sessionService.isAuthenticated()) {
            window.location.href = "../auth/login.html";
            return;
        }

        const saveButton = document.querySelector('.save-button[form="personalInfoForm"]');

        // Form fields
        const fields = {
            fullName: document.getElementById("fullName"),
            username: document.getElementById("username"),
            email: document.getElementById("email"),
            gender: document.getElementById("gender"),
            dateOfBirth: document.getElementById("dateOfBirth")
        };

        // Error message elements
        const errors = {
            fullName: document.getElementById("full-name-error"),
            username: document.getElementById("username-error"),
            email: document.getElementById("email-error"),
            gender: document.getElementById("gender-error"),
            dateOfBirth: document.getElementById("date-of-birth-error")
        };

        function toUsername(name) {
            return String(name || "").trim().toLowerCase().replace(/\s+/g, "_");
        }

        function fillForm(profile) {
            fields.fullName.value = profile.name || "";
            fields.username.value = toUsername(profile.name);
            fields.email.value = profile.email || "";
            fields.gender.value = profile.gender ? String(profile.gender).toLowerCase() : "";
            fields.dateOfBirth.value = profile.dateOfBirth || "";
        }

        // Show the cached session data first, then the saved profile.
        const cachedUser = sessionService.getUser();

        if (cachedUser) {
            fillForm({ name: cachedUser.name, email: cachedUser.email });
        }

        userApi.getProfile()
            .then(fillForm)
            .catch((error) => {
                console.error("Failed to load profile:", error);
            });

        fields.fullName.addEventListener("input", () => {
            fields.username.value = toUsername(fields.fullName.value);
        });

        // Display an error
        function showError(fieldName, message) {
            const field = fields[fieldName];
            const error = errors[fieldName];

            field.classList.add("invalid");
            field.closest(".form-group").classList.add("has-error");

            error.textContent = message;
            error.classList.add("show");
        }

        // Clear an error
        function clearError(fieldName) {
            const field = fields[fieldName];
            const error = errors[fieldName];

            field.classList.remove("invalid");
            field.closest(".form-group").classList.remove("has-error");

            error.textContent = "";
            error.classList.remove("show");
        }

        // Get today's date in local YYYY-MM-DD format
        function getToday() {
            const today = new Date();
            const year = today.getFullYear();
            const month = String(today.getMonth() + 1).padStart(2, "0");
            const day = String(today.getDate()).padStart(2, "0");

            return `${year}-${month}-${day}`;
        }

        // Validate an individual field
        function validateField(fieldName) {
            const field = fields[fieldName];
            const value = field.value.trim();

            clearError(fieldName);

            switch (fieldName) {
                case "fullName":
                    if (!value) {
                        showError(fieldName, "Please enter your full name.");
                        return false;
                    }
                    if (value.length > 100) {
                        showError(fieldName, "Name must not exceed 100 characters.");
                        return false;
                    }
                    break;

                case "gender":
                    if (!value) {
                        showError(fieldName, "Please select your gender.");
                        return false;
                    }
                    break;

                case "dateOfBirth":
                    if (!value) {
                        showError(fieldName, "Please select your date of birth.");
                        return false;
                    }
                    if (value >= getToday()) {
                        showError(fieldName, "Date of birth must be in the past.");
                        return false;
                    }
                    break;
            }

            return true;
        }

        // Username and email are read-only, so only these are validated.
        const editableFields = ["fullName", "gender", "dateOfBirth"];

        function validateForm() {
            let isValid = true;

            editableFields.forEach((fieldName) => {
                if (!validateField(fieldName)) {
                    isValid = false;
                }
            });

            return isValid;
        }

        // Revalidate fields when users edit them
        editableFields.forEach((fieldName) => {
            const field = fields[fieldName];

            const eventType =
                field.tagName === "SELECT" || field.type === "date"
                    ? "change"
                    : "input";

            field.addEventListener(eventType, () => {
                if (field.closest(".form-group").classList.contains("has-error")) {
                    validateField(fieldName);
                }
            });
        });

        // Show success notification
        function showToast(message) {
            const toast = document.getElementById("successToast");
            const text = toast.querySelector("span, p");

            if (text && message) {
                text.textContent = message;
            }

            toast.classList.add("show");

            setTimeout(() => {
                toast.classList.remove("show");
            }, 3000);
        }

        // Map API validation details onto the form fields.
        const apiFieldMap = {
            name: "fullName",
            gender: "gender",
            dateOfBirth: "dateOfBirth"
        };

        // Form submission
        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (!validateForm()) {
                return;
            }

            const payload = {
                name: fields.fullName.value.trim(),
                gender: fields.gender.value.toUpperCase(),
                dateOfBirth: fields.dateOfBirth.value
            };

            if (saveButton) {
                saveButton.disabled = true;
            }

            try {
                const profile = await userApi.updateProfile(payload);

                fillForm(profile);

                // Keep the cached session user in sync for other screens.
                const user = sessionService.getUser() || {};
                user.name = profile.name;
                user.email = profile.email;
                sessionService.setAuth(sessionService.getToken(), user);

                showToast("Personal information saved.");
            } catch (error) {
                console.error("Failed to update profile:", error);

                const details = Array.isArray(error.details) ? error.details : [];
                let shown = false;

                details.forEach((detail) => {
                    const fieldName = apiFieldMap[detail.field];
                    if (fieldName) {
                        showError(fieldName, detail.message);
                        shown = true;
                    }
                });

                if (!shown) {
                    alert(error.message || "Unable to save your personal information.");
                }
            } finally {
                if (saveButton) {
                    saveButton.disabled = false;
                }
            }
        });
    }

    initializePersonalInformation();
});
