// src/components/AddressInput.tsx
import { useEffect, useMemo, useRef, useState } from "react";

type Suggestion = {
  placeId: string;
  text: string;               // 表示用（メイン）
  secondaryText?: string;     // サブ（住所など）
};

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSelect: (args: { formatted: string; lat: number; lng: number; placeId?: string }) => void;
  placeholder?: string;
  className?: string;
  country?: string; // 例: "JP"
};

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string;

// ---------- API レスポンス最小型（any禁止） ----------
type MaybeText = { text?: string } | string | undefined;

type AutocompletePrediction = {
  placeId?: string;
  text?: MaybeText;
  structuredFormat?: {
    mainText?: MaybeText;
    secondaryText?: MaybeText;
  };
};

type AutocompleteItem = {
  placePrediction?: AutocompletePrediction;
};

type AutocompleteResponse = {
  suggestions?: AutocompleteItem[];
};

type PlaceDetailsResponse = {
  id?: string; // v1 は placeId ではなく id
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
};

// ---------- utils ----------
function useDebouncedValue<T>(val: T, ms = 300) {
  const [debounced, setDebounced] = useState(val);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(val), ms);
    return () => clearTimeout(t);
  }, [val, ms]);
  return debounced;
}

function getErrMsg(err: unknown) {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return "Unknown error";
  }
}

function readMaybeText(v: MaybeText): string {
  if (typeof v === "string") return v;
  return v?.text ?? "";
}

// ---------- Component ----------
export default function AddressInput({
  value, onChange, onSelect, placeholder, className, country = "JP",
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const debounced = useDebouncedValue(value, 250);

  // Autocomplete（Places API v1）
  useEffect(() => {
    const q = debounced.trim();
    if (!q) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    let aborted = false;

    (async () => {
      try {
        if (!API_KEY) throw new Error("Google Maps API キーが設定されていません");

        setLoading(true);
        setError(null);

        const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": API_KEY,
            // ★ 下位フィールドまで FieldMask を明示（400対策）
            "X-Goog-FieldMask":
              "suggestions.placePrediction.placeId," +
              "suggestions.placePrediction.text," +
              "suggestions.placePrediction.structuredFormat.mainText," +
              "suggestions.placePrediction.structuredFormat.secondaryText",
          },
          body: JSON.stringify({
            input: q,
            languageCode: "ja",
            includedRegionCodes: country ? [country] : undefined,
          }),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          console.error("[Places Autocomplete] HTTP", res.status, errText || "(no body)");
          throw new Error(`autocomplete ${res.status}`);
        }

        const data = (await res.json()) as AutocompleteResponse;
        if (aborted) return;

        const items: Suggestion[] = (data?.suggestions ?? []).reduce<Suggestion[]>((acc, s) => {
          const p = s.placePrediction;
          if (!p?.placeId) return acc;

          const main = readMaybeText(p.text);
          const sec = readMaybeText(p.structuredFormat?.secondaryText);

          acc.push({
            placeId: p.placeId,
            text: main,
            secondaryText: sec, // 空文字なら UI で非表示になる
          });
          return acc;
        }, []);

        setSuggestions(items);
        setOpen(items.length > 0);
      } catch (e: unknown) {
        if (!aborted) {
          setError(getErrMsg(e) || "候補の取得に失敗しました");
          setSuggestions([]);
          setOpen(false);
        }
      } finally {
        if (!aborted) setLoading(false);
      }
    })();

    return () => {
      aborted = true;
    };
  }, [debounced, country]);

  // 候補クリック → place 詳細取得 → 緯度経度を返す
  const handlePick = useMemo(
    () => async (s: Suggestion) => {
      try {
        if (!API_KEY) throw new Error("Google Maps API キーが設定されていません");

        setOpen(false);

        const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(s.placeId)}`;
        const res = await fetch(url, {
          headers: {
            "X-Goog-Api-Key": API_KEY,
            // ★ v1 は placeId ではなく id
            "X-Goog-FieldMask": "formattedAddress,location,id",
          },
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          console.error("[Places Details] HTTP", res.status, errText || "(no body)");
          throw new Error(`place ${res.status}`);
        }

        const place = (await res.json()) as PlaceDetailsResponse;

        const formatted = place?.formattedAddress ?? s.text;
        const lat = place?.location?.latitude;
        const lng = place?.location?.longitude;

        if (typeof lat === "number" && typeof lng === "number") {
          onChange(formatted);
          onSelect({ formatted, lat, lng, placeId: place?.id });
        } else {
          throw new Error("位置情報が取得できませんでした");
        }
      } catch (e: unknown) {
        setError(getErrMsg(e) || "場所の取得に失敗しました");
      }
    },
    [onChange, onSelect]
  );

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(!!e.target.value);
        }}
        onFocus={() => setOpen(suggestions.length > 0)}
        placeholder={placeholder ?? "例：東京都渋谷区…（候補から選択）"}
        className={
          className ??
          "w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
        }
        autoComplete="off"
      />

      {open && (
        <ul
          ref={listRef}
          className="absolute z-20 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-md max-h-72 overflow-auto"
        >
          {loading && <li className="px-4 py-3 text-sm text-gray-500">検索中…</li>}
          {!loading && suggestions.length === 0 && (
            <li className="px-4 py-3 text-sm text-gray-500">候補がありません</li>
          )}
          {!loading &&
            suggestions.map((s) => (
              <li
                key={s.placeId}
                className="px-4 py-3 cursor-pointer hover:bg-gray-50"
                onMouseDown={(e) => e.preventDefault()} // input blur防止
                onClick={() => handlePick(s)}
              >
                <div className="text-sm text-gray-900">{s.text}</div>
                {s.secondaryText && (
                  <div className="text-xs text-gray-500">{s.secondaryText}</div>
                )}
              </li>
            ))}
        </ul>
      )}

      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}