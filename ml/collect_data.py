import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import csv
import os
import math

# 1. ファイルのパス設定
MODEL_TASK_PATH = "hand_landmarker.task"  # ルートフォルダにあるMediaPipeモデル
CSV_PATH = "ml/hand_data.csv"

# 2. 座標の前処理（位置と大きさのズレを消す計算）
def preprocess_landmarks(landmarks):
    # 手首（0番）を基準(0, 0, 0)にする（平行移動）
    base_x, base_y, base_z = landmarks[0].x, landmarks[0].y, landmarks[0].z
    coords = []
    for lm in landmarks:
        coords.append([lm.x - base_x, lm.y - base_y, lm.z - base_z])

    # 手首から一番遠い点までの距離を計算し、全体を割る（大きさの統一）
    max_dist = max(math.sqrt(x**2 + y**2 + z**2) for x, y, z in coords)
    if max_dist == 0:
        max_dist = 1.0

    normalized = []
    for x, y, z in coords:
        normalized.extend([x / max_dist, y / max_dist, z / max_dist])

    return normalized  # 63個の数字リスト

def main():
    # MediaPipe HandLandmarkerの準備
    base_options = python.BaseOptions(model_asset_path=MODEL_TASK_PATH)
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        num_hands=1,
        min_hand_detection_confidence=0.5,
        min_hand_presence_confidence=0.5
    )
    detector = vision.HandLandmarker.create_from_options(options)

    # CSVファイルがなければ1行目（ヘッダー）を作る
    if not os.path.exists(CSV_PATH):
        os.makedirs(os.path.dirname(CSV_PATH), exist_ok=True)
        with open(CSV_PATH, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            header = ["label"] + [f"{axis}{i}" for i in range(21) for axis in ("x", "y", "z")]
            writer.writerow(header)

    # 収集したい文字を入力（ターミナル欄に「あ」などと打ってEnter）
    target_label = input("収集する指文字を1文字入力してください（例: あ）: ").strip()
    if not target_label:
        print("文字が入力されなかったため終了します。")
        return

    cap = cv2.VideoCapture(0)
    saved_count = 0

    print("\n--- 操作方法 ---")
    print("・[Space] キー: 現在の手の形を1件保存（長押しで連続保存もOK）")
    print("・[q] キー    : 終了する")

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        # 鏡のように左右反転して見やすくする
        frame = cv2.flip(frame, 1)
        h, w, _ = frame.shape

        # MediaPipe用にRGBへ変換して手を探す
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
        result = detector.detect(mp_image)

        current_features = None

        # 手が見つかったら21個の点を画面に描画＆座標計算
        if result.hand_landmarks:
            landmarks = result.hand_landmarks[0]
            current_features = preprocess_landmarks(landmarks)

            for lm in landmarks:
                cx, cy = int(lm.x * w), int(lm.y * h)
                cv2.circle(frame, (cx, cy), 5, (0, 255, 0), -1)

        # 画面上にステータス表示（OpenCVは日本語が文字化けするため英語表記）
        status_text = f"Saved: {saved_count} | [SPACE]: Save | [Q]: Quit"
        cv2.putText(frame, status_text, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)

        cv2.imshow("Yubimoji Data Collector", frame)
        key = cv2.waitKey(1) & 0xFF

        # SpaceキーでCSVに1行追記
        if key == ord(" "):
            if current_features is not None:
                with open(CSV_PATH, "a", newline="", encoding="utf-8") as f:
                    writer = csv.writer(f)
                    writer.writerow([target_label] + current_features)
                saved_count += 1
                print(f"「{target_label}」を保存しました（合計: {saved_count}件）")
            else:
                print("手が検出されていません！カメラに手を映してください。")

        # qキーで終了
        elif key == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()
    detector.close()
    print(f"\n完了！「{target_label}」のデータを {saved_count}件 {CSV_PATH} に保存しました。")

if __name__ == "__main__":
    main()