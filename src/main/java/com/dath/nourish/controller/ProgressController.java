package com.dath.nourish.controller;

import com.dath.nourish.dto.response.progress.ProgressResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.ProgressService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@Tag(name = "Nutrition progress", description = "UC-09 Review Nutrition Progress")
@RestController
@RequestMapping("/api/nutrition/progress")
@PreAuthorize("hasRole('USER')")
@RequiredArgsConstructor
public class ProgressController {

    private final ProgressService progressService;

    @Operation(summary = "Daily intake and averages vs. the current goal (default: last 7 days, max 366 days)")
    @GetMapping
    public ProgressResponse getProgress(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return progressService.getProgress(user.getId(), from, to);
    }
}
