package com.dath.nourish.dto.request.auth;

import java.time.LocalDate;

import com.dath.nourish.enums.Gender;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;

/** {@code gender} and {@code dateOfBirth} are optional; they are needed later to recommend goals. */
public record RegisterRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank
        @Pattern(regexp = "[A-Za-z0-9_]{3,30}",
                message = "Username must be 3-30 characters and contain only letters, numbers, and underscores.")
        String username,
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(min = 8, max = 72) String password,
        Gender gender,
        @Past(message = "Date of birth must be in the past.") LocalDate dateOfBirth) {
}
