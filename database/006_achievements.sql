USE gametab_os;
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
