package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.auth.LoginRequest;
import com.dath.nourish.dto.request.auth.RegisterRequest;
import com.dath.nourish.dto.response.auth.LoginResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.UserRepository;
import com.dath.nourish.security.CustomUserDetailsService;
import com.dath.nourish.security.JwtService;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private EndUserRepository endUserRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private JwtService jwtService;

    private AuthService service;

    @BeforeEach
    void setUp() {
        service = new AuthService(userRepository, endUserRepository, passwordEncoder,
                authenticationManager, jwtService);
    }

    @Test
    void registerSavesUsernameSeparatelyFromFullName() {
        when(userRepository.existsByEmail("person@example.com")).thenReturn(false);
        when(userRepository.existsByUserNameIgnoreCase("nourish_user")).thenReturn(false);
        when(passwordEncoder.encode("Password123")).thenReturn("encoded-password");

        var response = service.register(new RegisterRequest("Nourish Person", "Nourish_User",
                "PERSON@example.com", "Password123", null, null));

        assertThat(response.name()).isEqualTo("Nourish Person");
        assertThat(response.username()).isEqualTo("nourish_user");
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getUserName()).isEqualTo("nourish_user");
        assertThat(userCaptor.getValue().getEmail()).isEqualTo("person@example.com");

        ArgumentCaptor<EndUser> endUserCaptor = ArgumentCaptor.forClass(EndUser.class);
        verify(endUserRepository).save(endUserCaptor.capture());
        assertThat(endUserCaptor.getValue().getName()).isEqualTo("Nourish Person");
    }

    @Test
    void registerRejectsUsernameDuplicatesRegardlessOfCase() {
        when(userRepository.existsByEmail("person@example.com")).thenReturn(false);
        when(userRepository.existsByUserNameIgnoreCase("nourish_user")).thenReturn(true);

        assertThatThrownBy(() -> service.register(new RegisterRequest("Another Person", "Nourish_User",
                "person@example.com", "Password123", null, null)))
                .isInstanceOf(ApiException.class)
                .extracting(error -> ((ApiException) error).getErrorCode())
                .isEqualTo(ErrorCode.USERNAME_ALREADY_EXISTS);
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void loginAcceptsUsernameCaseInsensitivelyAndUsesEmailForToken() {
        User user = new User();
        user.setUserName("nourish_user");
        user.setEmail("person@example.com");
        when(userRepository.findByUserNameIgnoreCase("nourish_user")).thenReturn(Optional.of(user));
        when(jwtService.generateToken("person@example.com")).thenReturn("jwt");

        LoginResponse response = service.login(new LoginRequest("NOURISH_USER", "Password123"));

        ArgumentCaptor<Authentication> authenticationCaptor = ArgumentCaptor.forClass(Authentication.class);
        verify(authenticationManager).authenticate(authenticationCaptor.capture());
        assertThat(authenticationCaptor.getValue().getName()).isEqualTo("nourish_user");
        assertThat(response.accessToken()).isEqualTo("jwt");
        assertThat(response.user().email()).isEqualTo("person@example.com");
        verify(userRepository).findByUserNameIgnoreCase("nourish_user");
    }

    @Test
    void userDetailsServiceFindsUsernameWithoutCaseSensitivity() {
        User user = new User();
        user.setUserName("nourish_user");
        user.setEmail("person@example.com");
        user.setPasswordHash("encoded-password");
        user.setIsActive(true);
        when(userRepository.findByUserNameIgnoreCase("nourish_user")).thenReturn(Optional.of(user));

        var userDetails = new CustomUserDetailsService(userRepository).loadUserByUsername("NOURISH_USER");

        assertThat(userDetails.getUsername()).isEqualTo("person@example.com");
        verify(userRepository).findByUserNameIgnoreCase("nourish_user");
    }

    @Test
    void registerRejectsWhitespaceAndNonAsciiUsernames() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            RegisterRequest invalid = new RegisterRequest("Nourish Person", "tên user",
                    "person@example.com", "Password123", null, null);

            assertThat(validator.validate(invalid))
                    .extracting(violation -> violation.getPropertyPath().toString())
                    .contains("username");
        }
    }
}
