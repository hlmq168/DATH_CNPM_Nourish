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

import java.util.Locale;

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
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new ApiException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }

        String username = request.username().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByUserNameIgnoreCase(username)) {
            throw new ApiException(ErrorCode.USERNAME_ALREADY_EXISTS);
        }

        User user = new User();
        user.setUserName(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setIsActive(true);
        userRepository.save(user);

        EndUser endUser = new EndUser();
        endUser.setUser(user);   // @MapsId copies the user's id
        endUser.setName(request.name().trim());
        if (request.gender() != null) {
            endUser.setGender(request.gender().name());
        }
        endUser.setBirthDate(request.dateOfBirth());
        endUserRepository.save(endUser);
        user.setEndUser(endUser);

        return toSummary(user);
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String identifier = request.email().trim().toLowerCase(Locale.ROOT);
        boolean isEmail = identifier.contains("@");

        // Throws AuthenticationException on a wrong password, unknown identifier or inactive account;
        // GlobalExceptionHandler turns all of them into the same 401.
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(identifier, request.password()));

        User user = (isEmail
                ? userRepository.findByEmail(identifier)
                : userRepository.findByUserNameIgnoreCase(identifier))
                .orElseThrow(() -> new ApiException(ErrorCode.INVALID_CREDENTIALS));

        return new LoginResponse(jwtService.generateToken(user.getEmail()), "Bearer", toSummary(user));
    }

    private UserSummaryResponse toSummary(User user) {
        String role = user.getAdmin() != null ? "ADMIN" : "USER";
        String name = user.getEndUser() != null && user.getEndUser().getName() != null
                ? user.getEndUser().getName()
                : user.getUserName();
        return new UserSummaryResponse(user.getUserId(), name, user.getUserName(), user.getEmail(), role);
    }
}