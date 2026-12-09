-- Impor manual (opsional): Installer otomatis menjalankan perubahan ini.
USE gametab_os;
ALTER TABLE user_settings ADD COLUMN clock_offset INT NULL, ADD COLUMN cal_theme VARCHAR(12) NOT NULL DEFAULT 'ocean';
ALTER TABLE games ADD COLUMN owner_id INT UNSIGNED NULL, ADD COLUMN kind ENUM('builtin','upload') NOT NULL DEFAULT 'builtin', ADD COLUMN file_name CHAR(32) NULL, ADD COLUMN cover_name VARCHAR(40) NULL, ADD COLUMN size_bytes INT UNSIGNED NOT NULL DEFAULT 0, ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
