import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import joblib
import numpy as np
import math
from PIL import Image, ImageDraw, ImageFont

# 1. ファイルのパス設定
MODEL_TASK_PATH = "hand_landmarker.task"
MODEL_PATH = "ml/yubimoji_model.pkl"

# 2. 座標の前処理（※collect_data.py と完全に同じ計算式！）
def preprocess_landmarks(landmarks):
    base_x, base_y, base_z = landmarks[0].x, landmarks[0].y, landmarks[0].z
    coords = []
    for lm in landmarks:
        coords.append([lm.x - base_x, lm.y - base_y, lm.z - base_z])

    max_dist = max(math.sqrt(x**2 + y**2 + z**2) for x, y, z in coords)
    if max_dist == 0:
        max_dist = 1.0

    normalized = []
    for x, y, z in coords:
        normalized.extend([x / max_dist, y / max_dist, z / max_dist])

    return normalized

# 3. 画面に日本語をきれいに描画する関数（OpenCVの文字化け対策）
def draw_japanese_text(frame, text, position, font_size=40, color=(0, 255, 0)):
    img_pil = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(img_pil)
    try:
        # Windows標準のメイリオフォントを使用
        font = ImageFont.truetype("meiryo.ttc", font_size)
    except IOError:
        font = ImageFont.load_default()
    draw.text(position, text, font=font, fill=color)
    return cv2.cvtColor(np.array(img_pil), cv2.COLOR_RGB2BGR)

def main():
    # 学習済みモデル（yubimoji_model.pkl）を読み込む
    print("モデルを読み込んでいます...")
    model = joblib.load(MODEL_PATH)

    # MediaPipeの準備
    base_options = python.BaseOptions(model_asset_path=MODEL_TASK_PATH)
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        num_hands=1,
        min_hand_detection_confidence=0.5,
        min_hand_presence_confidence=0.5
    )
    detector = vision.HandLandmarker.create_from_options(options)

    cap = cv2.VideoCapture(0)
    print("カメラを起動しました！手を映してください（[q]キーで終了）")

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        frame = cv2.flip(frame, 1)
        h, w, _ = frame.shape

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
        result = detector.detect(mp_image)

        display_text = "手を映してください..."
        text_color = (200, 200, 200)

        if result.hand_landmarks:
            landmarks = result.hand_landmarks[0]

            # 手の点を描画
            for lm in landmarks:
                cx, cy = int(lm.x * w), int(lm.y * h)
                cv2.circle(frame, (cx, cy), 5, (0, 255, 0), -1)

            # 前処理をしてAI（model）に判定させる！
            features = preprocess_landmarks(landmarks)
            pred_char = model.predict([features])[0]          # 予測した文字（例：「あ」）
            proba = model.predict_proba([features]).max() * 100 # 自信度（例：95.0%）

            display_text = f"判定: 【 {pred_char} 】（自信度: {proba:.0f}%）"
            text_color = (0, 255, 100) if proba >= 70 else (255, 200, 0)

        # 左上に黒背景の帯を引いて、日本語で見やすく表示
        cv2.rectangle(frame, (0, 0), (w, 70), (0, 0, 0), -1)
        frame = draw_japanese_text(frame, display_text, (20, 12), font_size=36, color=text_color)

        cv2.imshow("Yubimoji Test Predictor", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()
    detector.close()

if __name__ == "__main__":
    main()