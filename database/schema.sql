mysql>
mysql> USE shareride_ai;
Database changed
mysql> CREATE TABLE app_users (
    ->   user_id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   full_name         VARCHAR(120)  NOT NULL,
    ->   email             VARCHAR(150)  NOT NULL,
    ->   phone             VARCHAR(20)   NOT NULL,
    ->   password_hash     VARCHAR(255)  NOT NULL,
    ->   role              ENUM('PASSENGER','DRIVER','ADMIN') NOT NULL,
    ->   preferred_language ENUM('en','kn','hi','te','ta','ml') NOT NULL DEFAULT 'en',
    ->   is_email_verified TINYINT(1) NOT NULL DEFAULT 0,
    ->   is_active         TINYINT(1) NOT NULL DEFAULT 1,
    ->   created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    ->   UNIQUE KEY uq_users_email (email),
    ->   UNIQUE KEY uq_users_phone (phone),
    ->   INDEX idx_users_role (role)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected, 2 warnings (0.07 sec)

mysql> desc app_users;
+--------------------+-------------------------------------+------+-----+-------------------+-----------------------------------------------+
| Field              | Type                                | Null | Key | Default           | Extra                                         |
+--------------------+-------------------------------------+------+-----+-------------------+-----------------------------------------------+
| user_id            | bigint unsigned                     | NO   | PRI | NULL              | auto_increment                                |
| full_name          | varchar(120)                        | NO   |     | NULL              |                                               |
| email              | varchar(150)                        | NO   | UNI | NULL              |                                               |
| phone              | varchar(20)                         | NO   | UNI | NULL              |                                               |
| password_hash      | varchar(255)                        | NO   |     | NULL              |                                               |
| role               | enum('PASSENGER','DRIVER','ADMIN')  | NO   | MUL | NULL              |                                               |
| preferred_language | enum('en','kn','hi','te','ta','ml') | NO   |     | en                |                                               |
| is_email_verified  | tinyint(1)                          | NO   |     | 0                 |                                               |
| is_active          | tinyint(1)                          | NO   |     | 1                 |                                               |
| created_at         | timestamp                           | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED                             |
| updated_at         | timestamp                           | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED on update CURRENT_TIMESTAMP |
+--------------------+-------------------------------------+------+-----+-------------------+-----------------------------------------------+
11 rows in set (0.01 sec)

mysql> CREATE TABLE passengers (
    ->   passenger_id      BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   home_address      VARCHAR(255) NULL,
    ->   emergency_contact_name  VARCHAR(120) NULL,
    ->   emergency_contact_phone VARCHAR(20)  NULL,
    ->   created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   UNIQUE KEY uq_passengers_user (user_id),
    ->   CONSTRAINT fk_passengers_user FOREIGN KEY (user_id)
    ->     REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.05 sec)

mysql> desc passengers;
+-------------------------+-----------------+------+-----+-------------------+-------------------+
| Field                   | Type            | Null | Key | Default           | Extra             |
+-------------------------+-----------------+------+-----+-------------------+-------------------+
| passenger_id            | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| user_id                 | bigint unsigned | NO   | UNI | NULL              |                   |
| home_address            | varchar(255)    | YES  |     | NULL              |                   |
| emergency_contact_name  | varchar(120)    | YES  |     | NULL              |                   |
| emergency_contact_phone | varchar(20)     | YES  |     | NULL              |                   |
| created_at              | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------------------+-----------------+------+-----+-------------------+-------------------+
6 rows in set (0.01 sec)

mysql> CREATE TABLE drivers (
    ->   driver_id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   license_number    VARCHAR(50)  NOT NULL,
    ->   license_expiry    DATE NULL,
    ->   verification_status ENUM('PENDING','UNDER_REVIEW','VERIFIED','REJECTED') NOT NULL DEFAULT 'PENDING',
    ->   is_online         TINYINT(1) NOT NULL DEFAULT 0,
    ->   current_lat       DECIMAL(10,7) NULL,
    ->   current_lng       DECIMAL(10,7) NULL,
    ->   average_rating    DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    ->   total_rides       INT UNSIGNED NOT NULL DEFAULT 0,
    ->   created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   UNIQUE KEY uq_drivers_user (user_id),
    ->   UNIQUE KEY uq_drivers_license (license_number),
    ->   CONSTRAINT fk_drivers_user FOREIGN KEY (user_id)
    ->     REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected, 1 warning (0.07 sec)

mysql> desc drivers;
+---------------------+------------------------------------------------------+------+-----+-------------------+-------------------+
| Field               | Type                                                 | Null | Key | Default           | Extra             |
+---------------------+------------------------------------------------------+------+-----+-------------------+-------------------+
| driver_id           | bigint unsigned                                      | NO   | PRI | NULL              | auto_increment    |
| user_id             | bigint unsigned                                      | NO   | UNI | NULL              |                   |
| license_number      | varchar(50)                                          | NO   | UNI | NULL              |                   |
| license_expiry      | date                                                 | YES  |     | NULL              |                   |
| verification_status | enum('PENDING','UNDER_REVIEW','VERIFIED','REJECTED') | NO   |     | PENDING           |                   |
| is_online           | tinyint(1)                                           | NO   |     | 0                 |                   |
| current_lat         | decimal(10,7)                                        | YES  |     | NULL              |                   |
| current_lng         | decimal(10,7)                                        | YES  |     | NULL              |                   |
| average_rating      | decimal(3,2)                                         | NO   |     | 0.00              |                   |
| total_rides         | int unsigned                                         | NO   |     | 0                 |                   |
| created_at          | timestamp                                            | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+---------------------+------------------------------------------------------+------+-----+-------------------+-------------------+
11 rows in set (0.00 sec)

mysql> CREATE TABLE vehicles (
    ->   vehicle_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   driver_id         BIGINT UNSIGNED NOT NULL,
    ->   vehicle_type      ENUM('BIKE','AUTO','CAR','SUV') NOT NULL,
    ->   vehicle_model     VARCHAR(100) NOT NULL,
    ->   vehicle_number    VARCHAR(20)  NOT NULL,
    ->   seat_capacity     TINYINT UNSIGNED NOT NULL DEFAULT 4,
    ->   created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   UNIQUE KEY uq_vehicle_number (vehicle_number),
    ->   CONSTRAINT fk_vehicles_driver FOREIGN KEY (driver_id)
    ->     REFERENCES drivers(driver_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.10 sec)

mysql> desc vehicles;
+----------------+---------------------------------+------+-----+-------------------+-------------------+
| Field          | Type                            | Null | Key | Default           | Extra             |
+----------------+---------------------------------+------+-----+-------------------+-------------------+
| vehicle_id     | bigint unsigned                 | NO   | PRI | NULL              | auto_increment    |
| driver_id      | bigint unsigned                 | NO   | MUL | NULL              |                   |
| vehicle_type   | enum('BIKE','AUTO','CAR','SUV') | NO   |     | NULL              |                   |
| vehicle_model  | varchar(100)                    | NO   |     | NULL              |                   |
| vehicle_number | varchar(20)                     | NO   | UNI | NULL              |                   |
| seat_capacity  | tinyint unsigned                | NO   |     | 4                 |                   |
| created_at     | timestamp                       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+----------------+---------------------------------+------+-----+-------------------+-------------------+
7 rows in set (0.00 sec)

CREATE TABLE driver_documents (
  document_id       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id         BIGINT UNSIGNED NOT NULL,
  document_type     ENUM('LICENSE','RC_BOOK','INSURANCE','ID_PROOF','PHOTO') NOT NULL,
  file_path         VARCHAR(255) NOT NULL,
  status            ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  uploaded_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at       TIMESTAMP NULL,
  CONSTRAINT fk_docs_driver FOREIGN KEY (driver_id)
    REFERENCES drivers(driver_id) ON DELETE CASCADE,
  -- One row per document type per driver: re-uploading a type
  -- replaces/updates the existing row instead of creating a duplicate.
  CONSTRAINT uq_driver_document_type UNIQUE (driver_id, document_type)
) ENGINE=InnoDB;

mysql> desc driver_documents;
+---------------+----------------------------------------------------------+------+-----+-------------------+-------------------+
| Field         | Type                                                     | Null | Key | Default           | Extra             |
+---------------+----------------------------------------------------------+------+-----+-------------------+-------------------+
| document_id   | bigint unsigned                                          | NO   | PRI | NULL              | auto_increment    |
| driver_id     | bigint unsigned                                          | NO   | MUL | NULL              |                   |
| document_type | enum('LICENSE','RC_BOOK','INSURANCE','ID_PROOF','PHOTO') | NO   |     | NULL              |                   |
| file_path     | varchar(255)                                             | NO   |     | NULL              |                   |
| status        | enum('PENDING','APPROVED','REJECTED')                    | NO   |     | PENDING           |                   |
| uploaded_at   | timestamp                                                | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
| reviewed_at   | timestamp                                                | YES  |     | NULL              |                   |
+---------------+----------------------------------------------------------+------+-----+-------------------+-------------------+
7 rows in set (0.01 sec)

mysql> CREATE TABLE locations (
    ->   location_id       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   latitude           DECIMAL(10,7) NOT NULL,
    ->   longitude          DECIMAL(10,7) NOT NULL,
    ->   formatted_address  VARCHAR(255) NOT NULL,
    ->   place_id           VARCHAR(150) NULL,
    ->   created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   INDEX idx_locations_lat_lng (latitude, longitude)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.09 sec)

mysql> desc  locations;
+-------------------+-----------------+------+-----+-------------------+-------------------+
| Field             | Type            | Null | Key | Default           | Extra             |
+-------------------+-----------------+------+-----+-------------------+-------------------+
| location_id       | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| latitude          | decimal(10,7)   | NO   | MUL | NULL              |                   |
| longitude         | decimal(10,7)   | NO   |     | NULL              |                   |
| formatted_address | varchar(255)    | NO   |     | NULL              |                   |
| place_id          | varchar(150)    | YES  |     | NULL              |                   |
| created_at        | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------------+-----------------+------+-----+-------------------+-------------------+
6 rows in set (0.01 sec)

mysql> CREATE TABLE rides (
    ->   ride_id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   passenger_id      BIGINT UNSIGNED NOT NULL,
    ->   driver_id         BIGINT UNSIGNED NULL,
    ->   vehicle_id        BIGINT UNSIGNED NULL,
    ->   pickup_location_id      BIGINT UNSIGNED NOT NULL,
    ->   destination_location_id BIGINT UNSIGNED NOT NULL,
    ->   ride_type         ENUM('NORMAL','SHARED') NOT NULL DEFAULT 'NORMAL',
    ->   status            ENUM('REQUESTED','MATCHING','MATCH_FOUND','DRIVER_ASSIGNED',
    ->                           'DRIVER_ARRIVING','DRIVER_ARRIVED','RIDE_STARTED',
    ->                           'RIDE_COMPLETED','CANCELLED') NOT NULL DEFAULT 'REQUESTED',
    ->   distance_km       DECIMAL(6,2) NULL,
    ->   duration_minutes  INT UNSIGNED NULL,
    ->   requested_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   started_at        TIMESTAMP NULL,
    ->   completed_at      TIMESTAMP NULL,
    ->   cancelled_at      TIMESTAMP NULL,
    ->   cancellation_reason VARCHAR(255) NULL,
    ->   CONSTRAINT fk_rides_passenger FOREIGN KEY (passenger_id)
    ->     REFERENCES passengers(passenger_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_rides_driver FOREIGN KEY (driver_id)
    ->     REFERENCES drivers(driver_id) ON DELETE SET NULL,
    ->   CONSTRAINT fk_rides_vehicle FOREIGN KEY (vehicle_id)
    ->     REFERENCES vehicles(vehicle_id) ON DELETE SET NULL,
    ->   CONSTRAINT fk_rides_pickup FOREIGN KEY (pickup_location_id)
    ->     REFERENCES locations(location_id),
    ->   CONSTRAINT fk_rides_destination FOREIGN KEY (destination_location_id)
    ->     REFERENCES locations(location_id),
    ->   INDEX idx_rides_status (status),
    ->   INDEX idx_rides_requested_at (requested_at)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.11 sec)

mysql> desc rides;
+-------------------------+---------------------------------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| Field                   | Type                                                                                                                                        | Null | Key | Default           | Extra             |
+-------------------------+---------------------------------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| ride_id                 | bigint unsigned                                                                                                                             | NO   | PRI | NULL              | auto_increment    |
| passenger_id            | bigint unsigned                                                                                                                             | NO   | MUL | NULL              |                   |
| driver_id               | bigint unsigned                                                                                                                             | YES  | MUL | NULL              |                   |
| vehicle_id              | bigint unsigned                                                                                                                             | YES  | MUL | NULL              |                   |
| pickup_location_id      | bigint unsigned                                                                                                                             | NO   | MUL | NULL              |                   |
| destination_location_id | bigint unsigned                                                                                                                             | NO   | MUL | NULL              |                   |
| ride_type               | enum('NORMAL','SHARED')                                                                                                                     | NO   |     | NORMAL            |                   |
| status                  | enum('REQUESTED','MATCHING','MATCH_FOUND','DRIVER_ASSIGNED','DRIVER_ARRIVING','DRIVER_ARRIVED','RIDE_STARTED','RIDE_COMPLETED','CANCELLED') | NO   | MUL | REQUESTED         |                   |
| distance_km             | decimal(6,2)                                                                                                                                | YES  |     | NULL              |                   |
| duration_minutes        | int unsigned                                                                                                                                | YES  |     | NULL              |                   |
| requested_at            | timestamp                                                                                                                                   | NO   | MUL | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
| started_at              | timestamp                                                                                                                                   | YES  |     | NULL              |                   |
| completed_at            | timestamp                                                                                                                                   | YES  |     | NULL              |                   |
| cancelled_at            | timestamp                                                                                                                                   | YES  |     | NULL              |                   |
| cancellation_reason     | varchar(255)                                                                                                                                | YES  |     | NULL              |                   |
+-------------------------+---------------------------------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
15 rows in set (0.01 sec)

mysql> CREATE TABLE ride_passengers (
    ->   ride_passenger_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   ride_id           BIGINT UNSIGNED NOT NULL,
    ->   passenger_id      BIGINT UNSIGNED NOT NULL,
    ->   pickup_status     ENUM('WAITING','PICKED_UP','DROPPED') NOT NULL DEFAULT 'WAITING',
    ->   joined_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   UNIQUE KEY uq_ride_passenger (ride_id, passenger_id),
    ->   CONSTRAINT fk_rp_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_rp_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(passenger_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.07 sec)

mysql> desc ride_passengers;
+-------------------+---------------------------------------+------+-----+-------------------+-------------------+
| Field             | Type                                  | Null | Key | Default           | Extra             |
+-------------------+---------------------------------------+------+-----+-------------------+-------------------+
| ride_passenger_id | bigint unsigned                       | NO   | PRI | NULL              | auto_increment    |
| ride_id           | bigint unsigned                       | NO   | MUL | NULL              |                   |
| passenger_id      | bigint unsigned                       | NO   | MUL | NULL              |                   |
| pickup_status     | enum('WAITING','PICKED_UP','DROPPED') | NO   |     | WAITING           |                   |
| joined_at         | timestamp                             | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------------+---------------------------------------+------+-----+-------------------+-------------------+
5 rows in set (0.00 sec)

mysql> CREATE TABLE ride_matches (
    ->   match_id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   ride_id_a         BIGINT UNSIGNED NOT NULL,
    ->   ride_id_b         BIGINT UNSIGNED NOT NULL,
    ->   match_score        DECIMAL(5,2) NOT NULL,
    ->   pickup_compatibility    DECIMAL(5,2) NOT NULL,
    ->   route_overlap           DECIMAL(5,2) NOT NULL,
    ->   time_compatibility      DECIMAL(5,2) NOT NULL,
    ->   destination_similarity  DECIMAL(5,2) NOT NULL,
    ->   detour_compatibility    DECIMAL(5,2) NOT NULL,
    ->   ai_explanation     TEXT NULL,
    ->   model_version       VARCHAR(30) NOT NULL DEFAULT 'v1',
    ->   created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_match_ride_a FOREIGN KEY (ride_id_a) REFERENCES rides(ride_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_match_ride_b FOREIGN KEY (ride_id_b) REFERENCES rides(ride_id) ON DELETE CASCADE,
    ->   INDEX idx_match_score (match_score)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.07 sec)

mysql> desc ride_matches;
+------------------------+-----------------+------+-----+-------------------+-------------------+
| Field                  | Type            | Null | Key | Default           | Extra             |
+------------------------+-----------------+------+-----+-------------------+-------------------+
| match_id               | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| ride_id_a              | bigint unsigned | NO   | MUL | NULL              |                   |
| ride_id_b              | bigint unsigned | NO   | MUL | NULL              |                   |
| match_score            | decimal(5,2)    | NO   | MUL | NULL              |                   |
| pickup_compatibility   | decimal(5,2)    | NO   |     | NULL              |                   |
| route_overlap          | decimal(5,2)    | NO   |     | NULL              |                   |
| time_compatibility     | decimal(5,2)    | NO   |     | NULL              |                   |
| destination_similarity | decimal(5,2)    | NO   |     | NULL              |                   |
| detour_compatibility   | decimal(5,2)    | NO   |     | NULL              |                   |
| ai_explanation         | text            | YES  |     | NULL              |                   |
| model_version          | varchar(30)     | NO   |     | v1                |                   |
| created_at             | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+------------------------+-----------------+------+-----+-------------------+-------------------+
12 rows in set (0.00 sec)

mysql> CREATE TABLE fare_calculations (
    ->   fare_id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   ride_id           BIGINT UNSIGNED NOT NULL,
    ->   base_fare          DECIMAL(8,2) NOT NULL,
    ->   distance_fare       DECIMAL(8,2) NOT NULL,
    ->   time_fare           DECIMAL(8,2) NOT NULL,
    ->   normal_estimated_fare DECIMAL(8,2) NOT NULL,
    ->   shared_estimated_fare DECIMAL(8,2) NULL,
    ->   estimated_saving      DECIMAL(8,2) NULL,
    ->   final_fare             DECIMAL(8,2) NULL,
    ->   is_academic_estimate   TINYINT(1) NOT NULL DEFAULT 1,
    ->   created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_fare_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected, 1 warning (0.06 sec)

mysql> desc fare_calculations;
+-----------------------+-----------------+------+-----+-------------------+-------------------+
| Field                 | Type            | Null | Key | Default           | Extra             |
+-----------------------+-----------------+------+-----+-------------------+-------------------+
| fare_id               | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| ride_id               | bigint unsigned | NO   | MUL | NULL              |                   |
| base_fare             | decimal(8,2)    | NO   |     | NULL              |                   |
| distance_fare         | decimal(8,2)    | NO   |     | NULL              |                   |
| time_fare             | decimal(8,2)    | NO   |     | NULL              |                   |
| normal_estimated_fare | decimal(8,2)    | NO   |     | NULL              |                   |
| shared_estimated_fare | decimal(8,2)    | YES  |     | NULL              |                   |
| estimated_saving      | decimal(8,2)    | YES  |     | NULL              |                   |
| final_fare            | decimal(8,2)    | YES  |     | NULL              |                   |
| is_academic_estimate  | tinyint(1)      | NO   |     | 1                 |                   |
| created_at            | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-----------------------+-----------------+------+-----+-------------------+-------------------+
11 rows in set (0.00 sec)

mysql> CREATE TABLE payments (
    ->   payment_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   ride_id           BIGINT UNSIGNED NOT NULL,
    ->   passenger_id      BIGINT UNSIGNED NOT NULL,
    ->   amount             DECIMAL(8,2) NOT NULL,
    ->   payment_method      ENUM('CASH','UPI_SIMULATED','CARD_SIMULATED') NOT NULL DEFAULT 'CASH',
    ->   status               ENUM('PENDING','SUCCESS','FAILED','REFUNDED') NOT NULL DEFAULT 'PENDING',
    ->   failed_attempts        TINYINT UNSIGNED NOT NULL DEFAULT 0,
    ->   created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_payment_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_payment_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(passenger_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.10 sec)

mysql> desc payments;
+-----------------+-----------------------------------------------+------+-----+-------------------+-------------------+
| Field           | Type                                          | Null | Key | Default           | Extra             |
+-----------------+-----------------------------------------------+------+-----+-------------------+-------------------+
| payment_id      | bigint unsigned                               | NO   | PRI | NULL              | auto_increment    |
| ride_id         | bigint unsigned                               | NO   | MUL | NULL              |                   |
| passenger_id    | bigint unsigned                               | NO   | MUL | NULL              |                   |
| amount          | decimal(8,2)                                  | NO   |     | NULL              |                   |
| payment_method  | enum('CASH','UPI_SIMULATED','CARD_SIMULATED') | NO   |     | CASH              |                   |
| status          | enum('PENDING','SUCCESS','FAILED','REFUNDED') | NO   |     | PENDING           |                   |
| failed_attempts | tinyint unsigned                              | NO   |     | 0                 |                   |
| created_at      | timestamp                                     | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-----------------+-----------------------------------------------+------+-----+-------------------+-------------------+
8 rows in set (0.01 sec)

mysql> CREATE TABLE ratings (
    ->   rating_id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   ride_id           BIGINT UNSIGNED NOT NULL,
    ->   rated_by_user_id   BIGINT UNSIGNED NOT NULL,
    ->   rated_user_id       BIGINT UNSIGNED NOT NULL,
    ->   stars                TINYINT UNSIGNED NOT NULL,
    ->   created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CHECK (stars BETWEEN 1 AND 5),
    ->   UNIQUE KEY uq_rating_once (ride_id, rated_by_user_id, rated_user_id),
    ->   CONSTRAINT fk_rating_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_rating_by FOREIGN KEY (rated_by_user_id) REFERENCES app_users(user_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_rating_of FOREIGN KEY (rated_user_id) REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.06 sec)

mysql> desc ratings;
+------------------+------------------+------+-----+-------------------+-------------------+
| Field            | Type             | Null | Key | Default           | Extra             |
+------------------+------------------+------+-----+-------------------+-------------------+
| rating_id        | bigint unsigned  | NO   | PRI | NULL              | auto_increment    |
| ride_id          | bigint unsigned  | NO   | MUL | NULL              |                   |
| rated_by_user_id | bigint unsigned  | NO   | MUL | NULL              |                   |
| rated_user_id    | bigint unsigned  | NO   | MUL | NULL              |                   |
| stars            | tinyint unsigned | NO   |     | NULL              |                   |
| created_at       | timestamp        | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+------------------+------------------+------+-----+-------------------+-------------------+
6 rows in set (0.00 sec)

mysql> CREATE TABLE reviews (
    ->   review_id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   rating_id         BIGINT UNSIGNED NOT NULL,
    ->   review_text        TEXT NULL,
    ->   created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_review_rating FOREIGN KEY (rating_id) REFERENCES ratings(rating_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.05 sec)

mysql> desc reviews;
+-------------+-----------------+------+-----+-------------------+-------------------+
| Field       | Type            | Null | Key | Default           | Extra             |
+-------------+-----------------+------+-----+-------------------+-------------------+
| review_id   | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| rating_id   | bigint unsigned | NO   | MUL | NULL              |                   |
| review_text | text            | YES  |     | NULL              |                   |
| created_at  | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------+-----------------+------+-----+-------------------+-------------------+
4 rows in set (0.01 sec)

mysql> CREATE TABLE notifications (
    ->   notification_id   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   type               ENUM('MATCH_FOUND','DRIVER_ACCEPTED','DRIVER_ARRIVING','RIDE_STARTED',
    ->                            'RIDE_COMPLETED','SCHEDULED_REMINDER','SAVING_SUMMARY','SYSTEM') NOT NULL,
    ->   title               VARCHAR(150) NOT NULL,
    ->   message              TEXT NOT NULL,
    ->   is_read               TINYINT(1) NOT NULL DEFAULT 0,
    ->   created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE,
    ->   INDEX idx_notif_user_read (user_id, is_read)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected, 1 warning (0.10 sec)

mysql> desc notifications;
+-----------------+----------------------------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| Field           | Type                                                                                                                                   | Null | Key | Default           | Extra             |
+-----------------+----------------------------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| notification_id | bigint unsigned                                                                                                                        | NO   | PRI | NULL              | auto_increment    |
| user_id         | bigint unsigned                                                                                                                        | NO   | MUL | NULL              |                   |
| type            | enum('MATCH_FOUND','DRIVER_ACCEPTED','DRIVER_ARRIVING','RIDE_STARTED','RIDE_COMPLETED','SCHEDULED_REMINDER','SAVING_SUMMARY','SYSTEM') | NO   |     | NULL              |                   |
| title           | varchar(150)                                                                                                                           | NO   |     | NULL              |                   |
| message         | text                                                                                                                                   | NO   |     | NULL              |                   |
| is_read         | tinyint(1)                                                                                                                             | NO   |     | 0                 |                   |
| created_at      | timestamp                                                                                                                              | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-----------------+----------------------------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
7 rows in set (0.00 sec)

mysql> CREATE TABLE emergency_contacts (
    ->   contact_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   contact_name        VARCHAR(120) NOT NULL,
    ->   contact_phone         VARCHAR(20) NOT NULL,
    ->   relationship            VARCHAR(50) NULL,
    ->   created_at                TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_ec_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.10 sec)

mysql> desc emergency_contacts;
+---------------+-----------------+------+-----+-------------------+-------------------+
| Field         | Type            | Null | Key | Default           | Extra             |
+---------------+-----------------+------+-----+-------------------+-------------------+
| contact_id    | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| user_id       | bigint unsigned | NO   | MUL | NULL              |                   |
| contact_name  | varchar(120)    | NO   |     | NULL              |                   |
| contact_phone | varchar(20)     | NO   |     | NULL              |                   |
| relationship  | varchar(50)     | YES  |     | NULL              |                   |
| created_at    | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+---------------+-----------------+------+-----+-------------------+-------------------+
6 rows in set (0.00 sec)

mysql> CREATE TABLE sos_alerts (
    ->   sos_id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   ride_id           BIGINT UNSIGNED NULL,
    ->   triggered_by_user_id BIGINT UNSIGNED NOT NULL,
    ->   latitude            DECIMAL(10,7) NULL,
    ->   longitude              DECIMAL(10,7) NULL,
    ->   status                   ENUM('OPEN','ACKNOWLEDGED','RESOLVED') NOT NULL DEFAULT 'OPEN',
    ->   created_at                 TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   resolved_at                  TIMESTAMP NULL,
    ->   CONSTRAINT fk_sos_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE SET NULL,
    ->   CONSTRAINT fk_sos_user FOREIGN KEY (triggered_by_user_id) REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.07 sec)

mysql> desc sos_alerts;
+----------------------+----------------------------------------+------+-----+-------------------+-------------------+
| Field                | Type                                   | Null | Key | Default           | Extra             |
+----------------------+----------------------------------------+------+-----+-------------------+-------------------+
| sos_id               | bigint unsigned                        | NO   | PRI | NULL              | auto_increment    |
| ride_id              | bigint unsigned                        | YES  | MUL | NULL              |                   |
| triggered_by_user_id | bigint unsigned                        | NO   | MUL | NULL              |                   |
| latitude             | decimal(10,7)                          | YES  |     | NULL              |                   |
| longitude            | decimal(10,7)                          | YES  |     | NULL              |                   |
| status               | enum('OPEN','ACKNOWLEDGED','RESOLVED') | NO   |     | OPEN              |                   |
| created_at           | timestamp                              | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
| resolved_at          | timestamp                              | YES  |     | NULL              |                   |
+----------------------+----------------------------------------+------+-----+-------------------+-------------------+
8 rows in set (0.01 sec)

mysql> CREATE TABLE contact_messages (
    ->   message_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   name                VARCHAR(120) NOT NULL,
    ->   email                  VARCHAR(150) NOT NULL,
    ->   subject                  VARCHAR(150) NULL,
    ->   message                    TEXT NOT NULL,
    ->   created_at                   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.08 sec)

mysql> desc contact_messages;
+------------+-----------------+------+-----+-------------------+-------------------+
| Field      | Type            | Null | Key | Default           | Extra             |
+------------+-----------------+------+-----+-------------------+-------------------+
| message_id | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| name       | varchar(120)    | NO   |     | NULL              |                   |
| email      | varchar(150)    | NO   |     | NULL              |                   |
| subject    | varchar(150)    | YES  |     | NULL              |                   |
| message    | text            | NO   |     | NULL              |                   |
| created_at | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+------------+-----------------+------+-----+-------------------+-------------------+
6 rows in set (0.01 sec)

mysql> CREATE TABLE complaints (
    ->   complaint_id      BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   ride_id           BIGINT UNSIGNED NULL,
    ->   category            ENUM('SAFETY','FARE','DRIVER_BEHAVIOR','PASSENGER_BEHAVIOR','APP_ISSUE','OTHER') NOT NULL DEFAULT 'OTHER',
    ->   description            TEXT NOT NULL,
    ->   status                    ENUM('OPEN','IN_PROGRESS','RESOLVED') NOT NULL DEFAULT 'OPEN',
    ->   created_at                  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_complaint_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_complaint_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE SET NULL
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.07 sec)

mysql> desc complaints;
+--------------+-------------------------------------------------------------+------+-----+-------------------+-------------------+
| Field        | Type                                                        | Null | Key | Default           | Extra             |
+--------------+-------------------------------------------------------------+------+-----+-------------------+-------------------+
| complaint_id | bigint unsigned                                             | NO   | PRI | NULL              | auto_increment    |
| user_id      | bigint unsigned                                             | NO   | MUL | NULL              |                   |
| ride_id      | bigint unsigned                                             | YES  | MUL | NULL              |                   |
| category     | enum('SAFETY','FARE','DRIVER_BEHAVIOR','APP_ISSUE','OTHER') | NO   |     | OTHER             |                   |
| description  | text                                                        | NO   |     | NULL              |                   |
| status       | enum('OPEN','IN_PROGRESS','RESOLVED')                       | NO   |     | OPEN              |                   |
| created_at   | timestamp                                                   | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+--------------+-------------------------------------------------------------+------+-----+-------------------+-------------------+
7 rows in set (0.00 sec)

mysql> CREATE TABLE chatbot_messages (
    ->   message_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NULL,
    ->   session_id          VARCHAR(100) NOT NULL,
    ->   sender                ENUM('USER','BOT') NOT NULL,
    ->   message_text            TEXT NOT NULL,
    ->   language                   ENUM('en','kn','hi','te','ta','ml') NOT NULL DEFAULT 'en',
    ->   created_at                   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_chat_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE SET NULL,
    ->   INDEX idx_chat_session (session_id)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.10 sec)

mysql> desc chatbot_messages;
+--------------+-------------------------------------+------+-----+-------------------+-------------------+
| Field        | Type                                | Null | Key | Default           | Extra             |
+--------------+-------------------------------------+------+-----+-------------------+-------------------+
| message_id   | bigint unsigned                     | NO   | PRI | NULL              | auto_increment    |
| user_id      | bigint unsigned                     | YES  | MUL | NULL              |                   |
| session_id   | varchar(100)                        | NO   | MUL | NULL              |                   |
| sender       | enum('USER','BOT')                  | NO   |     | NULL              |                   |
| message_text | text                                | NO   |     | NULL              |                   |
| language     | enum('en','kn','hi','te','ta','ml') | NO   |     | en                |                   |
| created_at   | timestamp                           | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+--------------+-------------------------------------+------+-----+-------------------+-------------------+
7 rows in set (0.01 sec)

mysql> CREATE TABLE scheduled_rides (
    ->   scheduled_id      BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   passenger_id      BIGINT UNSIGNED NOT NULL,
    ->   pickup_location_id      BIGINT UNSIGNED NOT NULL,
    ->   destination_location_id BIGINT UNSIGNED NOT NULL,
    ->   vehicle_type              ENUM('BIKE','AUTO','CAR','SUV') NOT NULL,
    ->   ride_type                    ENUM('NORMAL','SHARED') NOT NULL DEFAULT 'NORMAL',
    ->   scheduled_date                  DATE NOT NULL,
    ->   scheduled_time                     TIME NOT NULL,
    ->   status                                ENUM('PENDING','CONFIRMED','CONVERTED_TO_RIDE','CANCELLED') NOT NULL DEFAULT 'PENDING',
    ->   created_at                              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_sched_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(passenger_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_sched_pickup FOREIGN KEY (pickup_location_id) REFERENCES locations(location_id),
    ->   CONSTRAINT fk_sched_destination FOREIGN KEY (destination_location_id) REFERENCES locations(location_id)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.06 sec)

mysql> desc scheduled_rides;
+-------------------------+-------------------------------------------------------------+------+-----+-------------------+-------------------+
| Field                   | Type                                                        | Null | Key | Default           | Extra             |
+-------------------------+-------------------------------------------------------------+------+-----+-------------------+-------------------+
| scheduled_id            | bigint unsigned                                             | NO   | PRI | NULL              | auto_increment    |
| passenger_id            | bigint unsigned                                             | NO   | MUL | NULL              |                   |
| pickup_location_id      | bigint unsigned                                             | NO   | MUL | NULL              |                   |
| destination_location_id | bigint unsigned                                             | NO   | MUL | NULL              |                   |
| vehicle_type            | enum('BIKE','AUTO','CAR','SUV')                             | NO   |     | NULL              |                   |
| ride_type               | enum('NORMAL','SHARED')                                     | NO   |     | NORMAL            |                   |
| scheduled_date          | date                                                        | NO   |     | NULL              |                   |
| scheduled_time          | time                                                        | NO   |     | NULL              |                   |
| status                  | enum('PENDING','CONFIRMED','CONVERTED_TO_RIDE','CANCELLED') | NO   |     | PENDING           |                   |
| created_at              | timestamp                                                   | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------------------+-------------------------------------------------------------+------+-----+-------------------+-------------------+
10 rows in set (0.01 sec)

mysql> CREATE TABLE ai_predictions (
    ->   prediction_id     BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   model_name           VARCHAR(60) NOT NULL,
    ->   reference_type          VARCHAR(40) NOT NULL,
    ->   reference_id                BIGINT UNSIGNED NOT NULL,
    ->   input_features                  JSON NOT NULL,
    ->   output_result                      JSON NOT NULL,
    ->   model_version                         VARCHAR(30) NOT NULL DEFAULT 'v1',
    ->   created_at                               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   INDEX idx_pred_reference (reference_type, reference_id)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.06 sec)

mysql> desc ai_predictions;
+----------------+-----------------+------+-----+-------------------+-------------------+
| Field          | Type            | Null | Key | Default           | Extra             |
+----------------+-----------------+------+-----+-------------------+-------------------+
| prediction_id  | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| model_name     | varchar(60)     | NO   |     | NULL              |                   |
| reference_type | varchar(40)     | NO   | MUL | NULL              |                   |
| reference_id   | bigint unsigned | NO   |     | NULL              |                   |
| input_features | json            | NO   |     | NULL              |                   |
| output_result  | json            | NO   |     | NULL              |                   |
| model_version  | varchar(30)     | NO   |     | v1                |                   |
| created_at     | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+----------------+-----------------+------+-----+-------------------+-------------------+
8 rows in set (0.01 sec)

mysql> CREATE TABLE demand_predictions (
    ->   demand_id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   zone_name           VARCHAR(120) NOT NULL,
    ->   latitude               DECIMAL(10,7) NOT NULL,
    ->   longitude                 DECIMAL(10,7) NOT NULL,
    ->   prediction_date              DATE NOT NULL,
    ->   prediction_hour                  TINYINT UNSIGNED NOT NULL,
    ->   demand_level                        ENUM('LOW','MEDIUM','HIGH') NOT NULL,
    ->   predicted_request_count                INT UNSIGNED NOT NULL,
    ->   recommended_time_window                   VARCHAR(50) NULL,
    ->   created_at                                   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   INDEX idx_demand_zone_date (zone_name, prediction_date, prediction_hour)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.04 sec)

mysql> desc demand_predictions;
+-------------------------+-----------------------------+------+-----+-------------------+-------------------+
| Field                   | Type                        | Null | Key | Default           | Extra             |
+-------------------------+-----------------------------+------+-----+-------------------+-------------------+
| demand_id               | bigint unsigned             | NO   | PRI | NULL              | auto_increment    |
| zone_name               | varchar(120)                | NO   | MUL | NULL              |                   |
| latitude                | decimal(10,7)               | NO   |     | NULL              |                   |
| longitude               | decimal(10,7)               | NO   |     | NULL              |                   |
| prediction_date         | date                        | NO   |     | NULL              |                   |
| prediction_hour         | tinyint unsigned            | NO   |     | NULL              |                   |
| demand_level            | enum('LOW','MEDIUM','HIGH') | NO   |     | NULL              |                   |
| predicted_request_count | int unsigned                | NO   |     | NULL              |                   |
| recommended_time_window | varchar(50)                 | YES  |     | NULL              |                   |
| created_at              | timestamp                   | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------------------+-----------------------------+------+-----+-------------------+-------------------+
10 rows in set (0.01 sec)

mysql> CREATE TABLE fraud_alerts (
    ->   alert_id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   alert_type           ENUM('EXCESSIVE_CANCELLATIONS','UNUSUAL_FREQUENCY','ABNORMAL_FARE',
    ->                              'REPEATED_FAILED_PAYMENT','SUSPICIOUS_BEHAVIOR') NOT NULL,
    ->   result                  ENUM('NORMAL','POSSIBLE_ANOMALY') NOT NULL DEFAULT 'POSSIBLE_ANOMALY',
    ->   details                     JSON NULL,
    ->   reviewed_by_admin_id            BIGINT UNSIGNED NULL,
    ->   status                             ENUM('PENDING_REVIEW','REVIEWED','DISMISSED') NOT NULL DEFAULT 'PENDING_REVIEW',
    ->   created_at                            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_fraud_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE,
    ->   CONSTRAINT fk_fraud_admin FOREIGN KEY (reviewed_by_admin_id) REFERENCES app_users(user_id) ON DELETE SET NULL
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.06 sec)

mysql> desc fraud_alerts;
+----------------------+---------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| Field                | Type                                                                                                                | Null | Key | Default           | Extra             |
+----------------------+---------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| alert_id             | bigint unsigned                                                                                                     | NO   | PRI | NULL              | auto_increment    |
| user_id              | bigint unsigned                                                                                                     | NO   | MUL | NULL              |                   |
| alert_type           | enum('EXCESSIVE_CANCELLATIONS','UNUSUAL_FREQUENCY','ABNORMAL_FARE','REPEATED_FAILED_PAYMENT','SUSPICIOUS_BEHAVIOR') | NO   |     | NULL              |                   |
| result               | enum('NORMAL','POSSIBLE_ANOMALY')                                                                                   | NO   |     | POSSIBLE_ANOMALY  |                   |
| details              | json                                                                                                                | YES  |     | NULL              |                   |
| reviewed_by_admin_id | bigint unsigned                                                                                                     | YES  | MUL | NULL              |                   |
| status               | enum('PENDING_REVIEW','REVIEWED','DISMISSED')                                                                       | NO   |     | PENDING_REVIEW    |                   |
| created_at           | timestamp                                                                                                           | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+----------------------+---------------------------------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
8 rows in set (0.00 sec)

mysql> CREATE TABLE otp_codes (
    ->   otp_id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NULL,
    ->   email                VARCHAR(150) NOT NULL,
    ->   otp_hash                VARCHAR(255) NOT NULL,
    ->   purpose                    ENUM('PASSENGER_REGISTRATION','DRIVER_REGISTRATION',
    ->                                    'FORGOT_PASSWORD','EMAIL_VERIFICATION') NOT NULL,
    ->   attempts_made                  TINYINT UNSIGNED NOT NULL DEFAULT 0,
    ->   max_attempts                       TINYINT UNSIGNED NOT NULL DEFAULT 5,
    ->   expires_at                            TIMESTAMP NOT NULL,
    ->   is_used                                  TINYINT(1) NOT NULL DEFAULT 0,
    ->   created_at                                  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE,
    ->   INDEX idx_otp_email_purpose (email, purpose)
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected, 1 warning (0.06 sec)

mysql> desc otp_codes;
+---------------+---------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| Field         | Type                                                                                        | Null | Key | Default           | Extra             |
+---------------+---------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
| otp_id        | bigint unsigned                                                                             | NO   | PRI | NULL              | auto_increment    |
| user_id       | bigint unsigned                                                                             | YES  | MUL | NULL              |                   |
| email         | varchar(150)                                                                                | NO   | MUL | NULL              |                   |
| otp_hash      | varchar(255)                                                                                | NO   |     | NULL              |                   |
| purpose       | enum('PASSENGER_REGISTRATION','DRIVER_REGISTRATION','FORGOT_PASSWORD','EMAIL_VERIFICATION') | NO   |     | NULL              |                   |
| attempts_made | tinyint unsigned                                                                            | NO   |     | 0                 |                   |
| max_attempts  | tinyint unsigned                                                                            | NO   |     | 5                 |                   |
| expires_at    | timestamp                                                                                   | NO   |     | NULL              |                   |
| is_used       | tinyint(1)                                                                                  | NO   |     | 0                 |                   |
| created_at    | timestamp                                                                                   | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+---------------+---------------------------------------------------------------------------------------------+------+-----+-------------------+-------------------+
10 rows in set (0.00 sec)

mysql> CREATE TABLE password_reset_tokens (
    ->   token_id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ->   user_id           BIGINT UNSIGNED NOT NULL,
    ->   token_hash           VARCHAR(255) NOT NULL,
    ->   expires_at               TIMESTAMP NOT NULL,
    ->   is_used                     TINYINT(1) NOT NULL DEFAULT 0,
    ->   created_at                     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected, 1 warning (0.05 sec)

mysql> desc password_reset_tokens;
+------------+-----------------+------+-----+-------------------+-------------------+
| Field      | Type            | Null | Key | Default           | Extra             |
+------------+-----------------+------+-----+-------------------+-------------------+
| token_id   | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| user_id    | bigint unsigned | NO   | MUL | NULL              |                   |
| token_hash | varchar(255)    | NO   |     | NULL              |                   |
| expires_at | timestamp       | NO   |     | NULL              |                   |
| is_used    | tinyint(1)      | NO   |     | 0                 |                   |
| created_at | timestamp       | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+------------+-----------------+------+-----+-------------------+-------------------+
6 rows in set (0.00 sec)

-- Added later - see database/migrations/003_add_user_settings.sql for
-- the actual runnable statement. One row per user, created lazily on
-- first read of GET /api/settings with all preferences defaulting on.
mysql> CREATE TABLE user_settings (
    ->   user_id                 BIGINT UNSIGNED PRIMARY KEY,
    ->   notify_ride_updates     TINYINT(1) NOT NULL DEFAULT 1,
    ->   notify_safety_alerts    TINYINT(1) NOT NULL DEFAULT 1,
    ->   notify_promotions       TINYINT(1) NOT NULL DEFAULT 1,
    ->   share_live_location     TINYINT(1) NOT NULL DEFAULT 1,
    ->   show_rating_to_others   TINYINT(1) NOT NULL DEFAULT 1,
    ->   updated_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    ->   CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id) REFERENCES app_users(user_id) ON DELETE CASCADE
    -> ) ENGINE=InnoDB;
Query OK, 0 rows affected (0.05 sec)

mysql>

















localhost:3000/admin-setup

run project path ml-service
ps c:users\Maruthi T\Shareride-AI> cd ml-service --- enter
 ps c:users\Maruthi T\Shareride-AI\ml-service>py -3.11 -m venv venv---enter
 ps c:users\Maruthi T\Shareride-AI\ml-service> venv\Scripts\activate---enter
 ps c:users\Maruthi T\Shareride-AI\ml-service> pip install -r requirements.txt---enter
 ps c:users\Maruthi T\Shareride-AI\ml-service> python app.py ---enter

for backend:
c:users\Maruthi T\Shareride-AI>cd backend--enter
c:users\Maruthi T\Shareride-AI\backend> npm run dev---enter

for frontend:
c:users\Maruthi T\Shareride-AI>cd frontend---enter  
c:users\Maruthi T\Shareride-AI> npm run dev---enter










































localhost:3000/admin-setup
