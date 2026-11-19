import csv
import os
import time
import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

# MediaPipeのセットアップ
model_path = "hand_landmarker.task"
base_options = python.BaseOptions(model_asset_path=model_path)
options = vision.HandLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.VIDEO,
    num_hands=1,  # 学習データ収集時は1手に絞る
    min_hand_detection_confidence=0.5,
)


# 座標を正規化する関数（手首基準＋スケール統一）
def normalize_landmarks(hand_landmarks):
  base_x = hand_landmarks[0].x
  base_y = hand_landmarks[0].y

  coords = []
  for lm in hand_landmarks:
    coords.append(lm.x - base_x)
    coords.append(lm.y - base_y)

  max_val = max(map(abs, coords))
  if max_val > 0:
    coords = [c / max_val for c in coords]
  return coords  # 21点 × (x, y) = 42個の数値リスト


csv_file = "hand_data.csv"
cap = cv2.VideoCapture(0)
last_timestamp_ms = 0

# 収集対象のキー（必要に応じて文字を増やせます）
target_keys = {ord("a"): "a", ord("i"): "i", ord("u"): "u", ord("e"): "e", ord("o"): "o"}

with vision.HandLandmarker.create_from_options(options) as landmarker:
  while cap.isOpened():
    success, frame = cap.read()
    if not success:
      break

    frame = cv2.flip(frame, 1)
    h, w, _ = frame.shape
    image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=image_rgb)

    timestamp_ms = int(time.time() * 1000)
    if timestamp_ms <= last_timestamp_ms:
      timestamp_ms = last_timestamp_ms + 1
    last_timestamp_ms = timestamp_ms

    results = landmarker.detect_for_video(mp_image, timestamp_ms)
    key = cv2.waitKey(5) & 0xFF

    if results.hand_landmarks:
      hand_landmarks = results.hand_landmarks[0]
      # 関節点を描画
      for lm in hand_landmarks:
        cv2.circle(frame, (int(lm.x * w), int(lm.y * h)), 5, (0, 255, 0), -1)

      # 対応するキーが押されたらCSVに追記保存
      if key in target_keys:
        label = target_keys[key]
        features = normalize_landmarks(hand_landmarks)
        with open(csv_file, mode="a", newline="", encoding="utf-8") as f:
          writer = csv.writer(f)
          writer.writerow([label] + features)
        print(f"Saved: {label}")
        cv2.putText(
            frame,
            f"SAVED: {label}",
            (20, 50),
            cv2.FONT_HERSHEY_SIMPLEX,
            1.2,
            (0, 0, 255),
            3,
        )

    cv2.imshow("Collect Hand Data (Press a,i,u,e,o / q to quit)", frame)
    if key == ord("q") or key == 27:
      break

cap.release()
cv2.destroyAllWindows()