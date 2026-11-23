document.addEventListener("DOMContentLoaded", () => {
    // Populate user profile info if logged in
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }

    if (window.sessionService) {
        const user = sessionService.getUser();
        if (user) {
            const usernameEl = document.querySelector(".user-details h2");
            const emailEl = document.querySelector(".user-details p");
            const avatarEl = document.querySelector(".profile-avatar");

            const username = user.username || user.name;
            if (usernameEl && username) {
                usernameEl.textContent = username;
            }
            if (emailEl && user.email) {
                emailEl.textContent = user.email;
            }
            if (avatarEl && username) {
                avatarEl.textContent = username.slice(0, 2).toUpperCase();
            }
        }
    }

    const logoutButton = document.querySelector(".logout-button");

    if (logoutButton) {
        logoutButton.addEventListener("click", () => {
            const confirmed = confirm("Are you sure you want to log out?");

            if (confirmed) {
                if (window.authApi) {
                    authApi.logout();
                } else if (window.sessionService) {
                    sessionService.clearAuth();
                }
                window.location.href = "../auth/login.html";
            }
        });
    }

    const nutritionGoalsLink = document.getElementById("nutritionGoalsLink");

    if (nutritionGoalsLink) {
        // Start from the saved goal, not from an unfinished earlier calculation.
        nutritionGoalsLink.addEventListener("click", () => {
            sessionStorage.removeItem("calculatedNutritionGoals");
            sessionStorage.removeItem("goalsFromCalculation");
            sessionStorage.removeItem("goalAdjustMode");
        });

        nutritionGoalApi.getGoal()
            .then((goal) => {
                if (goal) {
                    nutritionGoalsLink.href = "nutrition_goals_stage2.html";
                }
            })
            .catch((err) => {
                if (err.status === 404) {
                    nutritionGoalsLink.href = "nutrition_goals.html";
                } else {
                    console.error("Failed to check nutrition goals:", err);
                }
            });
    }
});
