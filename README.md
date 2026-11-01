# Nourish

A food tracking and meal planning web application. Users set nutrition goals, get recommended meal plans, log what they actually eat, and track their progress. Admins manage user accounts and the food database.

## Tech stack

Java 21, Spring Boot 4.1, Spring Security (JWT), Spring Data JPA, MySQL, springdoc (Swagger UI), and a plain HTML/CSS/JS frontend.

## Prerequisites

- JDK 21
- MySQL 8+ (with MySQL Workbench or any SQL client)

## Setup

1. Open MySQL Workbench, connect to your local server, and create the database:

   ```sql
   CREATE DATABASE nourish;
   ```

   You don't need to create any tables. The app creates them on first start.

2. Copy `.env.example` to `.env` in the project root and fill in your MySQL username and password and a `JWT_SECRET`. `.env` is ignored by Git and must never be committed.

3. Start the app from the project root:

   - Windows: `.\mvnw spring-boot:run`
   - macOS / Linux: `./mvnw spring-boot:run`

The app runs on `http://localhost:8080`. API documentation is at `http://localhost:8080/swagger-ui.html`.

## Resetting your local database

If the app fails with schema errors, or test accounts don't work, your local tables are probably out of date. Run this in Workbench and restart the app:

```sql
DROP DATABASE nourish;
CREATE DATABASE nourish;
```

This deletes all local data.

## Development accounts

`src/main/resources/data.sql` creates these test accounts on startup, all with the password `Password123`:

| Email | Role |
|---|---|
| `admin@nourish.com` | Admin |
| `user1@nourish.com` | User |
| `user2@nourish.com` | User |
| `user3@nourish.com` | User (deactivated) |