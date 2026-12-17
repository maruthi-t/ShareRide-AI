-- database/migrations/002_add_passenger_behavior_category.sql
--
-- Adds a PASSENGER_BEHAVIOR complaint category so drivers reporting an
-- issue can select "Passenger Behaviour" instead of the "Driver
-- Behaviour" option that only makes sense for passengers reporting on
-- a driver. Fresh databases created from database/schema.sql already
-- include this category and do not need this script.
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/002_add_passenger_behavior_category.sql

ALTER TABLE complaints
  MODIFY COLUMN category ENUM('SAFETY','FARE','DRIVER_BEHAVIOR','PASSENGER_BEHAVIOR','APP_ISSUE','OTHER')
  NOT NULL DEFAULT 'OTHER';
