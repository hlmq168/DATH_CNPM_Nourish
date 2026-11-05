
document.addEventListener("DOMContentLoaded", () => {

    // Shared password visibility toggle
    function setupPasswordToggle(inputId, buttonId, iconId) {
        const passwordInput = document.getElementById(inputId);
        const togglePassword = document.getElementById(buttonId);
        const eyeIcon = document.getElementById(iconId);

        if (!passwordInput || !togglePassword || !eyeIcon) return;

        togglePassword.addEventListener("click", () => {
            const isHidden = passwordInput.type === "password";

            passwordInput.type = isHidden ? "text" : "password";

            togglePassword.setAttribute(
                "aria-label",
                isHidden ? "Hide password" : "Show password"
            );

            eyeIcon.innerHTML = isHidden
                ? `
                    <path d="M3 3l18 18"/>
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/>
                    <path d="M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-4 4.5"/>
                    <path d="M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7c1.2 0 2.3-.2 3.3-.6"/>
                `
                : `
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
                    <circle cx="12" cy="12" r="3"/>
                `;
        });
    }

    // Login screen
    function initializeLogin() {
        const loginForm = document.getElementById("login-form");
        if (!loginForm) return;

        const emailInput = document.getElementById("email");
        const passwordInput = document.getElementById("password");
        const emailError = document.getElementById("email-error");
        const passwordError = document.getElementById("password-error");

        setupPasswordToggle("password", "toggle-password", "eye-icon");

        function showError(input, errorElement, message) {
            input.classList.add("invalid");
            errorElement.textContent = message;
            errorElement.classList.add("show");
        }

        function clearError(input, errorElement) {
            input.classList.remove("invalid");
            errorElement.textContent = "";
            errorElement.classList.remove("show");
        }

        function validateEmail() {
            if (!emailInput.value.trim()) {
                showError(emailInput, emailError, "Email or username is required.");
                return false;
            }

            clearError(emailInput, emailError);
            return true;
        }

        function validatePassword() {
            if (!passwordInput.value.trim()) {
                showError(passwordInput, passwordError, "Password is required.");
                return false;
            }

            clearError(passwordInput, passwordError);
            return true;
        }

        emailInput.addEventListener("input", () => {
            if (emailInput.value.trim()) {
                clearError(emailInput, emailError);
            }
        });

        passwordInput.addEventListener("input", () => {
            if (passwordInput.value.trim()) {
                clearError(passwordInput, passwordError);
            }
        });

        loginForm.addEventListener("submit", (event) => {
            event.preventDefault();

            const isEmailValid = validateEmail();
            const isPasswordValid = validatePassword();

            if (!isEmailValid || !isPasswordValid) return;

            console.log("Login form validation passed.");
        });
    }

    // Register screen
    function initializeRegister() {
        const form = document.getElementById("register-form");
        if (!form) return;

        const fields = {
            fullName: document.getElementById("full-name"),
            username: document.getElementById("username"),
            email: document.getElementById("register-email"),
            gender: document.getElementById("gender"),
            dateOfBirth: document.getElementById("date-of-birth"),
            password: document.getElementById("register-password"),
            confirmPassword: document.getElementById("confirm-password"),
            terms: document.getElementById("terms")
        };

        const errors = {
            fullName: document.getElementById("full-name-error"),
            username: document.getElementById("username-error"),
            email: document.getElementById("register-email-error"),
            gender: document.getElementById("gender-error"),
            dateOfBirth: document.getElementById("date-of-birth-error"),
            password: document.getElementById("register-password-error"),
            confirmPassword: document.getElementById("confirm-password-error"),
            terms: document.getElementById("terms-error")
        };

        setupPasswordToggle(
            "register-password",
            "toggle-register-password",
            "register-eye-icon"
        );

        setupPasswordToggle(
            "confirm-password",
            "toggle-confirm-password",
            "confirm-eye-icon"
        );

        function showError(fieldName, message) {
            const field = fields[fieldName];
            const error = errors[fieldName];

            if (fieldName === "terms") {
                document.querySelector(".terms-group").classList.add("has-error");
            } else {
                field.classList.add("invalid");
                field.closest(".form-group").classList.add("has-error");
            }

            error.textContent = message;
            error.classList.add("show");
        }

        function clearError(fieldName) {
            const field = fields[fieldName];
            const error = errors[fieldName];

            if (fieldName === "terms") {
                document.querySelector(".terms-group").classList.remove("has-error");
            } else {
                field.classList.remove("invalid");
                field.closest(".form-group").classList.remove("has-error");
            }

            error.textContent = "";
            error.classList.remove("show");
        }

        function validateForm() {
            Object.keys(fields).forEach(clearError);

            let isValid = true;

            if (!fields.fullName.value.trim()) {
                showError("fullName", "Please enter your full name.");
                isValid = false;
            }

            if (!fields.username.value.trim()) {
                showError("username", "Please enter a username.");
                isValid = false;
            }

            const email = fields.email.value.trim();
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!email) {
                showError("email", "Please enter your email.");
                isValid = false;
            } else if (!emailPattern.test(email)) {
                showError("email", "Please enter a valid email address.");
                isValid = false;
            }

            if (!fields.gender.value) {
                showError("gender", "Please select your gender.");
                isValid = false;
            }

            const dob = fields.dateOfBirth.value;

            if (!dob) {
                showError("dateOfBirth", "Please select your date of birth.");
                isValid = false;
            } else if (dob > new Date().toISOString().split("T")[0]) {
                showError("dateOfBirth", "Date of birth cannot be in the future.");
                isValid = false;
            }

            if (!fields.password.value) {
                showError("password", "Please enter a password.");
                isValid = false;
            }

            if (!fields.confirmPassword.value) {
                showError("confirmPassword", "Please confirm your password.");
                isValid = false;
            } else if (
                fields.password.value !== fields.confirmPassword.value
            ) {
                showError("confirmPassword", "Passwords do not match.");
                isValid = false;
            }

            if (!fields.terms.checked) {
                showError("terms", "You must agree to the Terms & Privacy Policy.");
                isValid = false;
            }

            return isValid;
        }

        // Clear errors when fields are edited
        Object.keys(fields).forEach((fieldName) => {
            const field = fields[fieldName];

            const eventType =
                field.type === "checkbox" || field.tagName === "SELECT"
                    ? "change"
                    : "input";

            field.addEventListener(eventType, () => {
                clearError(fieldName);

                if (
                    fieldName === "password" ||
                    fieldName === "confirmPassword"
                ) {
                    if (
                        fields.confirmPassword.value &&
                        fields.password.value !== fields.confirmPassword.value
                    ) {
                        showError("confirmPassword", "Passwords do not match.");
                    } else {
                        clearError("confirmPassword");
                    }
                }
            });
        });

        // Submit registration
        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (!validateForm()) return;

            const submitButton = form.querySelector(".auth-button");
            submitButton.disabled = true;
            submitButton.textContent = "Creating Account...";

            const registrationData = {
                fullName: fields.fullName.value.trim(),
                username: fields.username.value.trim(),
                email: fields.email.value.trim(),
                gender: fields.gender.value,
                dateOfBirth: fields.dateOfBirth.value,
                password: fields.password.value
            };

            try {
                const response = await fetch("/api/auth/register", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(registrationData)
                });

                const result = await response.json().catch(() => ({}));

                if (!response.ok) {
                    throw new Error(
                        result.message || result.error || "Registration failed."
                    );
                }

                alert("Your account has been created successfully!");
                window.location.href = "login.html";

            } catch (error) {
                alert(error.message || "Unable to connect to the server.");
            } finally {
                submitButton.disabled = false;
                submitButton.textContent = "Create Account";
            }
        });
    }

    initializeLogin();
    initializeRegister();
});
