# TasukeAi - 助け合いWebアプリ

お金ではなく"想い"でつながる助け合いプラットフォーム。AI推薦とAIライティング支援を搭載したプロトタイプ。

## 主な機能

### ✨ AI機能
- **AIマッチング推薦**: ユーザーの得意ジャンル、距離、締切などから最適な依頼を推薦
- **AIライティング支援**: 依頼作成時にタイトル案生成、要約、丁寧化、短縮など

### 📱 コア機能
- **依頼投稿**: 対面/非対面の依頼を作成
- **応募・承認**: 依頼への応募と承認システム
- **チャット**: マッチング後のコミュニケーション
- **評価システム**: 完了後の相互評価
- **ポイント制**: 金銭ではなくアプリ内ポイント（ありがとうpt）で循環
- **信頼レベル**: ユーザーの信頼度を可視化

## 技術スタック

### フロントエンド
- React 18 + TypeScript
- Tailwind CSS
- Lucide React (アイコン)
- Vite

### バックエンド
- **FastAPI** (Python)
- Pydantic v2
- Python-JOSE (JWT認証)
- Passlib (パスワードハッシュ)
- Uvicorn (ASGIサーバー)

### データベース
- Supabase (PostgreSQL)
- Row Level Security (RLS)

## クイックスタート

### 前提条件

- Node.js 18以上
- Python 3.9以上
- pip

### 1. 環境変数の確認

`.env` ファイルにSupabaseとFastAPIの接続情報が設定されています:

```bash
# Frontend
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_URL=http://localhost:8000

# Backend
SUPABASE_URL=your-supabase-url
SUPABASE_KEY=your-anon-key
JWT_SECRET_KEY=your-secret-key
```

### 2. バックエンドの起動

```bash
cd backend

# Python仮想環境を作成（初回のみ）
python3 -m venv venv

# 仮想環境をアクティベート
# macOS/Linux:
source venv/bin/activate
# Windows:
# venv\Scripts\activate

# 依存関係をインストール
pip install -r requirements.txt

# サーバーを起動
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

または、スクリプトを使用:

```bash
cd backend
chmod +x start.sh
./start.sh
```

バックエンドは `http://localhost:8000` で起動します。
APIドキュメントは `http://localhost:8000/docs` で確認できます。

### 3. フロントエンドの起動

別のターミナルで:

```bash
# プロジェクトルートディレクトリで
npm install
npm run dev
```

ブラウザで `http://localhost:5173` を開きます。

### 4. テストユーザー

デモデータとして以下のユーザーが登録されています:

| メールアドレス | パスワード | 名前 | 特徴 |
|---------------|-----------|------|------|
| tanaka@example.com | password123 | 田中太郎 | IT相談が得意 |
| suzuki@example.com | password123 | 鈴木花子 | 買い物・ペット得意 |
| sato@example.com | password123 | 佐藤健 | 引越し・掃除得意 |

注: デモデータはバックエンド側で認証するため、上記のユーザーでログインできます。新規ユーザーはUI上から登録してください。

## API構成

FastAPIバックエンドは以下のエンドポイントを提供:

### 認証 (`/auth`)
- `POST /auth/register` - 新規登録
- `POST /auth/login` - ログイン
- `GET /auth/me` - 現在のユーザー情報取得

### 投稿 (`/posts`)
- `GET /posts` - 依頼一覧取得（フィルタリング対応）
- `GET /posts/{id}` - 依頼詳細取得
- `POST /posts` - 依頼作成
- `DELETE /posts/{id}` - 依頼削除

### 応募 (`/applications`)
- `POST /applications/posts/{post_id}/apply` - 依頼に応募
- `GET /applications/posts/{post_id}` - 応募一覧取得
- `POST /applications/{id}/approve` - 応募承認

### チャット (`/chats`)
- `GET /chats/{post_id}/messages` - メッセージ一覧取得
- `POST /chats/{post_id}/messages` - メッセージ送信
- `POST /chats/{post_id}/complete` - 依頼完了
- `POST /chats/{post_id}/rate` - 評価送信

### AI機能 (`/ai`)
- `GET /ai/recommendations` - AIおすすめ依頼取得
- `POST /ai/writing-assist` - AIライティング支援

### ジャンル (`/genres`)
- `GET /genres` - ジャンル一覧取得

詳細なAPIドキュメントは `http://localhost:8000/docs` で確認できます（Swagger UI）。

## 画面一覧

