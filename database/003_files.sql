USE gametab_os;
CREATE TABLE IF NOT EXISTS user_files(
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 original_name VARCHAR(100) NOT NULL,
 stored_name CHAR(37) NOT NULL UNIQUE,
 mime_type VARCHAR(60) NOT NULL,
 file_size INT UNSIGNED NOT NULL,
 category ENUM('file','photo','music') NOT NULL DEFAULT 'file',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX(user_id,category,created_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
