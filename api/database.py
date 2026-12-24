import os
import ssl
from pathlib import Path

import certifi
import pymysql
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env", interpolate=False)


def setting(key):
    value = os.getenv(key)
    if not value:
        raise RuntimeError(f".env の {key} を設定してください")
    return value


def connect():
    return pymysql.connect(
        host=setting("DB_HOST"), port=int(setting("DB_PORT")),
        database=setting("DB_NAME"), user=setting("DB_USER"),
        password=setting("DB_PASSWORD"), charset="utf8mb4",
        ssl=ssl.create_default_context(cafile=certifi.where()),
        connect_timeout=7, read_timeout=10, write_timeout=10,
        autocommit=True, cursorclass=pymysql.cursors.DictCursor,
    )


def unique_username(cur):
    cur.execute("SHOW INDEX FROM users")
    keys = {}
    for row in cur.fetchall():
        if int(row["Non_unique"]) == 0:
            keys.setdefault(row["Key_name"], []).append((row["Column_name"], row.get("Sub_part")))
    return [("username", None)] in keys.values()