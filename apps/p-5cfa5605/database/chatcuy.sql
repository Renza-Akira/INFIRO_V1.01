-- ChatCuy - skema database (MySQL/MariaDB, InnoDB, utf8mb4)
-- Database terpisah dari gametab-os. Aman di-import berulang (IF NOT EXISTS).
CREATE DATABASE IF NOT EXISTS chatcuy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE chatcuy;

CREATE TABLE IF NOT EXISTS chatcuy_accounts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(40) NOT NULL,
  bio VARCHAR(140) NOT NULL DEFAULT 'Hai, saya pakai ChatCuy',
  avatar_path VARCHAR(255) NULL,
  last_seen DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email (email),
  UNIQUE KEY uq_phone (phone),
  KEY idx_name (display_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_communities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  avatar_path VARCHAR(255) NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_conversations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type ENUM('direct','group') NOT NULL DEFAULT 'direct',
  direct_key VARCHAR(40) NULL,
  title VARCHAR(80) NULL,
  description VARCHAR(255) NULL,
  avatar_path VARCHAR(255) NULL,
  community_id INT UNSIGNED NULL,
  is_announcement TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_direct (direct_key),
  FOREIGN KEY (community_id) REFERENCES chatcuy_communities(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_participants (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT UNSIGNED NOT NULL,
  account_id INT UNSIGNED NOT NULL,
  role ENUM('admin','member') NOT NULL DEFAULT 'member',
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_read_message_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
  cleared_until_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
  hidden TINYINT(1) NOT NULL DEFAULT 1,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  is_muted TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_member (conversation_id, account_id),
  KEY idx_account (account_id, hidden),
  FOREIGN KEY (conversation_id) REFERENCES chatcuy_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT UNSIGNED NOT NULL,
  sender_id INT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  type ENUM('text','image','video','document','audio','system') NOT NULL DEFAULT 'text',
  reply_to_id BIGINT UNSIGNED NULL,
  forwarded TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  edited_at DATETIME NULL,
  deleted_for_all_at DATETIME NULL,
  KEY idx_conv (conversation_id, id),
  KEY idx_sender (sender_id, created_at),
  FOREIGN KEY (conversation_id) REFERENCES chatcuy_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Satu baris per penerima per pesan (siap untuk grup).
-- SENT = baris ada dengan status 'sent'; delivered_at dan read_at dicatat per penerima.
CREATE TABLE IF NOT EXISTS chatcuy_message_status (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message_id BIGINT UNSIGNED NOT NULL,
  account_id INT UNSIGNED NOT NULL,
  status ENUM('sent','delivered','read') NOT NULL DEFAULT 'sent',
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at DATETIME NULL,
  read_at DATETIME NULL,
  UNIQUE KEY uq_msg_acc (message_id, account_id),
  KEY idx_acc_status (account_id, status),
  FOREIGN KEY (message_id) REFERENCES chatcuy_messages(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- "Hapus untuk saya"
CREATE TABLE IF NOT EXISTS chatcuy_message_deletions (
  message_id BIGINT UNSIGNED NOT NULL,
  account_id INT UNSIGNED NOT NULL,
  deleted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (message_id, account_id),
  FOREIGN KEY (message_id) REFERENCES chatcuy_messages(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pesan berbintang
CREATE TABLE IF NOT EXISTS chatcuy_starred (
  account_id INT UNSIGNED NOT NULL,
  message_id BIGINT UNSIGNED NOT NULL,
  starred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id, message_id),
  FOREIGN KEY (account_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE,
  FOREIGN KEY (message_id) REFERENCES chatcuy_messages(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_attachments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message_id BIGINT UNSIGNED NOT NULL,
  original_name VARCHAR(190) NOT NULL,
  stored_name VARCHAR(80) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_msg (message_id),
  FOREIGN KEY (message_id) REFERENCES chatcuy_messages(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_typing (
  conversation_id INT UNSIGNED NOT NULL,
  account_id INT UNSIGNED NOT NULL,
  last_typing_at DATETIME NOT NULL,
  PRIMARY KEY (conversation_id, account_id),
  FOREIGN KEY (conversation_id) REFERENCES chatcuy_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_stories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  kind ENUM('text','image') NOT NULL DEFAULT 'text',
  content VARCHAR(500) NOT NULL DEFAULT '',
  bg_color VARCHAR(9) NOT NULL DEFAULT '#6c5ce7',
  stored_name VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  KEY idx_acc_exp (account_id, expires_at),
  FOREIGN KEY (account_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatcuy_story_views (
  story_id BIGINT UNSIGNED NOT NULL,
  viewer_id INT UNSIGNED NOT NULL,
  viewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (story_id, viewer_id),
  FOREIGN KEY (story_id) REFERENCES chatcuy_stories(id) ON DELETE CASCADE,
  FOREIGN KEY (viewer_id) REFERENCES chatcuy_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;
