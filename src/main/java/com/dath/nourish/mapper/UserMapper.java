package com.dath.nourish.mapper;

import java.time.LocalDate;
import java.time.Period;

import org.springframework.stereotype.Component;

import com.dath.nourish.dto.response.admin.AdminUserResponse;
import com.dath.nourish.dto.response.user.UserProfileResponse;
import com.dath.nourish.entity.EndUser;
import com.dath.nourish.entity.User;
import com.dath.nourish.enums.Status;

@Component
public class UserMapper {

    public UserProfileResponse toProfile(User user) {
        EndUser endUser = user.getEndUser();
        LocalDate birthDate = endUser != null ? endUser.getBirthDate() : null;
        return new UserProfileResponse(
                user.getUserId(),
                endUser != null && endUser.getName() != null ? endUser.getName() : user.getUserName(),
                user.getUserName(),
                user.getEmail(),
                roleOf(user),
                endUser != null ? endUser.getGender() : null,
                birthDate,
                ageOf(birthDate),
                endUser != null ? endUser.getHeight() : null,
                endUser != null ? endUser.getWeight() : null);
    }

    public AdminUserResponse toAdminResponse(User user) {
        EndUser endUser = user.getEndUser();
        LocalDate birthDate = endUser != null ? endUser.getBirthDate() : null;
        return new AdminUserResponse(
                user.getUserId(),
                user.getUserName(),
                user.getEmail(),
                roleOf(user),
                Boolean.TRUE.equals(user.getIsActive()) ? Status.ACTIVE.name() : Status.INACTIVE.name(),
                endUser != null ? endUser.getGender() : null,
                birthDate,
                ageOf(birthDate),
                endUser != null ? endUser.getHeight() : null,
                endUser != null ? endUser.getWeight() : null);
    }

    public static String roleOf(User user) {
        return user.getAdmin() != null ? "ADMIN" : "USER";
    }

    /** Age in whole years today, or null when the date of birth is unknown. */
    public static Integer ageOf(LocalDate birthDate) {
        return birthDate == null ? null : Period.between(birthDate, LocalDate.now()).getYears();
    }
}
