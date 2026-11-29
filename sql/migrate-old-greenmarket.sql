-- OPTIONAL migration for users who already ran the OLD GreenMarket sql/schema.sql.
-- Back up your database first. Run this file only for the old schema, not for a fresh database.
USE greenmarket;

ALTER TABLE users
  ADD COLUMN primary_role ENUM('buyer','seller','student','instructor','admin') NOT NULL DEFAULT 'buyer',
  ADD COLUMN status ENUM('active','suspended','pending') NOT NULL DEFAULT 'active',
  ADD COLUMN email_verified_at DATETIME NULL;

UPDATE users SET primary_role = role;

CREATE TABLE IF NOT EXISTS user_roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  role ENUM('buyer','seller','student','instructor','admin') NOT NULL,
  status ENUM('pending','active','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_role (user_id, role),
  CONSTRAINT fk_user_roles_user_old FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO user_roles (user_id, role, status)
SELECT id, 'buyer', 'active' FROM users;
INSERT IGNORE INTO user_roles (user_id, role, status)
SELECT id, role, 'active' FROM users;

ALTER TABLE categories
  ADD COLUMN kind ENUM('product','service','course','all') NOT NULL DEFAULT 'all';

INSERT IGNORE INTO categories (slug,name,kind) VALUES
('ebooks','Ebooks','product'),('ai-prompts','AI Prompts','product'),
('templates','Templates','product'),('software','Software','product'),
('graphics','Graphics & UI Kits','product'),('web-development','Web Development','service'),
('design','Design Services','service'),('digital-marketing','Digital Marketing','service'),
('programming-courses','Programming Courses','course'),('design-courses','Design Courses','course'),
('digital-services','Digital Services','service');

ALTER TABLE products
  MODIFY status ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'USD',
  ADD COLUMN preview_video_url VARCHAR(500) NULL,
  ADD COLUMN protected_file_key VARCHAR(500) NULL,
  ADD COLUMN admin_note VARCHAR(1000) NULL,
  ADD COLUMN reviewed_by INT NULL,
  ADD COLUMN reviewed_at DATETIME NULL,
  ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE services
  ADD COLUMN category_id INT NULL,
  ADD COLUMN description TEXT NULL,
  ADD COLUMN status ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'approved',
  ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE services SET category_id = (SELECT id FROM categories WHERE slug='digital-services' LIMIT 1)
WHERE category_id IS NULL;

ALTER TABLE service_tiers
  ADD COLUMN delivery_days SMALLINT UNSIGNED NOT NULL DEFAULT 3;

ALTER TABLE orders
  ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'USD',
  MODIFY status ENUM('pending','paid','processing','completed','cancelled','refunded') NOT NULL DEFAULT 'pending';

ALTER TABLE order_items
  ADD COLUMN course_id BIGINT UNSIGNED NULL,
  ADD COLUMN seller_id BIGINT UNSIGNED NULL,
  ADD COLUMN item_title VARCHAR(200) NOT NULL DEFAULT 'Digital item';

ALTER TABLE reviews
  ADD COLUMN service_id BIGINT UNSIGNED NULL,
  ADD COLUMN course_id BIGINT UNSIGNED NULL;

-- Course/LMS, payments, messages, notifications and download tables are created by sql/schema.sql.
