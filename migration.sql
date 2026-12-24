-- DB担当者用。各文を個別に選択して実行する。
SHOW INDEX FROM yubimoji_app.users;

-- 重複するユーザー名の確認
SELECT username, COUNT(*) AS cnt FROM yubimoji_app.users
GROUP BY username HAVING COUNT(*) > 1;

-- username単独のUNIQUEが未設定かつ重複0件の場合だけ、担当者が次の行の先頭の -- を外して実行する。
-- ALTER TABLE yubimoji_app.users ADD UNIQUE INDEX uq_users_username (username);