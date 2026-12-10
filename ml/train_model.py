import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report
import joblib
import os

# 1. ファイルの場所を指定
DATA_PATH = "ml/hand_data.csv"
MODEL_PATH = "ml/yubimoji_model.pkl"

def main():
    # CSVがあるかチェック
    if not os.path.exists(DATA_PATH):
        print(f"エラー: {DATA_PATH} が見つかりません。先にデータを収集してください。")
        return

    # 2. データの読み込み
    print("データを読み込んでいます...")
    df = pd.read_csv(DATA_PATH)
    
    # 正解ラベルの列（'label'）と、座標データ（それ以外）に分ける
    # ※もしCSVの正解列名が 'label' 以外の場合はここを書き換えます
    X = df.drop("label", axis=1)
    y = df["label"]

    print(f"読み込んだデータ数: {len(df)}件 / 文字の種類: {y.nunique()}種類")

    # 3. 勉強用（8割）とテスト用（2割）に分割
    # stratify=y をつけると、50音すべての文字が偏りなく8:2に分かれます
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # 4. RandomForest（100本の決定木）で学習
    print("AI（RandomForest）を学習中...")
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)

    # 5. 実力テストと結果表示
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"\n★ 全体の正解率: {accuracy * 100:.2f}%\n")

    # 50音それぞれの文字ごとの成績表を表示（苦手な文字がわかる）
    print("--- 文字ごとの詳しい成績 ---")
    print(classification_report(y_test, y_pred))

    # 6. 学習済みモデルを保存
    joblib.dump(model, MODEL_PATH)
    print(f"完了！モデルを {MODEL_PATH} に保存しました。")

if __name__ == "__main__":
    main()