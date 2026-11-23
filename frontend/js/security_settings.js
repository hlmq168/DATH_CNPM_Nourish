document.addEventListener("DOMContentLoaded", () => {
    if (!sessionService.isAuthenticated()) {
        window.location.href = "../auth/login.html";
        return;
    }
});