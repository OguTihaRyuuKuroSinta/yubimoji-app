from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse


router = APIRouter()

# プロジェクトのルートディレクトリ
ROOT = Path(__file__).resolve().parent.parent


# ファイル配信の共通処理
def serve_file(
    name: str,
    media_type: str
) -> FileResponse:

    path = ROOT / name

    if not path.is_file():
        raise HTTPException(
            status_code=404,
            detail=f"{name} が見つかりません"
        )

    return FileResponse(
        path,
        media_type=media_type
    )


# テスト用HTMLの配信
@router.get("/camera-test", include_in_schema=False)
def camera_test():

    return serve_file(
        "templates/camera-test.html",
        "text/html"
    )


# MediaPipeモデルの配信
@router.get("/hand_landmarker.task", include_in_schema=False)
def hand_landmarker():

    return serve_file(
        "hand_landmarker.task",
        "application/octet-stream"
    )
@router.get("/word-test", include_in_schema=False)
def word_test():
    return serve_file("templates/word-test.html", "text/html")