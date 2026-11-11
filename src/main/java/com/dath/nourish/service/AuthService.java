package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.auth.LoginRequest;
import com.dath.nourish.dto.request.auth.RegisterRequest;
import com.dath.nourish.dto.response.auth.LoginResponse;
import com.dath.nourish.dto.response.common.UserSummaryResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.UserRepository;
import com.dath.nourish.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final EndUserRepository endUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    @Transactional
    public UserSummaryResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ApiException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }

        User user = new User();
        user.setUserName(request.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setIsActive(true);
        userRepository.save(user);

        EndUser endUser = new EndUser();
        endUser.setUser(user);   // @MapsId copies the user's id
        if (request.gender() != null) {
            endUser.setGender(request.gender().name());
        }
        endUser.setBirthDate(request.dateOfBirth());
        endUserRepository.save(endUser);

        return toSummary(user);
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();

        // Throws AuthenticationException on a wrong password, unknown email or inactive account;
        // GlobalExceptionHandler turns all of them into the same 401.
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, request.password()));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(ErrorCode.INVALID_CREDENTIALS));

        return new LoginResponse(jwtService.generateToken(email), "Bearer", toSummary(user));
    }

    private UserSummaryResponse toSummary(User user) {
        String role = user.getAdmin() != null ? "ADMIN" : "USER";
        return new UserSummaryResponse(user.getUserId(), user.getUserName(), user.getEmail(), role);
    }
}