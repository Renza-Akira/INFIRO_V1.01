USE gametab_os;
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
