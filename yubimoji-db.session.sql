USE yubimoji_app;

-- 既存テーブルの削除（再作成時のエラー防止用）
DROP TABLE IF EXISTS user_badges;
DROP TABLE IF EXISTS word_records;
DROP TABLE IF EXISTS gojuon_records;
DROP TABLE IF EXISTS daily_logs;
DROP TABLE IF EXISTS words;
DROP TABLE IF EXISTS gojuon;
DROP TABLE IF EXISTS users;

-- 2. ユーザーテーブル（連続ログイン日数を管理）
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    current_streak INT DEFAULT 0 COMMENT '現在の連続ログイン日数',
    max_streak INT DEFAULT 0 COMMENT '最長連続ログイン日数',
    last_login_date DATE COMMENT '最終ログイン日',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. 五十音マスターテーブル
CREATE TABLE gojuon (
    gojuon_id INT AUTO_INCREMENT PRIMARY KEY,
    character_name VARCHAR(10) NOT NULL UNIQUE COMMENT 'ひらがな1文字（例: あ）',
    description TEXT COMMENT '指文字の形の説明・コツ',
    image_url VARCHAR(255) COMMENT '見本画像パス'
);

-- 4. 単語マスターテーブル（ひらがなのみ・ジャンルや難易度なし）
CREATE TABLE words (
    word_id INT AUTO_INCREMENT PRIMARY KEY,
    word_text VARCHAR(50) NOT NULL UNIQUE COMMENT 'ひらがなの単語（例: ありがとう）'
);

-- 5. 五十音の学習記録・正答数・学習時間テーブル
CREATE TABLE gojuon_records (
    record_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    gojuon_id INT NOT NULL,
    correct_count INT DEFAULT 0 COMMENT '累計正答数',
    attempt_count INT DEFAULT 0 COMMENT '累計挑戦回数',
    study_seconds INT DEFAULT 0 COMMENT '50音の累計学習時間（秒）',
    is_mastered BOOLEAN DEFAULT FALSE COMMENT '習得済みフラグ',
    last_practiced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_gojuon (user_id, gojuon_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (gojuon_id) REFERENCES gojuon(gojuon_id) ON DELETE CASCADE
);

-- 6. 単語テストの学習記録・正答数・学習時間テーブル
CREATE TABLE word_records (
    record_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    word_id INT NOT NULL,
    correct_count INT DEFAULT 0 COMMENT '累計正答数',
    attempt_count INT DEFAULT 0 COMMENT '累計挑戦回数',
    study_seconds INT DEFAULT 0 COMMENT '単語テストの累計学習時間（秒）',
    is_mastered BOOLEAN DEFAULT FALSE COMMENT '習得済みフラグ',
    last_practiced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_word (user_id, word_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (word_id) REFERENCES words(word_id) ON DELETE CASCADE
);

-- 7. 日別ログイン・学習記録（月ごとカレンダー＆今週のログイン記録用）
CREATE TABLE daily_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    activity_date DATE NOT NULL COMMENT 'ログイン・学習した日付（YYYY-MM-DD）',
    correct_count INT DEFAULT 0 COMMENT 'その日の合計正答数',
    study_count INT DEFAULT 0 COMMENT 'その日の合計挑戦回数',
    gojuon_seconds INT DEFAULT 0 COMMENT 'その日の50音学習時間（秒）',
    word_seconds INT DEFAULT 0 COMMENT 'その日の単語テスト学習時間（秒）',
    UNIQUE KEY unique_user_date (user_id, activity_date),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 8. 獲得バッジテーブル
CREATE TABLE user_badges (
    badge_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    badge_code VARCHAR(50) NOT NULL COMMENT 'バッジ識別子（例: streak_7, gojuon_all）',
    badge_name VARCHAR(100) NOT NULL COMMENT 'バッジ表示名',
    earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_badge (user_id, badge_code),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 作成確認
SHOW TABLES;