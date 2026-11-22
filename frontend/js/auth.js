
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

        const generalError = document.getElementById("login-general-error");
        const submitButton = document.getElementById("login-submit-button") || loginForm.querySelector(".auth-button");

        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (generalError) {
                generalError.textContent = "";
                generalError.classList.remove("show");
            }

            const isEmailValid = validateEmail();
            const isPasswordValid = validatePassword();

            if (!isEmailValid || !isPasswordValid) return;

            const originalBtnText = submitButton ? submitButton.textContent : "Log In";
            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "Logging in...";
            }

            try {
                const loginResult = await authApi.login({
                    email: emailInput.value.trim(),
                    password: passwordInput.value
                });

                // Administrators go to the admin dashboard.
                if (loginResult?.user?.role === "ADMIN") {
                    window.location.href = "../../admin/users.html";
                    return;
                }

                // Check whether user already has goals
                try {
                    const goal = await nutritionGoalApi.getGoal();
                    if (goal) {
                        window.location.href = "../profile/profile.html";
                        return;
                    }
                } catch (goalError) {
                    if (goalError && goalError.status === 404) {
                        window.location.href = "../profile/nutrition_goals.html";
                        return;
                    }
                    console.error("Failed to retrieve nutrition goal:", goalError);
                    if (goalError) {
                        generalError.textContent =
                            "Login succeeded, but we couldn't retrieve your nutrition goal. Please try again.";
                        generalError.classList.add("show");
                    }
                    return;
                }

                window.location.href = "../profile/profile.html";
            } catch (err) {
                console.error("Login failed:", err);
                if (generalError) {
                    generalError.textContent = err.message || "Invalid email/username or password.";
                    generalError.classList.add("show");
                } else {
                    showError(passwordInput, passwordError, err.message || "Invalid email/username or password.");
                }
            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.textContent = originalBtnText;
                }
            }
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

            const fullName = fields.fullName.value.trim();

            if (!fullName) {
                showError("fullName", "Please enter your full name.");
                isValid = false;
            } else if (fullName.length > 100) {
                showError("fullName", "Full name must not exceed 100 characters.");
                isValid = false;
            }

            if (!fields.username.value) {
                showError("username", "Please enter a username.");
                isValid = false;
            } else if (!/^[A-Za-z0-9_]{3,30}$/.test(fields.username.value)) {
                showError("username", "Username must be 3-30 characters and contain only letters, numbers, and underscores.");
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
            } else if (email.length > 255) {
                showError("email", "Email must not exceed 255 characters.");
                isValid = false;
            }

            if (!fields.gender.value) {
                showError("gender", "Please select your gender.");
                isValid = false;
            }

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const dob = fields.dateOfBirth.value;
            const selectedDate = new Date(`${dob}T00:00:00`);

            if (!dob) {
                showError("dateOfBirth", "Please select your date of birth.");
                isValid = false;
            } else if (selectedDate > today) {
                showError("dateOfBirth", "Date of birth cannot be in the future.");
                isValid = false;
            }

            const password = fields.password.value;

            if (!password) {
                showError("password", "Please enter a password.");
                isValid = false;
            } else if (password.length < 8 || password.length > 72) {
                showError("password", "Password must be between 8 and 72 characters.");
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
                name: fields.fullName.value.trim(),
                username: fields.username.value,
                email: fields.email.value.trim(),
                password: fields.password.value,
                gender: fields.gender.value || null,
                dateOfBirth: fields.dateOfBirth.value || null
            };

            try {
                await authApi.register(registrationData);
                alert("Your account has been created successfully! Please log in.");
                window.location.href = "login.html";
            } catch (error) {
                console.error("Registration error:", error);

                let errorMessage = "Registration failed. Please try again.";

                if (error.code === "EMAIL_ALREADY_EXISTS") {
                    errorMessage = "This email is already registered. Please use another email.";
                } else if (error.code === "USERNAME_ALREADY_EXISTS") {
                    errorMessage = "This username is already taken. Please choose another one.";
                } else if (error.code === "VALIDATION_ERROR" && Array.isArray(error.details)) {
                    const validationMessages = error.details
                        .map(detail => detail.message)
                        .filter(Boolean);

                    if (validationMessages.length > 0) {
                        errorMessage = validationMessages.join("\n");
                    } else {
                        errorMessage = error.message || errorMessage;
                    }
                } else if (error.code === "NETWORK_ERROR") {
                    errorMessage = "Cannot connect to the server. Please try again later.";
                } else if (error.code === "INTERNAL_ERROR") {
                    errorMessage = "A server error occurred. Please try again later.";
                } else if (error.message) {
                    errorMessage = error.message;
                }

                alert(errorMessage);
            } finally {
                submitButton.disabled = false;
                submitButton.textContent = "Create Account";
            }
        });
    }

    initializeLogin();
    initializeRegister();
});
