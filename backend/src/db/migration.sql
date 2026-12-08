CREATE TABLE IF NOT EXISTS categories (
  category_id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (category_id),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS coffee_shops (
  shop_id INT NOT NULL AUTO_INCREMENT,
  category_id INT NULL,
  district_id INT NULL,
  owner_id INT NULL,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL,
  description TEXT NULL,
  address VARCHAR(255) NOT NULL,
  phone VARCHAR(30) NULL,
  price_range ENUM('LOW','MID','HIGH') NOT NULL DEFAULT 'MID',
  opening_hours VARCHAR(120) NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  location POINT NOT NULL SRID 4326,
  image_url VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (shop_id),
  UNIQUE KEY uq_coffee_shops_slug (slug),
  KEY idx_coffee_shops_category (category_id),
  KEY idx_coffee_shops_district (district_id),
  KEY idx_coffee_shops_owner (owner_id),
  SPATIAL KEY idx_coffee_shops_location (location),
  CONSTRAINT fk_coffee_shops_category FOREIGN KEY (category_id) REFERENCES categories (category_id) ON DELETE SET NULL,
  CONSTRAINT fk_coffee_shops_district FOREIGN KEY (district_id) REFERENCES districts (district_id) ON DELETE SET NULL,
  CONSTRAINT fk_coffee_shops_owner FOREIGN KEY (owner_id) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS menus (
  menu_id INT NOT NULL AUTO_INCREMENT,
  shop_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(255) NULL,
  price DECIMAL(12,2) NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (menu_id),
  KEY idx_menus_shop (shop_id),
  CONSTRAINT fk_menus_shop FOREIGN KEY (shop_id) REFERENCES coffee_shops (shop_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reviews (
  review_id INT NOT NULL AUTO_INCREMENT,
  shop_id INT NOT NULL,
  user_id INT NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NULL,
  status ENUM('PUBLISHED','HIDDEN') NOT NULL DEFAULT 'PUBLISHED',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id),
  UNIQUE KEY uq_reviews_user_shop (user_id, shop_id),
  KEY idx_reviews_shop_status (shop_id, status),
  CONSTRAINT fk_reviews_shop FOREIGN KEY (shop_id) REFERENCES coffee_shops (shop_id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS favorites (
  user_id INT NOT NULL,
  shop_id INT NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, shop_id),
  CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_favorites_shop FOREIGN KEY (shop_id) REFERENCES coffee_shops (shop_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS promotions (
  promo_id INT NOT NULL AUTO_INCREMENT,
  shop_id INT NULL,
  title VARCHAR(120) NOT NULL,
  description TEXT NULL,
  discount_label VARCHAR(50) NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (promo_id),
  KEY idx_promotions_dates (is_active, starts_at, ends_at),
  CONSTRAINT fk_promotions_shop FOREIGN KEY (shop_id) REFERENCES coffee_shops (shop_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
