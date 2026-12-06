package com.dath.nourish.controller;

import com.dath.nourish.dto.request.foodrecord.CreateFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.ManualFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.SetEatenRequest;
import com.dath.nourish.dto.request.foodrecord.UpdateFoodRecordRequest;
import com.dath.nourish.dto.request.foodrecord.SetEatenRequest;
import com.dath.nourish.dto.response.foodrecord.FoodRecordResponse;
import com.dath.nourish.security.CustomUserDetails;
import com.dath.nourish.service.FoodRecordService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "Food records", description = "UC-08 Track Daily Meals")
@RestController
@RequestMapping("/api/food-records")
@PreAuthorize("hasRole('USER')")
@RequiredArgsConstructor
public class FoodRecordController {

    private final FoodRecordService recordService;

    @Operation(summary = "List food records of a day (yyyy-MM-dd), or all records when no date is given")
    @GetMapping
    public List<FoodRecordResponse> getRecords(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return recordService.getRecords(user.getId(), date);
    }

    @Operation(summary = "Get one food record")
    @GetMapping("/{recordId}")
    public FoodRecordResponse getRecord(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long recordId) {
        return recordService.getRecord(user.getId(), recordId);
    }

    @Operation(summary = "Create an unchecked food record from the food database")
    @PostMapping
    public ResponseEntity<FoodRecordResponse> createRecord(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody CreateFoodRecordRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(recordService.createRecord(user.getId(), request));
    }

    @Operation(summary = "Create an unchecked record with manually entered nutrition")
    @PostMapping("/manual")
    public ResponseEntity<FoodRecordResponse> createManualRecord(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody ManualFoodRecordRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(recordService.createManualRecord(user.getId(), request));
    }

    @Operation(summary = "Update a food record; nutrition is recalculated when food or servings change")
    @PatchMapping("/{recordId}")
    public FoodRecordResponse updateRecord(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long recordId,
            @Valid @RequestBody UpdateFoodRecordRequest request) {
        return recordService.updateRecord(user.getId(), recordId, request);
    }

    @Operation(summary = "Check or uncheck a record without deleting it")
    @PatchMapping("/{recordId}/eaten")
    public FoodRecordResponse setEaten(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long recordId,
            @Valid @RequestBody SetEatenRequest request) {
        return recordService.setEaten(user.getId(), recordId, request.eaten());
    }

    @Operation(summary = "Delete a food record")
    @DeleteMapping("/{recordId}")
    public ResponseEntity<Void> deleteRecord(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long recordId) {
        recordService.deleteRecord(user.getId(), recordId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get planned meal IDs whose daily records have been deleted")
    @GetMapping("/deleted-planned-meal-ids")
    public List<Long> getDeletedPlannedMealIds(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return recordService.getDeletedPlannedMealIds(user.getId(), date);
    }
}
