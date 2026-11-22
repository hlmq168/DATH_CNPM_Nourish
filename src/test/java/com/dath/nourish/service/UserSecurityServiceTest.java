package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.user.ChangePasswordRequest;
import com.dath.nourish.dto.request.user.ChangeUsernameRequest;
import com.dath.nourish.entity.User;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserSecurityServiceTest {

    private static final Long USER_ID = 7L;

    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;

    private UserSecurityService service;
    private User user;

    @BeforeEach
    void setUp() {
        service = new UserSecurityService(userRepository, passwordEncoder, new UserMapper());
        user = new User();
        user.setUserId(USER_ID);
        user.setUserName("old_username");
        user.setEmail("person@example.com");
        user.setPasswordHash("current-hash");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
    }

    @Test
    void changeUsernameValidatesCurrentPasswordAndStoresCanonicalUsername() {
        when(passwordEncoder.matches("CurrentPassword123", "current-hash")).thenReturn(true);
        when(userRepository.existsByUserNameIgnoreCaseAndUserIdNot("new_user", USER_ID)).thenReturn(false);
        when(userRepository.save(user)).thenReturn(user);

        var profile = service.changeUsername(USER_ID,
                new ChangeUsernameRequest("New_User", "CurrentPassword123"));

        assertThat(user.getUserName()).isEqualTo("new_user");
        assertThat(profile.username()).isEqualTo("new_user");
    }

    @Test
    void changeUsernameRejectsDuplicates() {
        when(passwordEncoder.matches("CurrentPassword123", "current-hash")).thenReturn(true);
        when(userRepository.existsByUserNameIgnoreCaseAndUserIdNot("taken", USER_ID)).thenReturn(true);

        assertThatThrownBy(() -> service.changeUsername(USER_ID,
                new ChangeUsernameRequest("taken", "CurrentPassword123")))
                .isInstanceOf(ApiException.class)
                .extracting(error -> ((ApiException) error).getErrorCode())
                .isEqualTo(ErrorCode.USERNAME_ALREADY_EXISTS);
        verify(userRepository, never()).save(user);
    }

    @Test
    void changePasswordStoresOnlyTheEncodedNewPassword() {
        when(passwordEncoder.matches("CurrentPassword123", "current-hash")).thenReturn(true);
        when(passwordEncoder.encode("NewPassword123")).thenReturn("new-hash");
        when(userRepository.save(user)).thenReturn(user);

        service.changePassword(USER_ID,
                new ChangePasswordRequest("CurrentPassword123", "NewPassword123"));

        assertThat(user.getPasswordHash()).isEqualTo("new-hash");
        verify(passwordEncoder).encode("NewPassword123");
    }

    @Test
    void securityChangesRejectAnIncorrectCurrentPassword() {
        when(passwordEncoder.matches("incorrect", "current-hash")).thenReturn(false);

        assertThatThrownBy(() -> service.changePassword(USER_ID,
                new ChangePasswordRequest("incorrect", "NewPassword123")))
                .isInstanceOf(ApiException.class)
                .extracting(error -> ((ApiException) error).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_CURRENT_PASSWORD);
        verify(userRepository, never()).save(user);
    }
}
