import { useEffect, useState } from "react";
import { fetchMyMatches } from "../lib/api";
import { useNavigate } from "react-router-dom";

type MatchSummary = {
  post_id: string;
  match_id: string;
  title: string | null;
  status: string | null;
  partner_id: string;
  reserved_extra?: number | null;
  started_at?: string | null;
};

export default function Matches() {
  const [rows, setRows] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const nav = useNavigate();

  useEffect(() => {
    fetchMyMatches()
      .then((data) => setRows(data as MatchSummary[]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-4">Loading...</div>;
  if (rows.length === 0) return <div className="p-4">マッチはまだありません</div>;

  return (
    <div className="p-4 space-y-2">
      {rows.map((r) => (
        <button
          key={r.match_id}
          onClick={() => nav(`/chat?postId=${r.post_id}`)}
          className="w-full text-left cursor-pointer rounded-xl border p-3 hover:bg-gray-50"
        >
          <div className="text-sm text-gray-500">{r.status ?? "-"}</div>
          <div className="font-semibold">{r.title ?? "(無題)"}</div>
          <div className="text-sm">相手: {r.partner_id}</div>
        </button>
      ))}
    </div>
  );
}