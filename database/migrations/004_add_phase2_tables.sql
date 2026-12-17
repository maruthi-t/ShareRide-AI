-- database/migrations/004_add_phase2_tables.sql
--
-- Adds three tables for Phase 2 dashboard features:
--   saved_places     - passenger's quick-select addresses (Home, Work, etc.)
--   favorite_drivers  - passengers can save drivers they liked
--   driver_sessions   - tracks online/offline periods so online hours
--                       and earnings/hour can be computed from real data
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/004_add_phase2_tables.sql

CREATE TABLE IF NOT EXISTS saved_places (
  place_id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id            BIGINT UNSIGNED NOT NULL,
  label              VARCHAR(50) NOT NULL,
  formatted_address  VARCHAR(255) NOT NULL,
  latitude           DECIMAL(10,7) NOT NULL,
  longitude          DECIMAL(10,7) NOT NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_saved_places_user FOREIGN KEY (user_id)
    REFERENCES app_users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS favorite_drivers (
  favorite_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  passenger_user_id  BIGINT UNSIGNED NOT NULL,
  driver_user_id     BIGINT UNSIGNED NOT NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_favorite (passenger_user_id, driver_user_id),
  CONSTRAINT fk_fav_passenger FOREIGN KEY (passenger_user_id)
    REFERENCES app_users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_driver FOREIGN KEY (driver_user_id)
    REFERENCES app_users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS driver_sessions (
  session_id  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id   BIGINT UNSIGNED NOT NULL,
  started_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at    TIMESTAMP NULL,
  CONSTRAINT fk_driver_sessions_driver FOREIGN KEY (driver_id)
    REFERENCES drivers(driver_id) ON DELETE CASCADE
) ENGINE=InnoDB;
