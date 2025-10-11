from fastapi import APIRouter, HTTPException, Depends
from typing import Any
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="", tags=["shop"])


@router.get("/shop/items")
async def list_shop_items():
    db = get_db()
    res = db.table("shop_items").select("*").order("price", desc=False).execute()
    return res.data or []


@router.get("/shop/me/items")
async def list_my_items(current_user=Depends(get_current_user)):
    db = get_db()
    res = db.table("user_items").select("*, item:shop_items(*)").eq("user_id", current_user["id"]).execute()
    return res.data or []


@router.post("/shop/items/{item_id}/exchange")
async def exchange_item(item_id: str, current_user=Depends(get_current_user)):
    db = get_db()
    # fetch item
    item = db.table("shop_items").select("*").eq("id", item_id).maybe_single().execute()
    if not item or not getattr(item, "data", None):
        raise HTTPException(status_code=404, detail="Item not found")

    item = item.data

    profile = db.table("profiles").select("points").eq("user_id", current_user["id"]).maybe_single().execute()
    if not profile or not getattr(profile, "data", None):
        raise HTTPException(status_code=400, detail="Profile not found")

    if profile.data["points"] < item["price"]:
        raise HTTPException(status_code=400, detail="Insufficient points")

    # deduct points and insert user_item and transaction
    db.table("profiles").update({"points": profile.data["points"] - item["price"]}).eq("user_id", current_user["id"]).execute()
    db.table("user_items").insert({"user_id": current_user["id"], "item_id": item_id}).execute()
    db.table("point_transactions").insert({"user_id": current_user["id"], "delta": -item["price"], "reason": "EXCHANGE", "ref_id": item_id}).execute()

    return {"message": "Exchanged"}
