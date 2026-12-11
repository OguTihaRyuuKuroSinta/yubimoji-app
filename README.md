# yubimoji-app

卒業制作：指文字学習＆脳トレゲーム（Webアプリ）

Webカメラに映った手を MediaPipe Hand Landmarker で検出し、21個の手のランドマーク（座標）を機械学習モデルに渡して、日本語の指文字を判定します。判定機能は FastAPI でAPI化し、Webアプリと連携します。

---

## 使用技術

| 分類 | 技術 |
|---|---|
| 言語 | Python / HTML / CSS / JavaScript |
| 手の検出 | MediaPipe Hand Landmarker |
| 機械学習 | scikit-learn / NumPy / OpenCV |
| API | FastAPI / Uvicorn |
| データベース | MySQL互換（TiDB Cloud） |
| バージョン管理 | Git / GitHub |

---

## フォルダ構成

```text
yubimoji-app/
├── api/                    # FastAPI（認識API）
├── ml/                     # 機械学習（データ収集・学習・テスト）
├── static/css/             # スタイルシート
├── templates/              # HTMLテンプレート
├── hand_landmarker.task    # MediaPipeの手検出モデル
├── predict.js              # フロント側の判定処理
├── requirements.txt        # Pythonの必要ライブラリ一覧
└── yubimoji-db.session.sql # DBのテーブル定義
```

---

## 環境構築（Windows）

### 1. リポジトリをクローンする

```
git clone https://github.com/OguTihaRyuuKuroSinta/yubimoji-app.git
cd yubimoji-app
```

### 2. 仮想環境を作って有効にする

```
python -m venv .venv
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
.venv\Scripts\Activate.ps1
```

ターミナルの先頭に `(.venv)` と表示されればOKです。

### 3. ライブラリをインストールする

```
pip install -r requirements.txt
```

### 4. VSCodeのDB接続設定（.vscode/settings.json）を用意する

`.vscode/settings.json` は人によって内容が違うため、**Gitでは共有していません**（`.gitignore` で除外）。
接続先などの情報は、DB担当に直接聞いてください。**パスワードや接続情報をGitHubやチャットに書かないこと。**

#### ⚠ settings.json が消えたときは

2026年12月に、`.vscode/settings.json` をGitの管理から外しました。
そのため、**それ以前にクローンしたPC（自宅のPCなど）**で、最新のmainやmainを取り込んだブランチを pull / merge すると、そのPCの `settings.json` が自動で削除されます。

**pull / merge の前に、`.vscode/settings.json` をデスクトップなどにコピーしておいてください。**

消えてしまったときは、次の手順で戻します。

1. `yubimoji-app` の直下に `.vscode` フォルダがなければ作る
2. バックアップしておいた `settings.json` を、その中に戻す
3. ソース管理の「変更」に `settings.json` が出てこないことを確認する（`.gitignore` で除外されているため）

バックアップがない場合は、GitHub管理担当に相談してください。

また、まだmainを取り込んでいない古いブランチに切り替えようとすると、「ローカルの変更が上書きされます」「untracked file will be DELETED」などの警告が出ることがあります。**その場合は「強制」「破棄」系のボタンを押さずにキャンセルし、GitHub管理担当に相談してください。**

### 5. アプリを起動する

> TODO（要確認）：起動コマンドを記入する
> 例：`uvicorn api.main:app --reload`

---

## チーム開発ルール（要約）

### ⚠ 作業を始めたら、最初に必ずやること

**VSCodeを起動したら、コードを書く前に、必ず最新のmainを自分のブランチに取り込んでください。**

```
git switch main
git pull
git switch 自分のブランチ
git merge main
```

これをしないと、ほかの人の変更が自分のブランチに入っていないまま作業することになり、あとで Merge Conflict（同じ場所の変更がぶつかること）が起きやすくなります。
`CONFLICT` と表示されたら、自分で無理に直さず、GitHub管理担当に連絡してください。

### 基本の流れ

1. mainを最新にする：`git switch main` → `git pull`
2. 自分のブランチに切り替える：`git switch 自分のブランチ`
3. mainを取り込む：`git merge main`
4. 作業してcommit → `git push`
5. GitHubで Pull Request を作る（base: `main` ← compare: 自分のブランチ）
6. 班員1人に **Approve（承認）** してもらう
7. 「Merge pull request」でマージする
8. 全員がmainを最新にする

### 守ること

- **mainへの直接pushはできません**（GitHubの設定で禁止しています）。mainへの合流は必ずPull Request経由
- **他人のブランチを直接マージしない**。必ずmainを経由する
- **作業前に必ず最新のmainを自分のブランチに取り込む**
- レビューするときは「Review changes」→ **Approve** を選んで Submit review（「Close pull request」は押さない）
- パスワードなどの秘密情報はコミットしない（このリポジトリは公開されています）

### コミットしないファイル

| ファイル | 理由 |
|---|---|
| `.vscode/settings.json` | 人によって内容が違うため |
| `.venv/` | 各自が requirements.txt から作るため |
| `__pycache__/` | Pythonが自動で作るため |
| `.env` | 秘密情報を入れるため |

---

## 担当

| 担当 | ブランチ |
|---|---|
| GitHub管理・環境構築 | `kuroki/main` |
| API連携・座標処理 | `Ryuya/〜` |
| UI（HTML/CSS） | `Shinta` |
| データベース | `chihaya` |
| 手の認識・機械学習 | `ml` / `oguniiiii` |
