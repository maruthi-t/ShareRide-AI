-- database/migrations/007_add_razorpay_payment_gateway.sql
--
-- Adds real payment-gateway support to the existing `payments` table.
-- Previously payment_method only allowed simulated values - this adds
-- 'RAZORPAY' as a genuine option, plus the fields needed to create
-- and verify a real Razorpay order (order id, payment id, signature).
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/007_add_razorpay_payment_gateway.sql

ALTER TABLE payments
  MODIFY COLUMN payment_method ENUM('CASH','UPI_SIMULATED','CARD_SIMULATED','RAZORPAY')
    NOT NULL DEFAULT 'CASH';

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS gateway_order_id   VARCHAR(64)  NULL AFTER payment_method,
  ADD COLUMN IF NOT EXISTS gateway_payment_id VARCHAR(64)  NULL AFTER gateway_order_id,
  ADD COLUMN IF NOT EXISTS gateway_signature   VARCHAR(128) NULL AFTER gateway_payment_id,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;
