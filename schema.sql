PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY,title TEXT NOT NULL,slug TEXT NOT NULL UNIQUE,excerpt TEXT DEFAULT '',body TEXT NOT NULL,category TEXT NOT NULL DEFAULT 'news',image_url TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'draft',created_at TEXT NOT NULL,published_at TEXT);
CREATE INDEX IF NOT EXISTS idx_posts_status_date ON posts(status,published_at DESC);
CREATE TABLE IF NOT EXISTS clubs(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL UNIQUE,short_name TEXT,city TEXT,logo_url TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,club TEXT,position TEXT,age INTEGER,rating INTEGER,photo_url TEXT,bio TEXT);
CREATE TABLE IF NOT EXISTS rankings(position INTEGER PRIMARY KEY,club TEXT NOT NULL,points INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS matches(id INTEGER PRIMARY KEY AUTOINCREMENT,home TEXT NOT NULL,away TEXT NOT NULL,score TEXT,starts_at TEXT,status TEXT DEFAULT 'Запланирован');
CREATE TABLE IF NOT EXISTS submissions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT NOT NULL,username TEXT,body TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'new',created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS telegram_updates(update_id INTEGER PRIMARY KEY,status TEXT NOT NULL,received_at TEXT NOT NULL,processed_at TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_codes(id INTEGER PRIMARY KEY CHECK(id=1),code_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_actions(id INTEGER PRIMARY KEY AUTOINCREMENT,action TEXT NOT NULL,entity TEXT,entity_id TEXT,created_at TEXT NOT NULL);
INSERT OR IGNORE INTO clubs(name,short_name,city) VALUES('Карловы-Вары','KV','Чехия'),('Westerdam','WST','Нидерланды'),('Nordvik FC','NFC','Норвегия');
INSERT OR IGNORE INTO rankings(position,club,points,updated_at) VALUES(1,'Карловы-Вары',0,CURRENT_TIMESTAMP),(2,'Westerdam',0,CURRENT_TIMESTAMP),(3,'Nordvik FC',0,CURRENT_TIMESTAMP);
INSERT INTO posts(id,title,slug,excerpt,body,category,image_url,status,created_at,published_at) VALUES
('demo-1','FTCL INSIDER начинает работу','ftcl-insider-start','Тестовая публикация. Редакционная платформа готова к наполнению реальными материалами.','Это демонстрационный материал FTCL INSIDER. Замените его реальной новостью через административную панель. Все записи с пометкой «ТЕСТ» являются демонстрационными.','news','','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('demo-2','Power Ranking: стартовая таблица','power-ranking-start','Тестовый рейтинг клубов FTCL.','Стартовый рейтинг демонстрационный. Обновите позиции и очки в панели редакции.','ranking','','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('demo-3','Трансферная лента открыта','transfer-window-open','Тестовый материал раздела трансферов.','Здесь будут публиковаться подтверждённые переходы и редакционные инсайды. Данная запись создана для демонстрации.','transfers','','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
INSERT OR IGNORE INTO settings(key,value) VALUES('channel_id',''),('tg_offset','0');