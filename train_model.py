import csv
import pickle
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

X = []  # 座標データ（42次元）
y = []  # 正解ラベル（'a', 'i', ...）

with open("hand_data.csv", mode="r", encoding="utf-8") as f:
  reader = csv.reader(f)
  for row in reader:
    if not row:
      continue
    y.append(row[0])
    X.append([float(val) for val in row[1:]])

X = np.array(X)
y = np.array(y)

# 学習用(80%)とテスト用(20%)に分割
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# ランダムフォレストで学習
model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

# テストデータで精度を確認
y_pred = model.predict(X_test)
acc = accuracy_score(y_test, y_pred)
print(f"テスト精度: {acc * 100:.2f}%")

# 学習済みモデルを保存
with open("yubimoji_model.pkl", "wb") as f:
  pickle.dump(model, f)
print("モデルを yubimoji_model.pkl に保存しました。")