package com.dath.nourish.dto.request.user;

import java.time.LocalDate;

import com.dath.nourish.enums.Gender;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of PATCH /api/users/me. Omitted (null) fields stay unchanged.
 * The email address is the login name and cannot be changed here.
 */
public record UpdateProfileRequest(
        @Size(min = 1, max = 100, message = "Name must be between 1 and 100 characters.")
        @Pattern(regexp = ".*\\S.*", message = "Name must not be blank.")
        String name,

        Gender gender,

        @Past(message = "Date of birth must be in the past.")
        LocalDate dateOfBirth,

        @DecimalMin(value = "50", message = "Height must be at least 50 cm.")
        @DecimalMax(value = "250", message = "Height must not exceed 250 cm.")
        Double heightCm,

        @DecimalMin(value = "20", message = "Weight must be at least 20 kg.")
        @DecimalMax(value = "400", message = "Weight must not exceed 400 kg.")
        Double weightKg) {
}
