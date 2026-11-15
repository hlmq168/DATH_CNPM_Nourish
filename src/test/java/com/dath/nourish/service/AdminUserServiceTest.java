package com.dath.nourish.service;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.admin.UpdateUserStatusRequest;
import com.dath.nourish.dto.response.admin.AdminUserResponse;
import com.dath.nourish.dto.response.common.PageResponse;
import com.dath.nourish.entity.User;
import com.dath.nourish.enums.Status;
import com.dath.nourish.mapper.UserMapper;
import com.dath.nourish.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    private static final Long ADMIN_ID = 1L;
    private static final Long USER_ID = 2L;

    @Mock private UserRepository userRepository;

    private AdminUserService service;

    @BeforeEach
    void setUp() {
        service = new AdminUserService(userRepository, new UserMapper());
    }

    @Test
    void listUsersWithoutQueryMapsResultsAndSortsById() {
        when(userRepository.findAll(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(user()), PageRequest.of(1, 5), 6));

        PageResponse<AdminUserResponse> response = service.listUsers(null, 1, 5);

        assertThat(response.items()).extracting(AdminUserResponse::id).containsExactly(USER_ID);
        assertThat(response.items().get(0).name()).isEqualTo("Nourish User");
        assertThat(response.page()).isEqualTo(1);
        assertThat(response.size()).isEqualTo(5);
        assertThat(response.totalElements()).isEqualTo(6);
        assertThat(response.totalPages()).isEqualTo(2);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(userRepository).findAll(pageable.capture());
        assertThat(pageable.getValue().getSort().getOrderFor("userId").getDirection())
                .isEqualTo(Sort.Direction.ASC);
        verify(userRepository, never()).findByUserNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
                anyString(), anyString(), any(Pageable.class));
    }

    @Test
    void listUsersWithBlankQueryUsesUnfilteredRepository() {
        when(userRepository.findAll(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        PageResponse<AdminUserResponse> response = service.listUsers("   ", 0, 10);

        assertThat(response.items()).isEmpty();
        verify(userRepository).findAll(any(Pageable.class));
        verify(userRepository, never()).findByUserNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
                anyString(), anyString(), any(Pageable.class));
    }

    @Test
    void listUsersTrimsQueryForNameAndEmailSearch() {
        when(userRepository.findByUserNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
                eq("nourish"), eq("nourish"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(user())));

        PageResponse<AdminUserResponse> response = service.listUsers("  nourish  ", 0, 10);

        assertThat(response.items()).extracting(AdminUserResponse::email)
                .containsExactly("user@example.com");
        verify(userRepository).findByUserNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
                eq("nourish"), eq("nourish"), any(Pageable.class));
        verify(userRepository, never()).findAll(any(Pageable.class));
    }

    @Test
    void getUserMapsExistingUser() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user()));

        AdminUserResponse response = service.getUser(USER_ID);

        assertThat(response.id()).isEqualTo(USER_ID);
        assertThat(response.name()).isEqualTo("Nourish User");
        assertThat(response.role()).isEqualTo("USER");
        assertThat(response.status()).isEqualTo("ACTIVE");
    }

    @Test
    void updateStatusActivatesAnotherUser() {
        User user = user();
        user.setIsActive(false);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        AdminUserResponse response = service.updateStatus(
                ADMIN_ID, USER_ID, new UpdateUserStatusRequest(Status.ACTIVE));

        assertThat(user.getIsActive()).isTrue();
        assertThat(response.status()).isEqualTo("ACTIVE");
        verify(userRepository).save(user);
    }

    @Test
    void updateStatusDeactivatesAnotherUser() {
        User user = user();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        AdminUserResponse response = service.updateStatus(
                ADMIN_ID, USER_ID, new UpdateUserStatusRequest(Status.INACTIVE));

        assertThat(user.getIsActive()).isFalse();
        assertThat(response.status()).isEqualTo("INACTIVE");
        verify(userRepository).save(user);
    }

    @Test
    void administratorCannotChangeOwnStatus() {
        assertThatThrownBy(() -> service.updateStatus(
                ADMIN_ID, ADMIN_ID, new UpdateUserStatusRequest(Status.INACTIVE)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CANNOT_CHANGE_OWN_STATUS));

        verify(userRepository, never()).findById(any());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void getUnknownUserIsNotFound() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getUser(USER_ID))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.USER_NOT_FOUND));
    }

    @Test
    void updateStatusForUnknownUserIsNotFound() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updateStatus(
                ADMIN_ID, USER_ID, new UpdateUserStatusRequest(Status.INACTIVE)))
                .isInstanceOfSatisfying(ApiException.class, ex ->
                        assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.USER_NOT_FOUND));

        verify(userRepository, never()).save(any(User.class));
    }

    private static User user() {
        User user = new User();
        user.setUserId(USER_ID);
        user.setUserName("Nourish User");
        user.setEmail("user@example.com");
        user.setIsActive(true);
        return user;
    }
}
