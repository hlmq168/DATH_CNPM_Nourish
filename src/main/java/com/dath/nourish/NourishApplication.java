package com.dath.nourish;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class NourishApplication {

	public static void main(String[] args) {
		SpringApplication.run(NourishApplication.class, args);
	}

}
