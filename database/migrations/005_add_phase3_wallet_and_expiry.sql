-- database/migrations/005_add_phase3_wallet_and_expiry.sql
--
-- Adds:
--   driver_documents.expiry_date - lets LICENSE/INSURANCE uploads
--     record an expiry date, so "expiring soon" can be computed for
--     real instead of guessed.
--   wallet_withdrawals - a real ledger of withdrawal REQUESTS. This
--     prototype has no payment processor integration, so a withdrawal
--     row means "driver asked to cash out this amount," NOT "money
--     actually left the platform and reached a bank account." The
--     app is explicit about this distinction in its UI text.
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/005_add_phase3_wallet_and_expiry.sql

ALTER TABLE driver_documents
  ADD COLUMN IF NOT EXISTS expiry_date DATE NULL AFTER file_path;

CREATE TABLE IF NOT EXISTS wallet_withdrawals (
  withdrawal_id  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id      BIGINT UNSIGNED NOT NULL,
  amount         DECIMAL(10,2) NOT NULL,
  requested_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallet_withdrawals_driver FOREIGN KEY (driver_id)
    REFERENCES drivers(driver_id) ON DELETE CASCADE
) ENGINE=InnoDB;
