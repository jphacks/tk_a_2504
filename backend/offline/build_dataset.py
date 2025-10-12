import os
import random
import numpy as np
from supabase import create_client
from dotenv import load_dotenv
from collections import defaultdict
from pathlib import Path

# .env 読み込み（プロジェクトルートから相対）
load_dotenv("backend/.env")

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")  # あなたの .env のキー名に合わせる

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError("環境変数 SUPABASE_URL / SUPABASE_KEY が見つかりません")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

def fetch_positive_pairs():
    """
    正例 (user_id, post_id) のペアを返す。
    - applications: (applicant_id, post_id)
    - messages: (sender_id, chat_id) を chats.post_id に変換して (sender_id, post_id)
    """
    pairs = []

    # --- 1) applications（応募） ---
    # スキーマに合わせてカラム名が違う場合は修正してください
    apps_resp = supabase.table("applications").select("applicant_id, post_id").execute()
    apps = apps_resp.data or []
    for r in apps:
        u = r.get("applicant_id")
        p = r.get("post_id")
        if u and p:
            pairs.append((u, p))

    # --- 2) chats マップ {chat_id -> post_id} ---
    chats_resp = supabase.table("chats").select("id, post_id").execute()
    chats = chats_resp.data or []
    chat2post = {}
    for c in chats:
        cid = c.get("id")
        pid = c.get("post_id")
        if cid and pid:
            chat2post[cid] = pid

    # --- 3) messages（チャット送信を正例に） ---
    # messages に post_id は無いので chat_id 経由で post_id を引く
    msgs_resp = supabase.table("messages").select("sender_id, chat_id").execute()
    msgs = msgs_resp.data or []
    for r in msgs:
        u = r.get("sender_id")
        cid = r.get("chat_id")
        if not u or not cid:
            continue
        p = chat2post.get(cid)
        if p:
            pairs.append((u, p))

    return pairs

def main():
    pos_pairs = fetch_positive_pairs()
    if not pos_pairs:
        print("positive pairs = 0。applications/messages にデータが無いか、RLSに弾かれている可能性があります。")
    users = sorted(list({u for u, _ in pos_pairs}))
    items = sorted(list({i for _, i in pos_pairs}))

    uid2idx = {u: i for i, u in enumerate(users)}
    iid2idx = {p: i for i, p in enumerate(items)}
    pos_idx = [(uid2idx[u], iid2idx[i]) for (u, i) in pos_pairs]

    # ---- 負例サンプリング（ユーザー毎に未接触の投稿をサンプル）----
    I = len(items)
    neg_idx = []
    by_user = defaultdict(set)
    for u, i in pos_idx:
        by_user[u].add(i)

    for u in by_user:
        # 1ユーザーあたり負例5件（適宜調整）
        tries = 0
        added = 0
        while added < 5 and I > 0 and tries < 100:
            j = random.randrange(I)
            if j not in by_user[u]:
                neg_idx.append((u, j))
                added += 1
            tries += 1

    # ---- 保存先（リポジトリ内に保存）----
    root = Path(__file__).resolve().parents[1]  # backend/
    store = root / "model_store"
    store.mkdir(parents=True, exist_ok=True)

    np.save(store / "users.npy", np.array(users, dtype=object))
    np.save(store / "items.npy", np.array(items, dtype=object))
    np.save(store / "pos.npy",   np.array(pos_idx, dtype=np.int64))
    np.save(store / "neg.npy",   np.array(neg_idx, dtype=np.int64))

    print(f"dataset saved to {store}")
    print(f"users={len(users)}, items={len(items)}, pos={len(pos_idx)}, neg={len(neg_idx)}")

if __name__ == "__main__":
    main()