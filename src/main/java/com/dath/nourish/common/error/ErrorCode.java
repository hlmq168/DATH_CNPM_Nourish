package com.dath.nourish.common.error;

import org.springframework.http.HttpStatus;

public enum ErrorCode {
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "Request validation failed."),
    MALFORMED_REQUEST(HttpStatus.BAD_REQUEST, "Malformed or missing request body."),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "Authentication is required or the token is invalid."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid email/username or password."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "You do not have permission to perform this operation."),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Resource was not found."),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed."),
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "User was not found."),
    FOOD_NOT_FOUND(HttpStatus.NOT_FOUND, "Food was not found."),
    MEAL_PLAN_NOT_FOUND(HttpStatus.NOT_FOUND, "Meal plan was not found."),
    FOOD_RECORD_NOT_FOUND(HttpStatus.NOT_FOUND, "Food record was not found."),
    NUTRITION_GOAL_NOT_FOUND(HttpStatus.NOT_FOUND, "Nutrition goals have not been set."),
    PLANNED_MEAL_NOT_FOUND(HttpStatus.NOT_FOUND, "Planned meal was not found."),
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "Email is already registered."),
    USERNAME_ALREADY_EXISTS(HttpStatus.CONFLICT, "Username is already taken."),
    PLAN_REPLACEMENT_CONFIRMATION_REQUIRED(
            HttpStatus.CONFLICT, "Some meals in the current plan are already recorded; confirm replacing its unchecked meals."),
    PLAN_ALREADY_RECORDED(
            HttpStatus.CONFLICT, "All meals in the current plan have been recorded. Apply it on another date if needed."),
    INVALID_CURRENT_PASSWORD(HttpStatus.BAD_REQUEST, "Current password is incorrect."),
    NUTRITION_GOAL_ALREADY_EXISTS(HttpStatus.CONFLICT, "Nutrition goals already exist for this user."),
    INVALID_DATE_RANGE(HttpStatus.BAD_REQUEST, "The requested date range is invalid."),
    INVALID_NUTRITION_GOAL(HttpStatus.UNPROCESSABLE_CONTENT, "Nutrition goals are inconsistent."),
    NUTRITION_INFO_UNAVAILABLE(HttpStatus.UNPROCESSABLE_CONTENT, "Nutritional information could not be determined."),
    MEAL_PLAN_CONSTRAINT_VIOLATION(HttpStatus.UNPROCESSABLE_CONTENT, "Meal plan does not satisfy user requirements."),
    PROFILE_INCOMPLETE(HttpStatus.UNPROCESSABLE_CONTENT, "Personal information is incomplete."),
    NO_SUITABLE_FOODS(HttpStatus.UNPROCESSABLE_CONTENT, "No suitable foods are available for this meal plan."),
    CANNOT_CHANGE_OWN_STATUS(HttpStatus.BAD_REQUEST, "Administrators cannot change the status of their own account."),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong.");

    private final HttpStatus status;
    private final String message;

    ErrorCode(HttpStatus status, String message) {
        this.status = status;
        this.message = message;
    }

    public HttpStatus getStatus() { return status; }
    public String getMessage() { return message; }
}