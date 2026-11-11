package com.dath.nourish.dto.request.admin;

import com.dath.nourish.enums.Status;

import jakarta.validation.constraints.NotNull;

/** Body of PATCH /api/admin/users/{userId}/status. */
public record UpdateUserStatusRequest(
        @NotNull(message = "Status is required.")
        Status status) {
}
