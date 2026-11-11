package com.dath.nourish.dto.response.admin;

import java.time.LocalDate;

/** A user account as seen by an administrator (UC-10). {@code status} is ACTIVE or INACTIVE. */
public record AdminUserResponse(
        Long id,
        String name,
        String email,
        String role,
        String status,
        String gender,
        LocalDate dateOfBirth,
        Integer age,
        Double heightCm,
        Double weightKg) {
}
