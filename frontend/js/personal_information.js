
document.addEventListener("DOMContentLoaded", () => {

    // Personal Information Screen
    function initializePersonalInformation() {
        const form = document.getElementById("personalInfoForm");

        if (!form) return;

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

        // Populate fields from current session if available
        if (window.sessionService) {
            const user = sessionService.getUser();
            if (user) {
                if (fields.fullName && user.name) fields.fullName.value = user.name;
                if (fields.username && user.name) fields.username.value = user.name.toLowerCase().replace(/\s+/g, "_");
                if (fields.email && user.email) fields.email.value = user.email;
            }
        }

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
                        showError(
                            fieldName,
                            "Please enter your full name."
                        );
                        return false;
                    }
                    break;

                case "username":
                    if (!value) {
                        showError(
                            fieldName,
                            "Please enter a username."
                        );
                        return false;
                    }
                    break;

                case "email": {
                    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

                    if (!value) {
                        showError(
                            fieldName,
                            "Please enter your email."
                        );
                        return false;
                    }

                    if (!emailPattern.test(value)) {
                        showError(
                            fieldName,
                            "Please enter a valid email address."
                        );
                        return false;
                    }
                    break;
                }

                case "gender":
                    if (!value) {
                        showError(
                            fieldName,
                            "Please select your gender."
                        );
                        return false;
                    }
                    break;

                case "dateOfBirth":
                    if (!value) {
                        showError(
                            fieldName,
                            "Please select your date of birth."
                        );
                        return false;
                    }

                    if (value > getToday()) {
                        showError(
                            fieldName,
                            "Date of birth cannot be in the future."
                        );
                        return false;
                    }
                    break;
            }

            return true;
        }

        // Validate the entire form
        function validateForm() {
            let isValid = true;

            Object.keys(fields).forEach((fieldName) => {
                if (!validateField(fieldName)) {
                    isValid = false;
                }
            });

            return isValid;
        }

        // Revalidate fields when users edit them
        Object.keys(fields).forEach((fieldName) => {
            const field = fields[fieldName];

            const eventType =
                field.tagName === "SELECT" || field.type === "date"
                    ? "change"
                    : "input";

            field.addEventListener(eventType, () => {

                // Only revalidate fields that currently have errors
                if (
                    field.classList.contains("invalid") ||
                    field.closest(".form-group").classList.contains("has-error")
                ) {
                    validateField(fieldName);
                }
            });
        });

        // Show success notification
        function showSuccessToast() {
            const toast = document.getElementById("successToast");

            toast.classList.add("show");

            setTimeout(() => {
            toast.classList.remove("show");
            }, 3000);
        }

        // Form submission
        form.addEventListener("submit", (event) => {
            event.preventDefault();

            if (!validateForm()) {
                return;
            }

            const personalInfoData = {
            fullName: fields.fullName.value.trim(),
            username: fields.username.value.trim(),
            email: fields.email.value.trim(),
            gender: fields.gender.value,
            dateOfBirth: fields.dateOfBirth.value
            };

            console.log("Personal information validation passed.");
            console.log(personalInfoData);

            if (window.sessionService) {
                const user = sessionService.getUser() || {};
                user.name = personalInfoData.fullName;
                user.email = personalInfoData.email;
                sessionService.setAuth(sessionService.getToken(), user);
            }

            showSuccessToast();

            // TODO: Integrate with the profile update API.
        });
    }

    initializePersonalInformation();
});
