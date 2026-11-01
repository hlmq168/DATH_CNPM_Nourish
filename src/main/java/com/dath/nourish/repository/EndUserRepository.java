package com.dath.nourish.repository;

import com.dath.nourish.entity.EndUser;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EndUserRepository extends JpaRepository<EndUser, Long> {
    
}