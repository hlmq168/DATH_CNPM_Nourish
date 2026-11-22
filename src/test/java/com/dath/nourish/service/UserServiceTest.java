package com.dath.nourish.service;

import com.dath.nourish.dto.request.user.UpdateProfileRequest;
import com.dath.nourish.dto.response.user.UserProfileResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private EndUserRepository endUserRepository;

    @Test
    void updatingFullNameDoesNotChangeLoginUsername() {
        User user = new User();
        user.setUserId(4L);
        user.setUserName("nourish_user");
        user.setEmail("person@example.com");
        EndUser endUser = new EndUser();
        endUser.setUser(user);
        endUser.setName("Old Name");
        user.setEndUser(endUser);

        when(userRepository.findById(4L)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);
        when(endUserRepository.save(endUser)).thenReturn(endUser);

        UserService service = new UserService(userRepository, endUserRepository, new UserMapper());
        UserProfileResponse response = service.updateProfile(4L,
                new UpdateProfileRequest("Nguyễn Văn A", null, null, null, null));

        assertThat(user.getUserName()).isEqualTo("nourish_user");
        assertThat(endUser.getName()).isEqualTo("Nguyễn Văn A");
        assertThat(response.name()).isEqualTo("Nguyễn Văn A");
        assertThat(response.username()).isEqualTo("nourish_user");
    }
}
