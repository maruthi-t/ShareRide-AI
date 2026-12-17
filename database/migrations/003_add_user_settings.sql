-- database/migrations/003_add_user_settings.sql
--
-- Adds a user_settings table so notification/privacy preferences set
-- in Profile > Settings are real, account-level data (persisted in
-- MySQL, not just localStorage on one device/browser). One row per
-- user, created on first read with sensible defaults (all on).
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/003_add_user_settings.sql

CREATE TABLE IF NOT EXISTS user_settings (
  user_id                 BIGINT UNSIGNED PRIMARY KEY,
  notify_ride_updates     TINYINT(1) NOT NULL DEFAULT 1,
  notify_safety_alerts    TINYINT(1) NOT NULL DEFAULT 1,
  notify_promotions       TINYINT(1) NOT NULL DEFAULT 1,
  share_live_location     TINYINT(1) NOT NULL DEFAULT 1,
  show_rating_to_others   TINYINT(1) NOT NULL DEFAULT 1,
  updated_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id)
    REFERENCES app_users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;
