package com.dath.nourish.dto.request.user;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;

/** A list that is null (omitted) stays unchanged; a list that is sent replaces that type's list. */
public record UpdatePreferenceRequest(
        @Size(max = 200) List<@NotNull @Positive Long> preferredFoodIds,
        @Size(max = 200) List<@NotNull @Positive Long> allergyFoodIds,
        @Size(max = 200) List<@NotNull @Positive Long> dislikedFoodIds) {}
        