package com.dath.nourish.dto.response.user;

import java.time.LocalDate;

/**
 * Response of GET/PATCH /api/users/me (UC-03). Body fields are null until the user fills them in;
 * {@code age} is derived from {@code dateOfBirth}.
 */
public record UserProfileResponse(
        Long id,
        String name,
        String username,
        String email,
        String role,
        String gender,
        LocalDate dateOfBirth,
        Integer age,
        Double heightCm,
        Double weightKg) {
}
