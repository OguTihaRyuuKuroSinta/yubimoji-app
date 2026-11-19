import os
import time
import urllib.request
import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

# 1. モデルファイルの自動ダウンロード（初回実行時のみ）
model_path = "hand_landmarker.task"
if not os.path.exists(model_path):
  print("モデルファイルをダウンロードしています...")
  url = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
  urllib.request.urlretrieve(url, model_path)
  print("ダウンロード完了")

# 手の関節（21点）の接続定義
HAND_CONNECTIONS = [
    (0, 1),
    (1, 2),
    (2, 3),
    (3, 4),  # 親指
    (0, 5),
    (5, 6),
    (6, 7),
    (7, 8),  # 人差し指
    (5, 9),
    (9, 10),
    (10, 11),
    (11, 12),  # 中指
    (9, 13),
    (13, 14),
    (14, 15),
    (15, 16),  # 薬指
    (13, 17),
    (0, 17),
    (17, 18),
    (18, 19),
    (19, 20),  # 小指・手のひら
]

# 2. HandLandmarker（新しいTasks API）のセットアップ
base_options = python.BaseOptions(model_asset_path=model_path)
options = vision.HandLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.VIDEO,
    num_hands=2,  # 検出する手の最大数
    min_hand_detection_confidence=0.5,  # 検出の信頼度閾値
    min_hand_presence_confidence=0.5,
    min_tracking_confidence=0.5,  # トラッキングの信頼度閾値
)

# Webカメラの起動
cap = cv2.VideoCapture(0)

# ウィンドウを作成し、フルスクリーン（全画面）に設定
window_name = "Hand Tracking"
cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
cv2.setWindowProperty(
    window_name, cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN
)

last_timestamp_ms = 0

with vision.HandLandmarker.create_from_options(options) as landmarker:
  while cap.isOpened():
    success, frame = cap.read()
    if not success:
      print("カメラ映像を取得できませんでした。")
      break

    # 鏡のように操作しやすくするため左右反転
    frame = cv2.flip(frame, 1)
    h, w, _ = frame.shape

    # BGRからRGBへ変換し、MediaPipe用のImageオブジェクトを作成
    image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=image_rgb)

    # タイムスタンプ（ミリ秒）を生成して認識処理を実行
    timestamp_ms = int(time.time() * 1000)
    if timestamp_ms <= last_timestamp_ms:
      timestamp_ms = last_timestamp_ms + 1
    last_timestamp_ms = timestamp_ms

    results = landmarker.detect_for_video(mp_image, timestamp_ms)

    # 3. 関節のランドマークを描画
    if results.hand_landmarks:
      for hand_landmarks in results.hand_landmarks:
        # 各関節のピクセル座標を計算
        points = [(int(lm.x * w), int(lm.y * h)) for lm in hand_landmarks]

        # 骨格の線を描画
        for start_idx, end_idx in HAND_CONNECTIONS:
          cv2.line(frame, points[start_idx], points[end_idx], (255, 255, 255), 2)

        # 全21個の関節点を描画
        for pt in points:
          cv2.circle(frame, pt, 4, (0, 0, 255), cv2.FILLED)

        # 人差し指の先端 (ID=8) に緑の丸を描画
        cv2.circle(frame, points[8], 10, (0, 255, 0), cv2.FILLED)

    # 全画面ウィンドウに表示
    cv2.imshow(window_name, frame)

    # ESCキーまたは 'q' キーで終了
    key = cv2.waitKey(5) & 0xFF
    if key == 27 or key == ord("q"):
      break

cap.release()
cv2.destroyAllWindows()