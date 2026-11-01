package com.dath.nourish.common.error;

import org.springframework.http.HttpStatus;

public enum ErrorCode {
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "Request validation failed."),
    MALFORMED_REQUEST(HttpStatus.BAD_REQUEST, "Malformed or missing request body."),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "Authentication is required or the token is invalid."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid email or password."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "You do not have permission to perform this operation."),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Resource was not found."),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed."),
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "User was not found."),
    FOOD_NOT_FOUND(HttpStatus.NOT_FOUND, "Food was not found."),
    MEAL_PLAN_NOT_FOUND(HttpStatus.NOT_FOUND, "Meal plan was not found."),
    FOOD_RECORD_NOT_FOUND(HttpStatus.NOT_FOUND, "Food record was not found."),
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "Email is already registered."),
    NUTRITION_GOAL_ALREADY_EXISTS(HttpStatus.CONFLICT, "Nutrition goals already exist for this user."),
    MEAL_PLAN_CONSTRAINT_VIOLATION(HttpStatus.UNPROCESSABLE_CONTENT, "Meal plan does not satisfy user requirements."),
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