1. **依頼一覧** (`/`)
   - Twitter風カードUI
   - AIおすすめ依頼セクション
   - フィルタ機能（ジャンル、締切、報酬など）

2. **対面依頼マップ** (`/map`)
   - 地図上にピン表示（MapLibre GL JS統合予定）
   - 連動リスト表示

3. **依頼詳細** (`/detail/:id`)
   - 依頼の詳細情報
   - 応募フォーム
   - 依頼主は応募者一覧と承認機能

4. **依頼作成** (`/post`)
   - フォーム入力
   - AIライティング支援パネル
   - タイトル案生成、要約、丁寧化、短縮機能

5. **チャット** (`/chat/:threadId`)
   - リアルタイムメッセージング
   - 依頼完了と相互評価

## データベーススキーマ

主要なテーブル:

- `users` - ユーザー認証情報
- `profiles` - ユーザープロフィール（ポイント、信頼レベル等）
- `posts` - 依頼投稿
- `genres` - ジャンル
- `applications` - 応募
- `matches` - マッチング成立
- `chats` - チャットスレッド
- `messages` - メッセージ
- `ratings` - 評価
- `point_transactions` - ポイント取引履歴

## ポイントシステム

- 新規登録時: 100pt付与
- 基本報酬: 10pt（システム負担）
- 上乗せ報酬: 0〜100pt（依頼主が設定）
- 承認時: 上乗せ分を予約（依頼主のポイントから引かれる）
- 完了時: 受け手に合計報酬（10 + 上乗せ）を付与

## AIロジック

### ① AIマッチング推薦

スコアリング式:
```
スコア = w1×タグ一致 + w2×距離逆数 + w3×締切近さ + w4×過去成功ジャンル + w5×信頼Lv
```

重み: `w1=4, w2=3, w3=2, w4=3, w5=1`

理由文を自然言語で生成し、説明可能性を確保。

### ② AIライティング支援

- **タイトル案**: 5つの候補を生成
- **要約**: 140字に要約
- **丁寧化**: 敬体・丁寧調に変換
- **短縮**: 意味保持で50%短縮
- **危険検知**: 電話番号、SNS IDなど個人情報を検知して警告

## セキュリティ

- JWT認証（FastAPI）
- Supabase Row Level Security (RLS) で全テーブル保護
- パスワードはbcryptでハッシュ化
- 所有者のみが依頼編集・削除可能
- チャットは参加者のみアクセス可能
- ポイント予約システムで不正防止

## プロジェクト構成

```
.
├── backend/              # FastAPIバックエンド
│   ├── api/             # APIルート
│   │   ├── auth_routes.py
│   │   ├── post_routes.py
│   │   ├── application_routes.py
│   │   ├── chat_routes.py
│   │   ├── ai_routes.py
│   │   └── genre_routes.py
│   ├── main.py          # FastAPIアプリケーション
│   ├── auth.py          # 認証ロジック
│   ├── models.py        # Pydanticモデル
│   ├── database.py      # Supabase接続
│   ├── config.py        # 設定
│   └── requirements.txt # Python依存関係
├── src/                 # Reactフロントエンド
│   ├── components/      # UIコンポーネント
│   ├── pages/           # ページコンポーネント
│   ├── lib/             # ライブラリ（API、認証）
│   └── types/           # TypeScript型定義
├── supabase/            # データベースマイグレーション
└── .env                 # 環境変数
```

## ビルド

```bash
npm run build
```

ビルド成果物は `dist/` ディレクトリに出力されます。

## 開発

### フロントエンド開発

```bash
npm run dev
```

### バックエンド開発

```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload
```

ホットリロードが有効になり、コード変更時に自動的にサーバーが再起動します。

## 今後の拡張予定

- MapLibre GL JSによる地図統合
- リアルタイム通知（WebSocket）
- プロフィールページ完全実装
- バッジ・称号システムの自動付与
- 通報・ブロック機能
- ポイント交換所（装飾アイテム）

## トラブルシューティング

### CORS エラー

バックエンドの `main.py` で CORS 設定を確認してください。フロントエンドのURLが許可されているか確認。

### 認証エラー

1. `.env` ファイルの `JWT_SECRET_KEY` が設定されているか確認
2. ブラウザのlocalStorageをクリアして再度ログイン

### データベース接続エラー

1. Supabase URLとキーが正しいか確認
2. Supabaseプロジェクトが起動しているか確認

## ライセンス

MIT

---

**TasukeAi** - 想いでつながる、新しい助け合いの形
