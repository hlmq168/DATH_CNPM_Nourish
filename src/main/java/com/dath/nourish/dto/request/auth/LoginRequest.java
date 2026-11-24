package com.dath.nourish.dto.request.auth;

import jakarta.validation.constraints.NotBlank;

/** The {@code email} field also accepts a username for backwards-compatible login requests. */
public record LoginRequest(
        @NotBlank String email,
        @NotBlank String password) {
}