package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.auth.LoginRequest;
import com.dath.nourish.dto.request.auth.RegisterRequest;
import com.dath.nourish.dto.response.auth.LoginResponse;
import com.dath.nourish.dto.response.common.UserSummaryResponse;
import com.dath.nourish.entity.Admin;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.enums.Gender;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.UserRepository;
import com.dath.nourish.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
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
    void registerNormalizesIdentityAndCreatesUserProfile() {
        LocalDate birthDate = LocalDate.of(1998, 4, 12);
        when(userRepository.existsByEmail("person@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123")).thenReturn("encoded-password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setUserId(22L);
            return user;
        });

        UserSummaryResponse response = service.register(new RegisterRequest(
                "  Nourish User  ", " Person@Example.com ", "Password123", Gender.FEMALE, birthDate));

        assertThat(response).isEqualTo(new UserSummaryResponse(
                22L, "Nourish User", "person@example.com", "USER"));

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getPasswordHash()).isEqualTo("encoded-password");
        assertThat(userCaptor.getValue().getIsActive()).isTrue();

        ArgumentCaptor<EndUser> endUserCaptor = ArgumentCaptor.forClass(EndUser.class);
        verify(endUserRepository).save(endUserCaptor.capture());
        assertThat(endUserCaptor.getValue().getUser()).isSameAs(userCaptor.getValue());
        assertThat(endUserCaptor.getValue().getGender()).isEqualTo("FEMALE");
        assertThat(endUserCaptor.getValue().getBirthDate()).isEqualTo(birthDate);
    }

    @Test
    void registerAllowsMissingOptionalProfileFields() {
        when(userRepository.existsByEmail("person@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123")).thenReturn("encoded-password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setUserId(23L);
            return user;
        });

        UserSummaryResponse response = service.register(new RegisterRequest(
                "Person", "person@example.com", "Password123", null, null));

        assertThat(response.role()).isEqualTo("USER");
        ArgumentCaptor<EndUser> endUserCaptor = ArgumentCaptor.forClass(EndUser.class);
        verify(endUserRepository).save(endUserCaptor.capture());
        assertThat(endUserCaptor.getValue().getGender()).isNull();
        assertThat(endUserCaptor.getValue().getBirthDate()).isNull();
    }

    @Test
    void registerRejectsAnExistingEmailBeforeSaving() {
        when(userRepository.existsByEmail("person@example.com")).thenReturn(true);

        assertThatThrownBy(() -> service.register(new RegisterRequest(
                "Person", " Person@Example.com ", "Password123", null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.EMAIL_ALREADY_EXISTS));

        verify(passwordEncoder, never()).encode(any());
        verify(userRepository, never()).save(any(User.class));
        verify(endUserRepository, never()).save(any(EndUser.class));
    }

    @Test
    void loginNormalizesEmailAndReturnsBearerTokenForUser() {
        User user = user(30L, "person@example.com", false);
        when(userRepository.findByEmail("person@example.com")).thenReturn(Optional.of(user));
        when(jwtService.generateToken("person@example.com")).thenReturn("jwt-token");

        LoginResponse response = service.login(new LoginRequest(" Person@Example.com ", "Password123"));

        assertThat(response.accessToken()).isEqualTo("jwt-token");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.user()).isEqualTo(new UserSummaryResponse(
                30L, "Nourish User", "person@example.com", "USER"));

        ArgumentCaptor<UsernamePasswordAuthenticationToken> authentication =
                ArgumentCaptor.forClass(UsernamePasswordAuthenticationToken.class);
        verify(authenticationManager).authenticate(authentication.capture());
        assertThat(authentication.getValue().getName()).isEqualTo("person@example.com");
        assertThat(authentication.getValue().getCredentials()).isEqualTo("Password123");
    }

    @Test
    void loginReturnsAdminRoleForAdminAccount() {
        User admin = user(31L, "admin@example.com", true);
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(admin));
        when(jwtService.generateToken("admin@example.com")).thenReturn("admin-token");

        LoginResponse response = service.login(new LoginRequest("admin@example.com", "Password123"));

        assertThat(response.user().role()).isEqualTo("ADMIN");
        assertThat(response.accessToken()).isEqualTo("admin-token");
    }

    @Test
    void loginRejectsUserMissingAfterAuthentication() {
        when(userRepository.findByEmail("person@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.login(new LoginRequest("person@example.com", "Password123")))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.INVALID_CREDENTIALS));

        verify(jwtService, never()).generateToken(any());
    }

    @Test
    void loginPropagatesAuthenticationFailureWithoutLookingUpUser() {
        when(authenticationManager.authenticate(any(Authentication.class)))
                .thenThrow(new BadCredentialsException("Invalid credentials"));

        assertThatThrownBy(() -> service.login(new LoginRequest("person@example.com", "wrong")))
                .isInstanceOf(BadCredentialsException.class);

        verify(userRepository, never()).findByEmail(any());
        verify(jwtService, never()).generateToken(any());
    }

    private static User user(Long id, String email, boolean adminRole) {
        User user = new User();
        user.setUserId(id);
        user.setUserName(adminRole ? "Nourish Admin" : "Nourish User");
        user.setEmail(email);
        user.setIsActive(true);
        if (adminRole) {
            Admin admin = new Admin();
            admin.setUser(user);
            user.setAdmin(admin);
        }
        return user;
    }
}
