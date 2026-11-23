package com.dath.nourish.common.exception;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** HTTP error contracts consumed by the frontend; no database or Spring context. */
class GlobalExceptionHandlerTest {
    private GlobalExceptionHandler handler;

    @BeforeEach void setUp() { handler = new GlobalExceptionHandler(); }

    @Test void unknownRecordIs404Not500() {
        var req = req("/api/food-records/404");
        var response = handler.handleApi(new ApiException(ErrorCode.FOOD_RECORD_NOT_FOUND), req);
        assertThat(response.getStatusCode().value()).isEqualTo(404);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().code()).isEqualTo("FOOD_RECORD_NOT_FOUND");
        assertThat(response.getBody().path()).isEqualTo("/api/food-records/404");
    }

    @Test void requestValidationReturnsFieldDetails() {
        var details = List.of(new ValidationErrorDetail("servings", "Must be greater than zero"));
        var response = handler.handleApi(new ApiException(ErrorCode.VALIDATION_ERROR, details),
                req("/api/food-records"));
        assertThat(response.getStatusCode().value()).isEqualTo(400);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().code()).isEqualTo("VALIDATION_ERROR");
        assertThat(response.getBody().details()).hasSize(1);
        assertThat(response.getBody().details().get(0)).isEqualTo(details.get(0));
    }

    @Test void allergyConstraintReturns422InsteadOfSilentSave() {
        var response = handler.handleApi(new ApiException(ErrorCode.MEAL_PLAN_CONSTRAINT_VIOLATION),
                req("/api/meal-plans"));
        assertThat(response.getStatusCode().value()).isEqualTo(422);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().code()).isEqualTo("MEAL_PLAN_CONSTRAINT_VIOLATION");
    }

    @Test void unauthenticatedRequestUsesConsistent401() {
        var response = handler.handleAuthentication(req("/api/food-records"));
        assertThat(response.getStatusCode().value()).isEqualTo(401);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().code()).isEqualTo("INVALID_CREDENTIALS");
    }

    @Test void forbiddenRequestReturns403() {
        var response = handler.handleForbidden(req("/api/admin/foods"));
        assertThat(response.getStatusCode().value()).isEqualTo(403);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().code()).isEqualTo("FORBIDDEN");
    }

    private static MockHttpServletRequest req(String path) {
        return new MockHttpServletRequest("GET", path);
    }
}
