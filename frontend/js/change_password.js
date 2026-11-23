document.addEventListener("DOMContentLoaded", () => {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    const passwordForm = document.getElementById("password-form");
    const passwordFeedback = document.getElementById("password-feedback");

    function showFeedback(message, isError = false) {
        passwordFeedback.textContent = message;
        passwordFeedback.classList.toggle("error", isError);
        passwordFeedback.classList.toggle("success", !isError);
        passwordFeedback.classList.add("show");
    }

    function clearFeedback() {
        passwordFeedback.textContent = "";
        passwordFeedback.classList.remove("show", "error", "success");
    }

    function validatePasswordConfirmation() {
        const newPassword = document.getElementById("new-password").value;
        const confirmPassword = document.getElementById("confirm-new-password").value;

        if (confirmPassword && newPassword !== confirmPassword) {
            showFeedback("New passwords do not match.", true);
        } else {
            clearFeedback();
        }
    }

    document.getElementById("new-password").addEventListener(
        "input",
        validatePasswordConfirmation
    );

    document.getElementById("confirm-new-password").addEventListener(
        "input",
        validatePasswordConfirmation
    );

    passwordForm.addEventListener("submit", async event => {
        event.preventDefault();
        clearFeedback();

        const currentPassword =
            document.getElementById("current-password").value;

        const newPassword =
            document.getElementById("new-password").value;

        const confirmPassword =
            document.getElementById("confirm-new-password").value;

        // Validate password confirmation
        if (newPassword !== confirmPassword) {
            showFeedback("New passwords do not match.", true);
            return;
        }

        const button = passwordForm.querySelector("button[type='submit']");
        button.disabled = true;

        try {
            await userApi.changePassword({
                currentPassword,
                newPassword
            });

            // Clear form
            passwordForm.reset();

            // Save success message for future global feedback
            sessionStorage.setItem(
                "profile-feedback",
                "Password updated successfully."
            );

            // Redirect to profile
            window.location.href = "profile.html";
        } catch (error) {
            let errorMessage = "Unable to update your password.";

            if (error.code === "VALIDATION_ERROR" && Array.isArray(error.details)) {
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

            showFeedback(errorMessage, true);
        } finally {
            button.disabled = false;
        }
    });
});