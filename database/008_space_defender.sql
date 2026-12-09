USE gametab_os;
UPDATE games SET status='active' WHERE slug='space-defender';
INSERT IGNORE INTO achievements(game_id,code,name,description,points)
SELECT id,c,n,d,p FROM games JOIN (
 SELECT 'sd_first_kill' c,'Tembakan Pertama' n,'Hancurkan 1 musuh.' d,10 p UNION ALL
 SELECT 'sd_wave3','Gelombang 3','Capai gelombang 3.',20 UNION ALL
 SELECT 'sd_score_500','Pemburu Skor','Capai skor 500.',30 UNION ALL
 SELECT 'sd_survivor','Penyintas','Capai gelombang 5.',40
) x WHERE games.slug='space-defender';
