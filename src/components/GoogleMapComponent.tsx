import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import type { Post } from "../types";

type Props = {
  posts: Post[];
  onPostClick: (postId: string) => void;
};

export default function GoogleMapComponent({ posts, onPostClick }: Props) {
  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY!,
  });

  // 投稿に位置がなければ東京駅を仮の中心
  const fallback = { lat: 35.681236, lng: 139.767125 };
  const locPosts = posts.filter(p => typeof p.lat === "number" && typeof p.lng === "number");

  if (!isLoaded) {
    return (
      <div className="rounded-xl h-[400px] flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">地図を読み込み中…</p>
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerStyle={{ width: "100%", height: "400px", borderRadius: "0.75rem" }}
      center={locPosts.length ? { lat: locPosts[0]!.lat!, lng: locPosts[0]!.lng! } : fallback}
      zoom={locPosts.length ? 12 : 11}
      onLoad={(map) => {
        // ピンが2つ以上なら全体にフィット
        if (locPosts.length >= 2) {
          const bounds = new window.google.maps.LatLngBounds();
          locPosts.forEach(p => bounds.extend({ lat: p.lat!, lng: p.lng! }));
          map.fitBounds(bounds);
        }
      }}
      options={{
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      }}
    >
      {locPosts.map(post => (
        <Marker
          key={post.id}
          position={{ lat: post.lat!, lng: post.lng! }}
          title={post.title}
          onClick={() => onPostClick(post.id)}
        />
      ))}
    </GoogleMap>
  );
}