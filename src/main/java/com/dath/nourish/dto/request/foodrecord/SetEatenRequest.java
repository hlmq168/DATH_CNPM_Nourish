package com.dath.nourish.dto.request.foodrecord;

import jakarta.validation.constraints.NotNull;

public record SetEatenRequest(
        @NotNull(message = "Eaten status is required.")
        Boolean eaten) {
}
