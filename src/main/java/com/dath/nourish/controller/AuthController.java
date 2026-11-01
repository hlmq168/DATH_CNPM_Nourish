package com.dath.nourish.controller;

import com.dath.nourish.dto.request.auth.LoginRequest;
import com.dath.nourish.dto.request.auth.RegisterRequest;
import com.dath.nourish.dto.response.auth.LoginResponse;
import com.dath.nourish.dto.response.common.UserSummaryResponse;
import com.dath.nourish.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<UserSummaryResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }
}