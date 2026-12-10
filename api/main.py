#このファイルは送られた手の座標を処理するファイルです。from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, StringConstraints
from pathlib import Path
app = FastAPI(title="指文字判定API（通信テスト）")


# MediaPipeで取得した1点の座標（現在の学習モデルはx, yを使用）
class Landmark(BaseModel):
    x: Annotated[float, Field(strict=True, allow_inf_nan=False)]
    y: Annotated[float, Field(strict=True, allow_inf_nan=False)]


# 片手21点の座標。手を検出できなかった場合はnullを受け取る。
HandLandmarks = Annotated[list[Landmark], Field(min_length=21, max_length=21)]


class PredictRequest(BaseModel):
    target: Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1, max_length=1)]
    landmarks: HandLandmarks | None


class PredictResponse(BaseModel):
    status: Literal["correct", "incorrect", "undetermined"]
    predicted: str | None
    mock: bool


# 通信確認用の仮予測。後で画像認識担当の予測関数に差し替える。
def predict_character(landmarks: list[Landmark]) -> str | None:
    return "あ"


# お題と手の座標を受け取り、結果をJSONで返す。
@app.post("/api/predict", response_model=PredictResponse)
def predict(request: PredictRequest) -> PredictResponse:
    predicted = None
    if request.landmarks is not None:
        predicted = predict_character(request.landmarks)

    if predicted is None:
        status = "undetermined"
    elif predicted == request.target:
        status = "correct"
    else:
        status = "incorrect"

    return PredictResponse(status=status, predicted=predicted, mock=True)


# 同じサーバーのブラウザから送信関数を読み込めるようにする。
@app.get("/predict.js", include_in_schema=False)
def prediction_script():
    script_path = Path(__file__).resolve().parent.parent / "predict.js"
    return FileResponse(script_path, media_type="text/javascript")
