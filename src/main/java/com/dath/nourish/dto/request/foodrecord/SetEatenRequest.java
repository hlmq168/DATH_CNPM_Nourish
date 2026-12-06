package com.dath.nourish.dto.request.foodrecord;

import jakarta.validation.constraints.NotNull;

/** Explicit consumption state; editing/deleting a record is a separate operation. */
public record SetEatenRequest(@NotNull Boolean eaten) {}
