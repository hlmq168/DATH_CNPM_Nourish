package com.dath.nourish.controller;

import com.dath.nourish.dto.request.user.UpdatePreferenceRequest;
import com.dath.nourish.dto.response.user.PreferenceResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.PreferenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Dietary preferences", description = "Preferred foods, allergies and disliked foods")
@RestController
@RequestMapping("/api/users/me/dietary-preferences")
@PreAuthorize("hasRole('USER')")
@RequiredArgsConstructor
public class PreferenceController {

    private final PreferenceService preferenceService;

    @Operation(summary = "Get the user's preferred foods, allergies and disliked foods")
    @GetMapping
    public PreferenceResponse getPreferences(@AuthenticationPrincipal CustomUserDetails user) {
        return preferenceService.getPreferences(user.getId());
    }

    @Operation(summary = "Update preferences; a list that is sent replaces that type's list, an omitted list is unchanged")
    @PatchMapping
    public PreferenceResponse updatePreferences(@AuthenticationPrincipal CustomUserDetails user,
                                                @Valid @RequestBody UpdatePreferenceRequest request) {
        return preferenceService.updatePreferences(user.getId(), request);
    }
}