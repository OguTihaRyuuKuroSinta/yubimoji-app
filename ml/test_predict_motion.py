import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import joblib
import numpy as np
import math
from collections import deque
from PIL import Image, ImageDraw, ImageFont

MODEL_TASK_PATH = "hand_landmarker.task"
MODEL_PATH = "ml/yubimoji_model.pkl"

# 濁音・半濁音・小文字の変換辞書
DAKUTEN_MAP = {
    "か": "が", "き": "ぎ", "く": "ぐ", "け": "げ", "こ": "ご",
    "さ": "ざ", "し": "じ", "す": "ず", "せ": "ぜ", "そ": "ぞ",
    "た": "だ", "ち": "ぢ", "つ": "づ", "て": "で", "と": "ど",
    "は": "ば", "ひ": "び", "ふ": "ぶ", "へ": "べ", "ほ": "ぼ",
}
HANDAKUTEN_MAP = {"は": "ぱ", "ひ": "ぴ", "ふ": "ぷ", "へ": "ぺ", "ほ": "ぽ"}
SMALL_MAP = {"あ": "ぁ", "い": "ぃ", "う": "ぅ", "え": "ぇ", "お": "ぉ", "つ": "っ", "や": "ゃ", "ゆ": "ゅ", "よ": "ょ"}

# 座標の前処理（学習時と同一）
def preprocess_landmarks(landmarks):
    base_x, base_y, base_z = landmarks[0].x, landmarks[0].y, landmarks[0].z
    coords = [[lm.x - base_x, lm.y - base_y, lm.z - base_z] for lm in landmarks]
    max_dist = max(math.sqrt(x**2 + y**2 + z**2) for x, y, z in coords) or 1.0
    normalized = []
    for x, y, z in coords:
        normalized.extend([x / max_dist, y / max_dist, z / max_dist])
    return normalized

# 動き（dx, dy）を組み合わせて最終文字を決める関数
def apply_motion_rules(base_char, wrist_history):
    if len(wrist_history) < 10:
        return base_char, "静止"

    # 10フレーム前（約0.3秒前）と現在の手首位置の差を計算
    old_x, old_y = wrist_history[0]
    curr_x, curr_y = wrist_history[-1]
    dx = curr_x - old_x  # プラスなら右へ移動、マイナスなら左へ移動
    dy = curr_y - old_y  # プラスなら下へ移動、マイナスなら上へ移動

    MOVE_THRESHOLD = 0.08  # 動きとみなすしきい値（画面幅の8%以上の移動）

    # 1. 上方向へのクイッという動き → 半濁音（ぱ行）
    if dy < -MOVE_THRESHOLD and base_char in HANDAKUTEN_MAP:
        return HANDAKUTEN_MAP[base_char], "上移動(半濁音)"

    # 2. 横方向へのスライド → 濁音（が・ざ・だ・ば行）
    if abs(dx) > MOVE_THRESHOLD and base_char in DAKUTEN_MAP:
        return DAKUTEN_MAP[base_char], "横移動(濁音)"

    # 3. 下方向への動き → 動きのある文字（「り」「を」「ん」）や小文字
    if dy > MOVE_THRESHOLD:
        if base_char == "お":
            return "を", "下移動(を)"
        if base_char == "う":
            return "り", "下移動(り)"
        if base_char in SMALL_MAP:
            return SMALL_MAP[base_char], "下移動(小文字)"

    # 4. 斜め（横＋縦）の大きな動き → 「の」「ん」
    if abs(dx) > MOVE_THRESHOLD * 0.7 and dy > MOVE_THRESHOLD * 0.7:
        if base_char in ("し", "い"):
            return "ん", "ノの字移動(ん)"
        if base_char in ("ひ", "の"):
            return "の", "円移動(の)"

    return base_char, "静止"

def draw_japanese_text(frame, text, position, font_size=36, color=(0, 255, 0)):
    img_pil = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(img_pil)
    try:
        font = ImageFont.truetype("meiryo.ttc", font_size)
    except IOError:
        font = ImageFont.load_default()
    draw.text(position, text, font=font, fill=color)
    return cv2.cvtColor(np.array(img_pil), cv2.COLOR_RGB2BGR)

def main():
    model = joblib.load(MODEL_PATH)

    base_options = python.BaseOptions(model_asset_path=MODEL_TASK_PATH)
    options = vision.HandLandmarkerOptions(
        base_options=base_options, num_hands=1,
        min_hand_detection_confidence=0.5, min_hand_presence_confidence=0.5
    )
    detector = vision.HandLandmarker.create_from_options(options)

    cap = cv2.VideoCapture(0)
    # 直近12フレーム分（約0.4秒）の手首(0番)の座標を記憶するリスト
    wrist_history = deque(maxlen=12)

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        frame = cv2.flip(frame, 1)
        h, w, _ = frame.shape
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame))

        display_text = "手を映してください..."
        text_color = (200, 200, 200)

        if result.hand_landmarks:
            landmarks = result.hand_landmarks[0]
            for lm in landmarks:
                cv2.circle(frame, (int(lm.x * w), int(lm.y * h)), 5, (0, 255, 0), -1)

            # 手首(0番)の生座標を履歴に追加
            wrist_history.append((landmarks[0].x, landmarks[0].y))

            # 1. AIで基本の形を判定
            features = preprocess_landmarks(landmarks)
            base_char = model.predict([features])[0]
            proba = model.predict_proba([features]).max() * 100

            # 2. 手首の動きを組み合わせて最終文字に変換
            final_char, motion_status = apply_motion_rules(base_char, wrist_history)

            display_text = f"判定: 【 {final_char} 】 ({motion_status} / {proba:.0f}%)"
            text_color = (0, 255, 100) if proba >= 70 else (255, 200, 0)
        else:
            wrist_history.clear()

        cv2.rectangle(frame, (0, 0), (w, 70), (0, 0, 0), -1)
        frame = draw_japanese_text(frame, display_text, (20, 12), font_size=32, color=text_color)

        cv2.imshow("Yubimoji Motion Predictor", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()
    detector.close()

if __name__ == "__main__":
    main()