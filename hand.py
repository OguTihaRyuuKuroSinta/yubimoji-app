import cv2
import mediapipe as mp

# MediaPipeの手部検出モジュールのセットアップ
mp_hands = mp.solutions.hands
mp_drawing = mp.solutions.drawing_utils

# Webカメラの起動
cap = cv2.VideoCapture(0)

# ウィンドウを作成し、フルスクリーン（全画面）に設定
window_name = 'Hand Tracking'
cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
cv2.setWindowProperty(window_name, cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN)

with mp_hands.Hands(
    max_num_hands=2,             # 検出する手の最大数
    min_detection_confidence=0.5, # 検出の信頼度閾値
    min_tracking_confidence=0.5   # トラッキングの信頼度閾値
) as hands:
    
    while cap.isOpened():
        success, frame = cap.read()
        if not success:
            print("カメラ映像を取得できませんでした。")
            break

        # 鏡のように操作しやすくするため左右反転
        frame = cv2.flip(frame, 1)

        # BGRからRGBへ変換
        image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        # 認識処理の実行
        results = hands.process(image_rgb)

        # 関節のランドマークを描画
        if results.multi_hand_landmarks:
            for hand_landmarks in results.multi_hand_landmarks:
                mp_drawing.draw_landmarks(
                    frame,
                    hand_landmarks,
                    mp_hands.HAND_CONNECTIONS
                )
                
                # 人差し指の先端 (ID=8) に丸を描画
                h, w, _ = frame.shape
                index_finger_tip = hand_landmarks.landmark[8]
                cx, cy = int(index_finger_tip.x * w), int(index_finger_tip.y * h)
                cv2.circle(frame, (cx, cy), 10, (0, 255, 0), cv2.FILLED)

        # 全画面ウィンドウに表示
        cv2.imshow(window_name, frame)

        # ESCキーまたは 'q' キーで終了
        key = cv2.waitKey(5) & 0xFF
        if key == 27 or key == ord('q'):
            break

cap.release()
cv2.destroyAllWindows()