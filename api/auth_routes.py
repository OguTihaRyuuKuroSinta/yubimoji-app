import os
import re
from datetime import datetime, timezone, timedelta

import pymysql
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import APIRouter, Form, HTTPException, Request
from fastapi.responses import RedirectResponse
from starlette.middleware.sessions import SessionMiddleware

from api.database import connect, setting, unique_username

router = APIRouter(include_in_schema=False)
hasher = PasswordHasher()
dummy_hash = hasher.hash(os.urandom(32))
JST = timezone(timedelta(hours=9))


def install_auth(app):
    secret = setting("SESSION_SECRET")
    if len(secret) < 32:
        raise RuntimeError("SESSION_SECRET はランダムな32文字以上の値にしてください")
    app.add_middleware(SessionMiddleware, secret_key=secret,
                       session_cookie="yubimoji_session", max_age=86400,
                       same_site="lax", https_only=os.getenv("COOKIE_SECURE", "true").lower() != "false")
    app.include_router(router)


def check_origin(request):
    origin = request.headers.get("origin")
    if origin and origin != str(request.base_url).rstrip("/"):
        raise HTTPException(403, "送信元を確認してください")


def error(page, code):
    return RedirectResponse(f"/{page}?error={code}", status_code=303)


def signed_in(request, user_id):
    request.session.clear()
    request.session["user_id"] = user_id
    return RedirectResponse("/", status_code=303)


@router.post("/register")
def register(request: Request, username: str = Form(""),
             password: str = Form(""), confirm_password: str = Form("")):
    check_origin(request)
    username = username.strip()
    if not (1 <= len(username) <= 50):
        return error("register", "name")
    if password != confirm_password or not re.fullmatch(
            r"(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{8,}", password):
        return error("register", "password")

    digest = hasher.hash(password)
    try:
        with connect() as db, db.cursor() as cur:
            if not unique_username(cur):
                return error("register", "schema")
            cur.execute(
                """INSERT INTO users
                   (username, password_hash, current_streak, max_streak, last_login_date)
                   VALUES (%s, %s, 0, 0, %s)""",
                (username, digest, datetime.now(JST).date()))
            uid = cur.lastrowid
    except pymysql.err.IntegrityError as exc:
        return error("register", "taken" if exc.args[0] == 1062 else "db")
    except pymysql.MySQLError:
        return error("register", "db")
    return signed_in(request, uid)


@router.post("/login")
def login(request: Request, username: str = Form(""), password: str = Form("")):
    check_origin(request)
    username = username.strip()
    if not 1 <= len(username) <= 50 or not password:
        return error("login", "invalid")
    try:
        with connect() as db, db.cursor() as cur:
            cur.execute("SELECT user_id, password_hash FROM users WHERE username=%s LIMIT 2", (username,))
            row = cur.fetchone()
            if cur.fetchone() is not None:
                return error("login", "invalid")
            hasher.verify(row["password_hash"] if row else dummy_hash, password)
            if not row:
                return error("login", "invalid")
            cur.execute("UPDATE users SET last_login_date=%s WHERE user_id=%s",
                        (datetime.now(JST).date(), row["user_id"]))
    except (VerificationError, InvalidHashError):
        return error("login", "invalid")
    except pymysql.MySQLError:
        return error("login", "db")
    return signed_in(request, row["user_id"])


@router.get("/api/me")
def me(request: Request):
    uid = request.session.get("user_id")
    if uid is None:
        return {"user": None}
    try:
        with connect() as db, db.cursor() as cur:
            cur.execute("""SELECT user_id, username
                           FROM users WHERE user_id=%s""", (uid,))
            return {"user": cur.fetchone()}
    except pymysql.MySQLError:
        raise HTTPException(503, "DB接続を確認してください") from None


@router.post("/logout")
def logout(request: Request):
    check_origin(request)
    request.session.clear()
    return RedirectResponse("/login", status_code=303)