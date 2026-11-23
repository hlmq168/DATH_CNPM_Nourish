document.addEventListener("DOMContentLoaded", () => {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    const usernameForm = document.getElementById("username-form");
    const currentUsername = document.getElementById("current-username");
    const usernameFeedback = document.getElementById("username-feedback");

    const cachedUser = sessionService.getUser();

    // Load current username
    if (cachedUser?.username) {
        currentUsername.textContent = cachedUser.username;
    } else {
        currentUsername.textContent = "Loading...";
    }

    userApi.getProfile()
        .then(profile => {
            currentUsername.textContent = profile.username || "";
        })
        .catch(error => {
            console.error("Failed to load username:", error);

            if (!cachedUser?.username) {
                currentUsername.textContent = "Unable to load username";
            }
        });

    function showFeedback(message, isError = false) {
        usernameFeedback.textContent = message;
        usernameFeedback.classList.toggle("error", isError);
        usernameFeedback.classList.toggle("success", !isError);
        usernameFeedback.classList.add("show");
    }

    function clearFeedback() {
        usernameFeedback.textContent = "";
        usernameFeedback.classList.remove("show", "error", "success");
    }

    usernameForm.addEventListener("submit", async event => {
        event.preventDefault();
        clearFeedback();

        const username = document.getElementById("new-username").value.trim();
        const currentPassword = document.getElementById("current-password").value;

        // Validate username
        if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
            showFeedback(
                "Username must be 3-30 characters and contain only letters, numbers, and underscores.",
                true
            );
            return;
        }

        // Validate current password
        if (!currentPassword.trim()) {
            showFeedback(
                "Enter your current password to confirm this change.",
                true
            );
            return;
        }

        const button = usernameForm.querySelector("button[type='submit']");
        button.disabled = true;

        try {
        const profile = await userApi.changeUsername({
            username,
            currentPassword
        });

        // Update cached user
        const user = sessionService.getUser() || {};
        user.username = profile.username;
        sessionService.setAuth(sessionService.getToken(), user);

        // Clear inputs
        document.getElementById("new-username").value = "";
        document.getElementById("current-password").value = "";

        // Save success message for the profile page
        sessionStorage.setItem(
            "profile-feedback",
            "Username updated successfully."
        );

        // Redirect to profile
        window.location.href = "profile.html";

        } catch (error) {
            showFeedback(
                error.message || "Unable to update your username.",
                true
            );
        } finally {
            button.disabled = false;
        }
    });
});