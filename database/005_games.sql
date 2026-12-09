USE gametab_os;
CREATE TABLE IF NOT EXISTS games(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 slug VARCHAR(40) NOT NULL UNIQUE,
 name VARCHAR(60) NOT NULL,
 genre VARCHAR(30) NOT NULL,
 description VARCHAR(255) NOT NULL,
 version VARCHAR(10) NOT NULL DEFAULT '1.0',
 status ENUM('active','prototype','disabled') NOT NULL DEFAULT 'prototype'
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS game_saves(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 game_id INT UNSIGNED NOT NULL,
 slot_name VARCHAR(20) NOT NULL DEFAULT 'main',
 save_version INT UNSIGNED NOT NULL,
 save_data JSON NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_save(user_id,game_id,slot_name),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS game_statistics(
 user_id INT UNSIGNED NOT NULL,
 game_id INT UNSIGNED NOT NULL,
 total_play_seconds INT UNSIGNED NOT NULL DEFAULT 0,
 games_played INT UNSIGNED NOT NULL DEFAULT 0,
 best_score INT UNSIGNED NOT NULL DEFAULT 0,
 current_level INT UNSIGNED NOT NULL DEFAULT 1,
 last_played_at DATETIME NULL,
 PRIMARY KEY(user_id,game_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
INSERT IGNORE INTO games(slug,name,genre,description,status) VALUES
('pixel-quest','Pixel Quest','Adventure','Kumpulkan koin, hindari duri merah, capai pintu hijau.','active'),
('space-defender','Space Defender','Shooter','Pertahankan galaksi dari serangan musuh.','prototype'),
('dungeon-explorer','Dungeon Explorer','RPG','Jelajahi dungeon, cari kunci dan pintu.','prototype'),
('puzzle-blocks','Puzzle Blocks','Puzzle','Susun blok pada grid untuk skor tertinggi.','prototype');
