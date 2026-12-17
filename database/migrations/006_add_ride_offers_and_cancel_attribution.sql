-- database/migrations/006_add_ride_offers_and_cancel_attribution.sql
--
-- Adds real instrumentation for driver performance metrics:
--
--   ride_offers - logs every time a specific ride was SHOWN to a
--     specific driver in their available-rides list (deduped so
--     repeated polling doesn't inflate the count). This turns
--     "acceptance rate" from a guess into: accepted rides / distinct
--     rides ever shown to this driver.
--
--   rides.cancelled_by_user_id - records WHO cancelled a ride
--     (passenger or driver), so a driver's cancellation rate only
--     counts cancellations they themselves initiated, not ones a
--     passenger made on a ride assigned to them.
--
-- This does NOT change the existing accept/decline UX - drivers still
-- browse and accept from a list exactly as before. It only adds a
-- read-side log entry and a write-side attribution column.
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/006_add_ride_offers_and_cancel_attribution.sql

CREATE TABLE IF NOT EXISTS ride_offers (
  offer_id   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id  BIGINT UNSIGNED NOT NULL,
  ride_id    BIGINT UNSIGNED NOT NULL,
  shown_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ride_offer (driver_id, ride_id),
  CONSTRAINT fk_ride_offers_driver FOREIGN KEY (driver_id) REFERENCES drivers(driver_id) ON DELETE CASCADE,
  CONSTRAINT fk_ride_offers_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE
) ENGINE=InnoDB;

ALTER TABLE rides
  ADD COLUMN IF NOT EXISTS cancelled_by_user_id BIGINT UNSIGNED NULL AFTER cancellation_reason;
