import pickle
import time
import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np

# 学習済みモデルの読み込み
with open("yubimoji_model.pkl", "rb") as f:
  model = pickle.load(f)

model_path = "hand_landmarker.task"
base_options = python.BaseOptions(model_asset_path=model_path)
options = vision.HandLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.VIDEO,
    num_hands=1,
    min_hand_detection_confidence=0.5,
)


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
  return np.array(coords).reshape(1, -1)


cap = cv2.VideoCapture(0)
last_timestamp_ms = 0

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

    if results.hand_landmarks:
      hand_landmarks = results.hand_landmarks[0]
      for lm in hand_landmarks:
        cv2.circle(frame, (int(lm.x * w), int(lm.y * h)), 5, (0, 255, 0), -1)

      # 予測と確率（信頼度）の計算
      features = normalize_landmarks(hand_landmarks)
      pred_label = model.predict(features)[0]
      confidence = np.max(model.predict_proba(features)) * 100

      # 信頼度が70%以上のときだけ判定結果を表示（誤判定防止）
      if confidence >= 70.0:
        text = f"Predict: {pred_label.upper()} ({confidence:.1f}%)"
        cv2.putText(
            frame, text, (20, 60), cv2.FONT_HERSHEY_SIMPLEX, 1.5, (255, 0, 0), 3
        )

    cv2.imshow("Yubimoji Recognition", frame)
    if (cv2.waitKey(5) & 0xFF) in [27, ord("q")]:
      break

cap.release()
cv2.destroyAllWindows()