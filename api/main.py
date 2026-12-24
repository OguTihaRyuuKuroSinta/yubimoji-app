from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

import logging
import math
import joblib

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints
from api.camera_routes import router as camera_router
from api.camera_routes import serve_file
from fastapi.responses import RedirectResponse


app = FastAPI(title="指文字判定API")

# プロジェクトのルfrom fastapi.responses import RedirectResponseートディレクトリ
ROOT = Path(__file__).resolve().parent.parent

# 学習済みモデルのパス
MODEL_PATH = ROOT / "ml" / "yubimoji_model.pkl"

# 判定に必要な信頼度
CONFIDENCE_THRESHOLD = 30.0

logger = logging.getLogger(__name__)

# staticフォルダの配信設定
app.mount(
    "/static",
    StaticFiles(directory=ROOT / "static"),
    name="static"
)

# カメラ関連のルーターを登録
app.include_router(camera_router)

# ホームと各画面を配信
@app.get("/", include_in_schema=False)
def home():
    return serve_file("templates/index.html", "text/html")


@app.get("/practice", include_in_schema=False)
def practice():
    return serve_file("templates/practice.html", "text/html")


@app.get("/test", include_in_schema=False)
def word_test():
    return serve_file("templates/test.html", "text/html")


@app.get("/records", include_in_schema=False)
def records():
    return serve_file("templates/record.html", "text/html")


@app.get("/login", include_in_schema=False)
def login_page():
    return serve_file("templates/login.html", "text/html")

@app.get("/register", include_in_schema=False)
def register_page():
    return serve_file(
        "templates/register.html",
        "text/html"
    )

# 手の1点分の座標
class Landmark(BaseModel):
    x: Annotated[float, Field(strict=True, allow_inf_nan=False)]
    y: Annotated[float, Field(strict=True, allow_inf_nan=False)]
    z: Annotated[float, Field(strict=True, allow_inf_nan=False)]


# 手の座標を21点に制限する
HandLandmarks = Annotated[
    list[Landmark],
    Field(min_length=21, max_length=21)
]


# リクエストのデータ形式
class PredictRequest(BaseModel):

    target: Annotated[
        str,
        StringConstraints(
            strict=True,
            strip_whitespace=True,
            min_length=1,
            max_length=1
        )
    ]

    landmarks: HandLandmarks | None


# レスポンスのデータ形式
class PredictResponse(BaseModel):

    status: Literal[
        "correct",
        "incorrect",
        "undetermined"
    ]

    predicted: str | None
    confidence: float | None
    mock: bool = False


# 座標の前処理
# 画像認識担当者の計算式に合わせる
def preprocess_landmarks(
    landmarks: list[Landmark]
) -> list[float]:

    base_x = landmarks[0].x
    base_y = landmarks[0].y
    base_z = landmarks[0].z

    coords = [
        [
            lm.x - base_x,
            lm.y - base_y,
            lm.z - base_z
        ]
        for lm in landmarks
    ]

    max_dist = max(
        math.sqrt(x**2 + y**2 + z**2)
        for x, y, z in coords
    )

    if max_dist == 0:
        max_dist = 1.0

    normalized = []

    for x, y, z in coords:
        normalized.extend([
            x / max_dist,
            y / max_dist,
            z / max_dist
        ])

    return normalized


# 学習済みモデルの読み込み
@lru_cache(maxsize=1)
def load_model():

    if not MODEL_PATH.is_file():
        raise FileNotFoundError(MODEL_PATH)

    model = joblib.load(MODEL_PATH)

    # 入力する特徴量の数を確認
    if getattr(model, "n_features_in_", 63) != 63:
        raise ValueError(
            "モデルの入力数が63ではありません"
        )

    return model


# 指文字判定API
@app.post("/api/predict", response_model=PredictResponse)
def predict(request: PredictRequest):

    # 手が検出されていない場合
    if request.landmarks is None:
        return PredictResponse(
            status="undetermined",
            predicted=None,
            confidence=None
        )

    # すべて同じ座標の場合
    if all(
        lm == request.landmarks[0]
        for lm in request.landmarks
    ):
        return PredictResponse(
            status="undetermined",
            predicted=None,
            confidence=None
        )

    try:

        # 学習済みモデルを読み込む
        model = load_model()

        # 21点の座標を63個の数値に変換
        features = preprocess_landmarks(
            request.landmarks
        )

        # 指文字の予測
        predicted = str(
            model.predict([features])[0]
        )

        # 信頼度の計算
        confidence = float(
            model.predict_proba([features]).max()
        ) * 100

        if (
            not math.isfinite(confidence)
            or not 0 <= confidence <= 100
        ):
            raise ValueError("信頼度が不正です")

    except Exception as exc:

        logger.exception(
            "指文字モデルの読み込みまたは予測に失敗しました"
        )

        raise HTTPException(
            status_code=503,
            detail="指文字モデルを使用できません"
        ) from exc

    # ローマ字のラベルにも対応
    predicted = {
        "a": "あ",
        "i": "い",
        "u": "う",
        "e": "え",
        "o": "お"
    }.get(predicted, predicted)

    # 正誤判定
    if confidence < CONFIDENCE_THRESHOLD:
        status = "undetermined"

    elif predicted == request.target:
        status = "correct"

    else:
        status = "incorrect"

    # 判定結果を返却
    return PredictResponse(
        status=status,
        predicted=predicted,
        confidence=confidence
    )

# 新規登録処理（仮実装）
@app.post("/register", include_in_schema=False)
def register_user():

    # TODO: 入力内容の検証
    # TODO: ユーザー名の重複チェック
    # TODO: パスワードのハッシュ化
    # TODO: MySQLへのユーザー情報の登録
    # TODO: ログインセッションの作成

    return RedirectResponse(
        url="/",
        status_code=303
    )