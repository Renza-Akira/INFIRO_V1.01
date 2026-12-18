CREATE DATABASE IF NOT EXISTS gametab_os CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gametab_os;
CREATE TABLE IF NOT EXISTS users(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 username VARCHAR(30) NOT NULL UNIQUE,
 email VARCHAR(120) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 display_name VARCHAR(50) NOT NULL,
 role ENUM('user','admin') NOT NULL DEFAULT 'user',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_login_at TIMESTAMP NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS login_history(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NULL,
 success TINYINT(1) NOT NULL,
 ip_address VARCHAR(45) NOT NULL,
 user_agent VARCHAR(200) NOT NULL DEFAULT '',
 attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX(ip_address,success,attempted_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS user_settings(
 user_id INT UNSIGNED PRIMARY KEY,
 theme ENUM('dark','light') NOT NULL DEFAULT 'dark',
 wallpaper VARCHAR(20) NOT NULL DEFAULT 'dusk',
 dpi SMALLINT UNSIGNED NOT NULL DEFAULT 320,
 icon_size ENUM('small','medium','large') NOT NULL DEFAULT 'medium',
 sound_enabled TINYINT(1) NOT NULL DEFAULT 1,
 animation_enabled TINYINT(1) NOT NULL DEFAULT 1,
 language VARCHAR(5) NOT NULL DEFAULT 'id',
 clock_offset INT NULL,
 cal_theme VARCHAR(12) NOT NULL DEFAULT 'ocean',
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS user_notes(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 title VARCHAR(150) NOT NULL DEFAULT '',
 content TEXT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX(user_id,updated_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS notifications(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 type VARCHAR(30) NOT NULL DEFAULT 'system',
 title VARCHAR(100) NOT NULL,
 message VARCHAR(255) NOT NULL,
 read_at TIMESTAMP NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX(user_id,created_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS device_settings(
 id TINYINT UNSIGNED PRIMARY KEY,
 pin_hash VARCHAR(255) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS device_locks(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 device_key CHAR(64) NOT NULL UNIQUE,
 pin_hash VARCHAR(255) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS user_files(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 original_name VARCHAR(100) NOT NULL,
 stored_name CHAR(37) NOT NULL UNIQUE,
 mime_type VARCHAR(60) NOT NULL,
 file_size INT UNSIGNED NOT NULL,
 category ENUM('file','photo','music','video') NOT NULL DEFAULT 'file',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX(user_id,category,created_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS user_events(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 title VARCHAR(100) NOT NULL,
 description VARCHAR(500) NOT NULL DEFAULT '',
 start_at DATETIME NOT NULL, -- disimpan dalam UTC
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX(user_id,start_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS games(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 slug VARCHAR(40) NOT NULL UNIQUE,
 name VARCHAR(60) NOT NULL,
 genre VARCHAR(30) NOT NULL,
 description VARCHAR(255) NOT NULL,
 version VARCHAR(10) NOT NULL DEFAULT '1.0',
 status ENUM('active','prototype','disabled') NOT NULL DEFAULT 'prototype',
 owner_id INT UNSIGNED NULL,
 kind ENUM('builtin','upload') NOT NULL DEFAULT 'builtin',
 file_name CHAR(32) NULL,
 cover_name VARCHAR(40) NULL,
 size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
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
CREATE TABLE IF NOT EXISTS achievements(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 game_id INT UNSIGNED NOT NULL,
 code VARCHAR(40) NOT NULL UNIQUE,
 name VARCHAR(60) NOT NULL,
 description VARCHAR(160) NOT NULL,
 points SMALLINT UNSIGNED NOT NULL DEFAULT 10,
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS user_achievements(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 achievement_id INT UNSIGNED NOT NULL,
 unlocked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_ua(user_id,achievement_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS leaderboard_scores(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 game_id INT UNSIGNED NOT NULL,
 score INT UNSIGNED NOT NULL,
 verified_status ENUM('plausible','flagged') NOT NULL DEFAULT 'plausible',
 achieved_at DATETIME NOT NULL,
 UNIQUE KEY uq_lb(user_id,game_id),
 INDEX(game_id,score),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
INSERT IGNORE INTO achievements(game_id,code,name,description,points)
SELECT id,c,n,d,p FROM games JOIN (
 SELECT 'pq_first_coin' c,'Koin Pertama' n,'Kumpulkan 1 koin di Pixel Quest.' d,10 p UNION ALL
 SELECT 'pq_collector','Kolektor','Kumpulkan 10 koin.',30 UNION ALL
 SELECT 'pq_level2','Naik Level','Capai level 2.',20 UNION ALL
 SELECT 'pq_score_100','Seratus Poin','Capai skor 100.',20 UNION ALL
 SELECT 'pq_champion','Juara Pixel Quest','Selesaikan semua level.',50
) x WHERE games.slug='pixel-quest';
CREATE TABLE IF NOT EXISTS game_projects(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 project_name VARCHAR(60) NOT NULL,
 description VARCHAR(255) NOT NULL DEFAULT '',
 status ENUM('planning','development','released') NOT NULL DEFAULT 'planning',
 dev_notes TEXT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX(user_id,updated_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS game_project_versions(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 project_id INT UNSIGNED NOT NULL,
 version_number VARCHAR(20) NOT NULL,
 notes VARCHAR(1000) NOT NULL DEFAULT '',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_ver(project_id,version_number),
 FOREIGN KEY(project_id) REFERENCES game_projects(id) ON DELETE CASCADE
) ENGINE=InnoDB;
UPDATE games SET status='active' WHERE slug='space-defender';
INSERT IGNORE INTO achievements(game_id,code,name,description,points)
SELECT id,c,n,d,p FROM games JOIN (
 SELECT 'sd_first_kill' c,'Tembakan Pertama' n,'Hancurkan 1 musuh.' d,10 p UNION ALL
 SELECT 'sd_wave3','Gelombang 3','Capai gelombang 3.',20 UNION ALL
 SELECT 'sd_score_500','Pemburu Skor','Capai skor 500.',30 UNION ALL
 SELECT 'sd_survivor','Penyintas','Capai gelombang 5.',40
) x WHERE games.slug='space-defender';
UPDATE games SET status='active' WHERE slug IN ('dungeon-explorer','puzzle-blocks');
INSERT IGNORE INTO achievements(game_id,code,name,description,points)
SELECT id,c,n,d,p FROM games JOIN (
 SELECT 'dg_first_treasure' c,'Harta Pertama' n,'Ambil 1 harta di Dungeon Explorer.' d,10 p UNION ALL
 SELECT 'dg_slayer','Pemburu Monster','Kalahkan 3 monster.',20 UNION ALL
 SELECT 'dg_level2','Turun Lebih Dalam','Capai lantai 2.',20 UNION ALL
 SELECT 'dg_champion','Penakluk Dungeon','Selesaikan semua lantai.',50
) x WHERE games.slug='dungeon-explorer';
INSERT IGNORE INTO achievements(game_id,code,name,description,points)
SELECT id,c,n,d,p FROM games JOIN (
 SELECT 'pb_first_line' c,'Baris Pertama' n,'Hapus 1 baris di Puzzle Blocks.' d,10 p UNION ALL
 SELECT 'pb_lines10','Penghapus Handal','Hapus 10 baris/kolom.',30 UNION ALL
 SELECT 'pb_score_500','Skor 500','Capai skor 500.',30 UNION ALL
 SELECT 'pb_level5','Level 5','Capai level 5.',40 UNION ALL
 SELECT 'pb_master','Ahli Puzzle','Capai level 10.',60
) x WHERE games.slug='puzzle-blocks';
CREATE TABLE IF NOT EXISTS user_game_installs(
 user_id INT UNSIGNED NOT NULL,
 game_id INT UNSIGNED NOT NULL,
 installed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,game_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
INSERT IGNORE INTO user_game_installs(user_id,game_id) SELECT user_id,game_id FROM game_statistics;
CREATE TABLE IF NOT EXISTS user_game_storage(
 user_id INT UNSIGNED NOT NULL,
 game_id INT UNSIGNED NOT NULL,
 skey VARCHAR(128) NOT NULL,
 sval MEDIUMTEXT NOT NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,game_id,skey),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS game_shared_storage(
 game_id INT UNSIGNED NOT NULL,
 skey VARCHAR(128) NOT NULL,
 sval MEDIUMTEXT NOT NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(game_id,skey),
 FOREIGN KEY(game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS device_profiles(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 device_key CHAR(64) NOT NULL,
 user_id INT UNSIGNED NOT NULL,
 pin_hash VARCHAR(255) NOT NULL,
 fails TINYINT UNSIGNED NOT NULL DEFAULT 0,
 locked_until DATETIME NULL,
 hidden TINYINT UNSIGNED NOT NULL DEFAULT 0,
 last_used TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY dk_user(device_key,user_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
