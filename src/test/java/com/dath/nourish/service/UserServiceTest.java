package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.user.UpdateProfileRequest;
import com.dath.nourish.dto.response.user.UserProfileResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.enums.Gender;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    private static final Long USER_ID = 2L;

    @Mock private UserRepository userRepository;
    @Mock private EndUserRepository endUserRepository;

    private UserService service;

    @BeforeEach
    void setUp() {
        service = new UserService(userRepository, endUserRepository, new UserMapper());
    }

    @Test
    void getProfileReturnsUserAndEndUserDetails() {
        User user = userWithEndUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));

        UserProfileResponse response = service.getProfile(USER_ID);

        assertThat(response.id()).isEqualTo(USER_ID);
        assertThat(response.name()).isEqualTo("Nourish User");
        assertThat(response.gender()).isEqualTo("FEMALE");
        assertThat(response.heightCm()).isEqualTo(165.0);
        assertThat(response.weightKg()).isEqualTo(60.0);
    }

    @Test
    void updateProfileTrimsNameAndUpdatesOnlyProvidedBodyFields() {
        User user = userWithEndUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        UserProfileResponse response = service.updateProfile(USER_ID,
                new UpdateProfileRequest("  Nourish Member  ", Gender.OTHER, null, null, 62.5));

        assertThat(user.getUserName()).isEqualTo("Nourish Member");
        assertThat(user.getEndUser().getGender()).isEqualTo("OTHER");
        assertThat(user.getEndUser().getBirthDate()).isEqualTo(LocalDate.of(1995, 5, 20));
        assertThat(user.getEndUser().getHeight()).isEqualTo(165.0);
        assertThat(user.getEndUser().getWeight()).isEqualTo(62.5);
        assertThat(response.name()).isEqualTo("Nourish Member");
        assertThat(response.gender()).isEqualTo("OTHER");
        verify(endUserRepository).save(user.getEndUser());
        verify(userRepository).save(user);
    }

    @Test
    void updateProfileWithoutBodyFieldsDoesNotSaveEndUser() {
        User user = userWithEndUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        service.updateProfile(USER_ID, new UpdateProfileRequest("Updated name", null, null, null, null));

        assertThat(user.getEndUser().getGender()).isEqualTo("FEMALE");
        assertThat(user.getEndUser().getWeight()).isEqualTo(60.0);
        verify(endUserRepository, never()).save(user.getEndUser());
    }

    @Test
    void updateProfileChangesBirthDateAndHeightWhenProvided() {
        User user = userWithEndUser();
        LocalDate newBirthDate = LocalDate.of(1998, 8, 12);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        UserProfileResponse response = service.updateProfile(USER_ID,
                new UpdateProfileRequest(null, null, newBirthDate, 172.5, null));

        assertThat(user.getEndUser().getBirthDate()).isEqualTo(newBirthDate);
        assertThat(user.getEndUser().getHeight()).isEqualTo(172.5);
        assertThat(user.getEndUser().getGender()).isEqualTo("FEMALE");
        assertThat(user.getEndUser().getWeight()).isEqualTo(60.0);
        assertThat(response.dateOfBirth()).isEqualTo(newBirthDate);
        assertThat(response.heightCm()).isEqualTo(172.5);
        verify(endUserRepository).save(user.getEndUser());
    }

    @Test
    void updateProfileAcceptsHeightAsTheOnlyBodyField() {
        User user = userWithEndUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        UserProfileResponse response = service.updateProfile(USER_ID,
                new UpdateProfileRequest(null, null, null, 172.5, null));

        assertThat(response.heightCm()).isEqualTo(172.5);
        assertThat(user.getEndUser().getGender()).isEqualTo("FEMALE");
        assertThat(user.getEndUser().getBirthDate()).isEqualTo(LocalDate.of(1995, 5, 20));
        assertThat(user.getEndUser().getWeight()).isEqualTo(60.0);
    }

    @Test
    void updateProfileAcceptsWeightAsTheOnlyBodyField() {
        User user = userWithEndUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        UserProfileResponse response = service.updateProfile(USER_ID,
                new UpdateProfileRequest(null, null, null, null, 62.5));

        assertThat(response.weightKg()).isEqualTo(62.5);
        assertThat(user.getEndUser().getGender()).isEqualTo("FEMALE");
        assertThat(user.getEndUser().getBirthDate()).isEqualTo(LocalDate.of(1995, 5, 20));
        assertThat(user.getEndUser().getHeight()).isEqualTo(165.0);
    }

    @Test
    void administratorCannotUpdateEndUserBodyFields() {
        User admin = new User();
        admin.setUserId(USER_ID);
        admin.setUserName("Administrator");
        admin.setEmail("admin@example.com");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> service.updateProfile(USER_ID,
                new UpdateProfileRequest(null, Gender.MALE, null, null, null)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FORBIDDEN));

        verify(userRepository, never()).save(admin);
        verify(endUserRepository, never()).save(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void getProfileForUnknownUserIsNotFound() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getProfile(USER_ID))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.USER_NOT_FOUND));
    }

    private static User userWithEndUser() {
        User user = new User();
        user.setUserId(USER_ID);
        user.setUserName("Nourish User");
        user.setEmail("user@example.com");

        EndUser endUser = new EndUser();
        endUser.setGender("FEMALE");
        endUser.setBirthDate(LocalDate.of(1995, 5, 20));
        endUser.setHeight(165.0);
        endUser.setWeight(60.0);
        user.setEndUser(endUser);
        return user;
    }
}
