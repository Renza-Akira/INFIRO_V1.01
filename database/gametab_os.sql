-- ============================================================
-- INFIRO / GameTab OS - database lengkap (struktur + data dummy)
-- Cara pakai: buat database kosong (phpMyAdmin / panel hosting),
-- pilih database itu, lalu Import file ini.
-- Hanya berisi data dummy (akun & contoh catatan), BUKAN data pribadi.
-- Akun dummy: lihat readme.md
-- ============================================================

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `achievements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `achievements` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `game_id` int(10) unsigned NOT NULL,
  `code` varchar(40) NOT NULL,
  `name` varchar(60) NOT NULL,
  `description` varchar(160) NOT NULL,
  `points` smallint(5) unsigned NOT NULL DEFAULT 10,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `game_id` (`game_id`),
  CONSTRAINT `achievements_ibfk_1` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `achievements` DISABLE KEYS */;
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (1,1,'pq_first_coin','Koin Pertama','Kumpulkan 1 koin di Pixel Quest.',10);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (2,1,'pq_collector','Kolektor','Kumpulkan 10 koin.',30);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (3,1,'pq_level2','Naik Level','Capai level 2.',20);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (4,1,'pq_score_100','Seratus Poin','Capai skor 100.',20);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (5,1,'pq_champion','Juara Pixel Quest','Selesaikan semua level.',50);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (8,2,'sd_first_kill','Tembakan Pertama','Hancurkan 1 musuh.',10);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (9,2,'sd_wave3','Gelombang 3','Capai gelombang 3.',20);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (10,2,'sd_score_500','Pemburu Skor','Capai skor 500.',30);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (11,2,'sd_survivor','Penyintas','Capai gelombang 5.',40);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (15,3,'dg_first_treasure','Harta Pertama','Ambil 1 harta di Dungeon Explorer.',10);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (16,3,'dg_slayer','Pemburu Monster','Kalahkan 3 monster.',20);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (17,3,'dg_level2','Turun Lebih Dalam','Capai lantai 2.',20);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (18,3,'dg_champion','Penakluk Dungeon','Selesaikan semua lantai.',50);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (22,4,'pb_first_line','Baris Pertama','Hapus 1 baris di Puzzle Blocks.',10);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (23,4,'pb_lines10','Penghapus Handal','Hapus 10 baris/kolom.',30);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (24,4,'pb_score_500','Skor 500','Capai skor 500.',30);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (25,4,'pb_level5','Level 5','Capai level 5.',40);
INSERT INTO `achievements` (`id`, `game_id`, `code`, `name`, `description`, `points`) VALUES (26,4,'pb_master','Ahli Puzzle','Capai level 10.',60);
/*!40000 ALTER TABLE `achievements` ENABLE KEYS */;
DROP TABLE IF EXISTS `app_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `game_id` int(10) unsigned DEFAULT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `action` varchar(40) NOT NULL,
  `detail` varchar(255) NOT NULL DEFAULT '',
  `ip` varchar(45) NOT NULL DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `k_game` (`game_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `app_audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `app_audit_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `app_databases`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_databases` (
  `game_id` int(10) unsigned NOT NULL,
  `db_name` varchar(64) NOT NULL,
  `db_user` varchar(32) NOT NULL,
  `db_pass` varchar(64) NOT NULL,
  `dev_user` varchar(30) NOT NULL,
  `dev_pass_hash` varchar(255) NOT NULL,
  `fails` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `locked_until` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `rt_ver` tinyint(3) unsigned NOT NULL DEFAULT 1,
  PRIMARY KEY (`game_id`),
  CONSTRAINT `app_databases_ibfk_1` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `app_databases` DISABLE KEYS */;
/*!40000 ALTER TABLE `app_databases` ENABLE KEYS */;
DROP TABLE IF EXISTS `app_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_sessions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `game_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `started_at` datetime NOT NULL,
  `last_seen` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `k_game_seen` (`game_id`,`last_seen`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `app_sessions_ibfk_1` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE,
  CONSTRAINT `app_sessions_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `app_sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `app_sessions` ENABLE KEYS */;
DROP TABLE IF EXISTS `app_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_versions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `game_id` int(10) unsigned NOT NULL,
  `version` varchar(10) NOT NULL,
  `version_code` int(10) unsigned NOT NULL,
  `notes` varchar(300) NOT NULL DEFAULT '',
  `size_bytes` int(10) unsigned NOT NULL DEFAULT 0,
  `status` enum('live','pending','rejected','old') NOT NULL DEFAULT 'live',
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ver` (`game_id`,`version_code`),
  CONSTRAINT `app_versions_ibfk_1` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `app_versions` DISABLE KEYS */;
/*!40000 ALTER TABLE `app_versions` ENABLE KEYS */;
DROP TABLE IF EXISTS `device_locks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `device_locks` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `device_key` char(64) NOT NULL,
  `pin_hash` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `device_key` (`device_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `device_locks` DISABLE KEYS */;
/*!40000 ALTER TABLE `device_locks` ENABLE KEYS */;
DROP TABLE IF EXISTS `device_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `device_profiles` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `device_key` char(64) NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `pin_hash` varchar(255) NOT NULL,
  `fails` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `locked_until` datetime DEFAULT NULL,
  `hidden` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `last_used` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `dk_user` (`device_key`,`user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `device_profiles_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `device_profiles` DISABLE KEYS */;
/*!40000 ALTER TABLE `device_profiles` ENABLE KEYS */;
DROP TABLE IF EXISTS `device_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `device_settings` (
  `id` tinyint(3) unsigned NOT NULL,
  `pin_hash` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `device_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `device_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `game_project_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `game_project_versions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `project_id` int(10) unsigned NOT NULL,
  `version_number` varchar(20) NOT NULL,
  `notes` varchar(1000) NOT NULL DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ver` (`project_id`,`version_number`),
  CONSTRAINT `game_project_versions_ibfk_1` FOREIGN KEY (`project_id`) REFERENCES `game_projects` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `game_project_versions` DISABLE KEYS */;
/*!40000 ALTER TABLE `game_project_versions` ENABLE KEYS */;
DROP TABLE IF EXISTS `game_projects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `game_projects` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `project_name` varchar(60) NOT NULL,
  `description` varchar(255) NOT NULL DEFAULT '',
  `status` enum('planning','development','released') NOT NULL DEFAULT 'planning',
  `dev_notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`,`updated_at`),
  CONSTRAINT `game_projects_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `game_projects` DISABLE KEYS */;
/*!40000 ALTER TABLE `game_projects` ENABLE KEYS */;
DROP TABLE IF EXISTS `game_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `game_reviews` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `game_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `rating` tinyint(3) unsigned NOT NULL,
  `comment` varchar(500) NOT NULL DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_review` (`game_id`,`user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `game_reviews_ibfk_1` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE,
  CONSTRAINT `game_reviews_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `game_reviews` DISABLE KEYS */;
/*!40000 ALTER TABLE `game_reviews` ENABLE KEYS */;
DROP TABLE IF EXISTS `game_saves`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `game_saves` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `game_id` int(10) unsigned NOT NULL,
  `slot_name` varchar(20) NOT NULL DEFAULT 'main',
  `save_version` int(10) unsigned NOT NULL,
  `save_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`save_data`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_save` (`user_id`,`game_id`,`slot_name`),
  KEY `game_id` (`game_id`),
  CONSTRAINT `game_saves_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `game_saves_ibfk_2` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `game_saves` DISABLE KEYS */;
/*!40000 ALTER TABLE `game_saves` ENABLE KEYS */;
DROP TABLE IF EXISTS `game_shared_storage`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `game_shared_storage` (
  `game_id` int(10) unsigned NOT NULL,
  `skey` varchar(128) NOT NULL,
  `sval` mediumtext NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`game_id`,`skey`),
  CONSTRAINT `game_shared_storage_ibfk_1` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `game_shared_storage` DISABLE KEYS */;
/*!40000 ALTER TABLE `game_shared_storage` ENABLE KEYS */;
DROP TABLE IF EXISTS `game_statistics`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `game_statistics` (
  `user_id` int(10) unsigned NOT NULL,
  `game_id` int(10) unsigned NOT NULL,
  `total_play_seconds` int(10) unsigned NOT NULL DEFAULT 0,
  `games_played` int(10) unsigned NOT NULL DEFAULT 0,
  `best_score` int(10) unsigned NOT NULL DEFAULT 0,
  `current_level` int(10) unsigned NOT NULL DEFAULT 1,
  `last_played_at` datetime DEFAULT NULL,
  PRIMARY KEY (`user_id`,`game_id`),
  KEY `game_id` (`game_id`),
  CONSTRAINT `game_statistics_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `game_statistics_ibfk_2` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `game_statistics` DISABLE KEYS */;
/*!40000 ALTER TABLE `game_statistics` ENABLE KEYS */;
DROP TABLE IF EXISTS `games`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `games` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `slug` varchar(40) NOT NULL,
  `name` varchar(60) NOT NULL,
  `genre` varchar(30) NOT NULL,
  `description` varchar(255) NOT NULL,
  `version` varchar(10) NOT NULL DEFAULT '1.0',
  `status` enum('active','prototype','disabled') NOT NULL DEFAULT 'prototype',
  `owner_id` int(10) unsigned DEFAULT NULL,
  `kind` enum('builtin','upload') NOT NULL DEFAULT 'builtin',
  `file_name` char(32) DEFAULT NULL,
  `cover_name` varchar(40) DEFAULT NULL,
  `size_bytes` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `app_type` enum('html','php') NOT NULL DEFAULT 'html',
  `version_code` int(10) unsigned NOT NULL DEFAULT 1,
  `approval` enum('approved','pending','rejected') NOT NULL DEFAULT 'approved',
  `app_dir` varchar(40) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `games` DISABLE KEYS */;
INSERT INTO `games` (`id`, `slug`, `name`, `genre`, `description`, `version`, `status`, `owner_id`, `kind`, `file_name`, `cover_name`, `size_bytes`, `created_at`, `app_type`, `version_code`, `approval`, `app_dir`) VALUES (1,'pixel-quest','Pixel Quest','Adventure','Kumpulkan koin, hindari duri merah, capai pintu hijau.','1.0','active',NULL,'builtin',NULL,NULL,0,'2026-12-15 06:19:39','html',1,'approved',NULL);
INSERT INTO `games` (`id`, `slug`, `name`, `genre`, `description`, `version`, `status`, `owner_id`, `kind`, `file_name`, `cover_name`, `size_bytes`, `created_at`, `app_type`, `version_code`, `approval`, `app_dir`) VALUES (2,'space-defender','Space Defender','Shooter','Pertahankan galaksi dari serangan musuh.','1.0','active',NULL,'builtin',NULL,NULL,0,'2026-12-15 06:19:39','html',1,'approved',NULL);
INSERT INTO `games` (`id`, `slug`, `name`, `genre`, `description`, `version`, `status`, `owner_id`, `kind`, `file_name`, `cover_name`, `size_bytes`, `created_at`, `app_type`, `version_code`, `approval`, `app_dir`) VALUES (3,'dungeon-explorer','Dungeon Explorer','RPG','Jelajahi dungeon, cari kunci dan pintu.','1.0','active',NULL,'builtin',NULL,NULL,0,'2026-12-15 06:19:39','html',1,'approved',NULL);
INSERT INTO `games` (`id`, `slug`, `name`, `genre`, `description`, `version`, `status`, `owner_id`, `kind`, `file_name`, `cover_name`, `size_bytes`, `created_at`, `app_type`, `version_code`, `approval`, `app_dir`) VALUES (4,'puzzle-blocks','Puzzle Blocks','Puzzle','Susun blok pada grid untuk skor tertinggi.','1.0','active',NULL,'builtin',NULL,NULL,0,'2026-12-15 06:19:39','html',1,'approved',NULL);
/*!40000 ALTER TABLE `games` ENABLE KEYS */;
DROP TABLE IF EXISTS `leaderboard_scores`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `leaderboard_scores` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `game_id` int(10) unsigned NOT NULL,
  `score` int(10) unsigned NOT NULL,
  `verified_status` enum('plausible','flagged') NOT NULL DEFAULT 'plausible',
  `achieved_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lb` (`user_id`,`game_id`),
  KEY `game_id` (`game_id`,`score`),
  CONSTRAINT `leaderboard_scores_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `leaderboard_scores_ibfk_2` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `leaderboard_scores` DISABLE KEYS */;
/*!40000 ALTER TABLE `leaderboard_scores` ENABLE KEYS */;
DROP TABLE IF EXISTS `login_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_history` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `success` tinyint(1) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `user_agent` varchar(200) NOT NULL DEFAULT '',
  `attempted_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `ip_address` (`ip_address`,`success`,`attempted_at`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `login_history_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `login_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `login_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `type` varchar(30) NOT NULL DEFAULT 'system',
  `title` varchar(100) NOT NULL,
  `message` varchar(255) NOT NULL,
  `read_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`,`created_at`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
DROP TABLE IF EXISTS `schema_meta`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `schema_meta` (
  `version` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `schema_meta` DISABLE KEYS */;
INSERT INTO `schema_meta` (`version`) VALUES (21);
/*!40000 ALTER TABLE `schema_meta` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_achievements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_achievements` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `achievement_id` int(10) unsigned NOT NULL,
  `unlocked_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ua` (`user_id`,`achievement_id`),
  KEY `achievement_id` (`achievement_id`),
  CONSTRAINT `user_achievements_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_achievements_ibfk_2` FOREIGN KEY (`achievement_id`) REFERENCES `achievements` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_achievements` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_achievements` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_events` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `title` varchar(100) NOT NULL,
  `description` varchar(500) NOT NULL DEFAULT '',
  `start_at` datetime NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`,`start_at`),
  CONSTRAINT `user_events_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_events` DISABLE KEYS */;
INSERT INTO `user_events` (`id`, `user_id`, `title`, `description`, `start_at`, `created_at`, `updated_at`) VALUES (1,2,'Presentasi Final Project','Agenda contoh (data dummy)','2026-12-20 03:00:00','2026-12-15 06:19:39','2026-12-15 06:19:39');
/*!40000 ALTER TABLE `user_events` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_files`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_files` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `original_name` varchar(100) NOT NULL,
  `stored_name` char(37) NOT NULL,
  `mime_type` varchar(60) NOT NULL,
  `file_size` int(10) unsigned NOT NULL,
  `category` enum('file','photo','music','video') NOT NULL DEFAULT 'file',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `user_id` (`user_id`,`category`,`created_at`),
  CONSTRAINT `user_files_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_files` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_files` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_game_installs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_game_installs` (
  `user_id` int(10) unsigned NOT NULL,
  `game_id` int(10) unsigned NOT NULL,
  `installed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `version_code` int(10) unsigned NOT NULL DEFAULT 1,
  PRIMARY KEY (`user_id`,`game_id`),
  KEY `game_id` (`game_id`),
  CONSTRAINT `user_game_installs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_game_installs_ibfk_2` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_game_installs` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_game_installs` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_game_storage`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_game_storage` (
  `user_id` int(10) unsigned NOT NULL,
  `game_id` int(10) unsigned NOT NULL,
  `skey` varchar(128) NOT NULL,
  `sval` mediumtext NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`,`game_id`,`skey`),
  KEY `game_id` (`game_id`),
  CONSTRAINT `user_game_storage_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_game_storage_ibfk_2` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_game_storage` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_game_storage` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_notes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_notes` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `title` varchar(150) NOT NULL DEFAULT '',
  `content` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`,`updated_at`),
  CONSTRAINT `user_notes_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_notes` DISABLE KEYS */;
INSERT INTO `user_notes` (`id`, `user_id`, `title`, `content`, `created_at`, `updated_at`) VALUES (1,2,'Selamat datang','Ini catatan contoh (data dummy) untuk akun user_demo.','2026-12-15 06:19:39','2026-12-15 06:19:39');
INSERT INTO `user_notes` (`id`, `user_id`, `title`, `content`, `created_at`, `updated_at`) VALUES (2,2,'Daftar tugas','1. Coba Play Store\\n2. Mainkan Pixel Quest\\n3. Lihat Leaderboard','2026-12-15 06:19:39','2026-12-15 06:19:39');
/*!40000 ALTER TABLE `user_notes` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_settings` (
  `user_id` int(10) unsigned NOT NULL,
  `theme` enum('dark','light') NOT NULL DEFAULT 'dark',
  `wallpaper` varchar(20) NOT NULL DEFAULT 'dusk',
  `dpi` smallint(5) unsigned NOT NULL DEFAULT 320,
  `icon_size` enum('small','medium','large') NOT NULL DEFAULT 'medium',
  `sound_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `animation_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `language` varchar(5) NOT NULL DEFAULT 'id',
  `clock_offset` int(11) DEFAULT NULL,
  `cal_theme` varchar(12) NOT NULL DEFAULT 'ocean',
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `user_settings_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(30) NOT NULL,
  `email` varchar(120) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `display_name` varchar(50) NOT NULL,
  `role` enum('user','admin') NOT NULL DEFAULT 'user',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `last_login_at` timestamp NULL DEFAULT NULL,
  `avatar_ver` int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` (`id`, `username`, `email`, `password_hash`, `display_name`, `role`, `created_at`, `last_login_at`, `avatar_ver`) VALUES (1,'admin_demo','admin@infiro.test','$2y$10$bAPO4C926cEMVt/8cDpJFOoXxubOLT34xtFL5cvv5tAwUWg998Rz2','Admin Demo','admin','2026-12-15 06:19:39',NULL,0);
INSERT INTO `users` (`id`, `username`, `email`, `password_hash`, `display_name`, `role`, `created_at`, `last_login_at`, `avatar_ver`) VALUES (2,'user_demo','user@infiro.test','$2y$10$LyCLs.yYQHo1J/G./Jxy1ubrU3VSVzmvzsv7/wtlJOog40LFSdq1m','User Demo','user','2026-12-15 06:19:39',NULL,0);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

