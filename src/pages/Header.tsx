import { useEffect, useState } from "react";
import { fetchNotifications, readNotification } from "../lib/api";

type NotificationRow = {
  id: string;
  user_id: string;
  type: string;
  title: string | null;
  body: string | null;
  ref_kind?: string | null;
  ref_id?: string | null;
  is_read: boolean;
  created_at: string; // ISO8601
};

export function HeaderBell() {
  const [notifs, setNotifs] = useState<NotificationRow[]>([]);
  const unread = notifs.filter((n) => !n.is_read).length;

  useEffect(() => {
    const load = () =>
      fetchNotifications()
        .then((d) => setNotifs(d as NotificationRow[]))
        .catch(() => {});
    load();
    const t = setInterval(load, 45000); // 45秒ごと
    return () => clearInterval(t);
  }, []);

  const markRead = async (id: string) => {
    await readNotification(id);
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  return (
    <div className="relative">
      <button className="relative">
        🔔
        {unread > 0 && (
          <span className="absolute -top-1 -right-2 text-xs bg-red-500 text-white rounded-full px-1">
            {unread}
          </span>
        )}
      </button>
      <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-auto rounded-xl border bg-white shadow">
        {notifs.length === 0 ? (
          <div className="p-3 text-sm text-gray-500">通知はありません</div>
        ) : (
          notifs.map((n) => (
            <div key={n.id} className="p-3 border-b last:border-0">
              <div className="font-medium">{n.title ?? "通知"}</div>
              <div className="text-sm text-gray-600">{n.body ?? ""}</div>
              {!n.is_read && (
                <button onClick={() => markRead(n.id)} className="mt-1 text-xs underline">
                  既読にする
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}