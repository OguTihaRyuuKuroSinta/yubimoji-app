from api.database import connect, unique_username
with connect() as db, db.cursor() as cur:
    cur.execute("SHOW COLUMNS FROM users")
    fields = {r["Field"]:r["Extra"] for r in cur.fetchall()}
    missing = set("username user_id password_hash current_streak max_streak last_login_date".split()) - fields.keys()
    if missing:
        print("不足している列", sorted(missing))
    auto = "auto_increment" in fields.get("user_id","").lower()
    unique = unique_username(cur)
    print("user_id 自動採番", auto, "username 単独の重複禁止", unique)
    if missing or not auto or not unique:
        raise SystemExit("定義を確認してください。migration.sql を参照")
    print("接続・必須列・自動採番・重複禁止 OK")