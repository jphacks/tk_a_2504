# backend/offline/train_nmf.py
import os
from pathlib import Path
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
from typing import Tuple

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


class NMF(nn.Module):
    def __init__(self, n_users: int, n_items: int, d: int = 64):
        super().__init__()
        self.user = nn.Embedding(n_users, d)
        self.item = nn.Embedding(n_items, d)
        self.mlp = nn.Sequential(
            nn.Linear(d * 2, 128),
            nn.ReLU(),
            nn.Linear(128, 64),
            nn.ReLU(),
            nn.Linear(64, 1),
        )

    def forward(self, u: torch.Tensor, i: torch.Tensor) -> torch.Tensor:
        ue, ie = self.user(u), self.item(i)
        return self.mlp(torch.cat([ue, ie], dim=-1)).squeeze(-1)


def make_loader(pos: np.ndarray, neg: np.ndarray, bs: int = 2048) -> DataLoader:
    """pos/neg は (uid_idx, item_idx) の int 配列"""
    X_u = np.concatenate([pos[:, 0], neg[:, 0]])
    X_i = np.concatenate([pos[:, 1], neg[:, 1]])
    y = np.concatenate([np.ones(len(pos), dtype=np.float32), np.zeros(len(neg), dtype=np.float32)])

    idx = np.random.permutation(len(y))
    u_t = torch.from_numpy(X_u[idx]).long()
    i_t = torch.from_numpy(X_i[idx]).long()
    y_t = torch.from_numpy(y[idx]).float()

    ds = TensorDataset(u_t, i_t, y_t)
    return DataLoader(ds, batch_size=bs, shuffle=True, drop_last=False)


def load_dataset(store: Path) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    users = np.load(store / "users.npy", allow_pickle=True)
    items = np.load(store / "items.npy", allow_pickle=True)
    pos = np.load(store / "pos.npy", allow_pickle=True)
    neg = np.load(store / "neg.npy", allow_pickle=True)
    return users, items, pos, neg


def main():
    # backend/ 直下の model_store を使う
    root = Path(__file__).resolve().parents[1]  # backend/
    store = root / "model_store"
    store.mkdir(parents=True, exist_ok=True)

    # 乱数シード（再現性）
    torch.manual_seed(42)
    np.random.seed(42)

    # データ読み込み
    try:
        users, items, pos, neg = load_dataset(store)
    except FileNotFoundError as e:
        raise SystemExit(
            f"[ERROR] 学習データが見つかりません。先に build_dataset.py を実行してください。\n{e}"
        )

    if len(users) == 0 or len(items) == 0:
        raise SystemExit("[ERROR] users / items が空です。十分なデータを作ってから再実行してください。")
    if len(pos) == 0 or len(neg) == 0:
        raise SystemExit("[ERROR] pos / neg が空です。build_dataset.py の生成ロジックを確認してください。")

    model = NMF(n_users=len(users), n_items=len(items), d=64).to(DEVICE)
    loader = make_loader(pos, neg, bs=2048)
    opt = torch.optim.Adam(model.parameters(), lr=1e-3)
    crit = nn.BCEWithLogitsLoss()

    epochs = 5
    for ep in range(epochs):
        model.train()
        total = 0.0
        n = 0
        for u, i, y in loader:
            u = u.to(DEVICE)
            i = i.to(DEVICE)
            y = y.to(DEVICE)

            opt.zero_grad()
            logits = model(u, i)
            loss = crit(logits, y)
            loss.backward()
            opt.step()

            total += loss.item() * len(y)
            n += len(y)

        print(f"epoch {ep + 1}/{epochs}  loss={total / max(n,1):.4f}")

    # 保存（同じ backend/model_store 配下に）
    out_path = store / "nmf.pt"
    torch.save(
        {
            "state_dict": model.state_dict(),
            "n_users": len(users),
            "n_items": len(items),
            "dim": 64,
        },
        out_path,
    )
    print(f"saved model to {out_path}")


if __name__ == "__main__":
    main()