USE gametab_os;
ALTER TABLE user_files MODIFY category ENUM('file','photo','music','video') NOT NULL DEFAULT 'file';
ALTER TABLE user_settings MODIFY language VARCHAR(5) NOT NULL DEFAULT 'id';
