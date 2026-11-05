
document.addEventListener("DOMContentLoaded", () => {
    const logoutButton = document.querySelector(".logout-button");

    if (logoutButton) {
        logoutButton.addEventListener("click", () => {
            const confirmed = confirm("Are you sure you want to log out?");

            if (confirmed) {
                // Connect this to your authentication logout flow.
                console.log("Logout requested.");
            }
        });
    }
});
