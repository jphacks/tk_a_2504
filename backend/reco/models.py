# backend/reco/models.py
import os
from typing import List, Dict
import numpy as np
import torch
import torch.nn as nn

class NMF(nn.Module):
    def __init__(self, n_users: int, n_items: int, d: int = 64):
        super().__init__()
        self.user = nn.Embedding(n_users, d)
        self.item = nn.Embedding(n_items, d)
        self.mlp = nn.Sequential(
            nn.Linear(d * 2, 128), nn.ReLU(),
            nn.Linear(128, 64),     nn.ReLU(),
            nn.Linear(64, 1),
        )

    def forward(self, u: torch.Tensor, i: torch.Tensor) -> torch.Tensor:
        ue, ie = self.user(u), self.item(i)
        return self.mlp(torch.cat([ue, ie], dim=-1)).squeeze(-1)

class Recommender:
    def __init__(self, store: str):
        # users/items のIDマップ読み込み
        self.users = np.load(os.path.join(store, "users.npy"), allow_pickle=True).tolist()
        self.items = np.load(os.path.join(store, "items.npy"), allow_pickle=True).tolist()
        self.uid2idx: Dict[str, int] = {u: i for i, u in enumerate(self.users)}

        # 学習済みチェックポイント読み込み（train_nmf.py 準拠）
        ckpt = torch.load(os.path.join(store, "nmf.pt"), map_location="cpu")
        n_users = ckpt.get("n_users", len(self.users))
        n_items = ckpt.get("n_items", len(self.items))
        dim     = ckpt.get("dim", 64)

        model = NMF(n_users=n_users, n_items=n_items, d=dim)
        model.load_state_dict(ckpt["state_dict"])
        model.eval()
        self.model = model

    def topk_for_user(self, uid: str, k: int = 20) -> List[str]:
        if not self.items:
            return []
        k = max(0, min(k, len(self.items)))

        # コールドスタート：学習に登場しないユーザーは先頭から
        if uid not in self.uid2idx:
            return [str(x) for x in self.items[:k]]

        uidx = torch.tensor([self.uid2idx[uid]], dtype=torch.long)
        iidx = torch.arange(len(self.items), dtype=torch.long)
        with torch.no_grad():
            scores = self.model(uidx.repeat(len(iidx)), iidx).cpu().numpy()

        # 上位k件のインデックスをスコア順で取得
        top_idx = np.argpartition(-scores, k-1)[:k]
        top_idx = top_idx[np.argsort(-scores[top_idx])]
        return [str(self.items[i]) for i in top_idx.tolist()]