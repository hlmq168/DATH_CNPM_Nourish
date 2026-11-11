package com.dath.nourish.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.dath.nourish.dto.request.user.UpdateProfileRequest;
import com.dath.nourish.dto.response.user.UserProfileResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@Tag(name = "User profile", description = "UC-03 Manage Personal Profile")
@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @Operation(summary = "Get the authenticated user's profile")
    @GetMapping
    public UserProfileResponse getProfile(@AuthenticationPrincipal CustomUserDetails user) {
        return userService.getProfile(user.getId());
    }

    @Operation(summary = "Update name, gender, date of birth, height or weight (omitted fields stay unchanged)")
    @PatchMapping
    public UserProfileResponse updateProfile(@AuthenticationPrincipal CustomUserDetails user,
                                             @Valid @RequestBody UpdateProfileRequest request) {
        return userService.updateProfile(user.getId(), request);
    }
}
