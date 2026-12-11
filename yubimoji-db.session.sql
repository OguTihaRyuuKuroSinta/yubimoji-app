-- 1. アプリ専用データベースの作成と選択
CREATE DATABASE IF NOT EXISTS yubimoji_app
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE yubimoji_app;

-- 2. ユーザー管理テーブル (users)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE COMMENT 'ログインID',
  password_hash VARCHAR(255) NOT NULL COMMENT 'ハッシュ化パスワード',
  nickname VARCHAR(50) NOT NULL COMMENT '表示名',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. 単語・文字マスタテーブル (words)
CREATE TABLE IF NOT EXISTS words (
  id INT AUTO_INCREMENT PRIMARY KEY,
  character_text VARCHAR(20) NOT NULL COMMENT '文字・単語（例：あ、い、ありがとう）',
  reading VARCHAR(50) NOT NULL COMMENT '読み仮名',
  category ENUM('gojuon', 'dakuten', 'handakuten', 'word') NOT NULL DEFAULT 'gojuon' COMMENT '分類',
  row_group VARCHAR(20) DEFAULT NULL COMMENT '行区分（あ行、か行など）',
  hand_image_url VARCHAR(255) DEFAULT NULL COMMENT 'お手本画像パス',
  description TEXT DEFAULT NULL COMMENT '指の形・動きの解説',
  display_order INT NOT NULL DEFAULT 0 COMMENT '表示順'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. 学習進捗テーブル (learning_progress)
CREATE TABLE IF NOT EXISTS learning_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  word_id INT NOT NULL,
  status ENUM('unlearned', 'practicing', 'mastered') NOT NULL DEFAULT 'unlearned' COMMENT '習得状況',
  practice_count INT NOT NULL DEFAULT 0 COMMENT '練習回数',
  last_practiced_at DATETIME DEFAULT NULL COMMENT '最終練習日時',
  UNIQUE KEY uq_user_word (user_id, word_id),
  CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_progress_word FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. テスト結果履歴テーブル (test_results)
CREATE TABLE IF NOT EXISTS test_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  test_mode ENUM('practice_test', 'time_attack', 'category_test') NOT NULL DEFAULT 'practice_test' COMMENT 'テスト種別',
  score INT NOT NULL DEFAULT 0 COMMENT '正解数・スコア',
  total_questions INT NOT NULL DEFAULT 0 COMMENT '総問題数',
  duration_seconds INT DEFAULT NULL COMMENT '所要時間（秒）',
  taken_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '受験日時',
  CONSTRAINT fk_test_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. 獲得バッジテーブル (user_badges)
CREATE TABLE IF NOT EXISTS user_badges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  badge_code VARCHAR(50) NOT NULL COMMENT 'バッジ識別コード（例：FIRST_LOGIN, MASTER_AGYO）',
  earned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '獲得日時',
  UNIQUE KEY uq_user_badge (user_id, badge_code),
  CONSTRAINT fk_badge_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 作成結果の確認
SHOW TABLES;