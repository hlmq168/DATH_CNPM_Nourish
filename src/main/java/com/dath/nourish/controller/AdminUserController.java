package com.dath.nourish.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.dath.nourish.dto.request.admin.UpdateUserStatusRequest;
import com.dath.nourish.dto.response.admin.AdminUserResponse;
import com.dath.nourish.dto.response.common.PageResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.AdminUserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;

@Tag(name = "Admin - users", description = "UC-10 Manage User Accounts")
@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
@Validated
@RequiredArgsConstructor
public class AdminUserController {

    private final AdminUserService adminUserService;

    @Operation(summary = "List user accounts, optionally filtered by name or email")
    @GetMapping
    public PageResponse<AdminUserResponse> listUsers(
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return adminUserService.listUsers(query, page, size);
    }

    @Operation(summary = "Get one user account")
    @GetMapping("/{userId}")
    public AdminUserResponse getUser(@PathVariable Long userId) {
        return adminUserService.getUser(userId);
    }

    @Operation(summary = "Activate or deactivate a user account")
    @PatchMapping("/{userId}/status")
    public AdminUserResponse updateStatus(@AuthenticationPrincipal CustomUserDetails admin,
                                          @PathVariable Long userId,
                                          @Valid @RequestBody UpdateUserStatusRequest request) {
        return adminUserService.updateStatus(admin.getId(), userId, request);
    }
}
