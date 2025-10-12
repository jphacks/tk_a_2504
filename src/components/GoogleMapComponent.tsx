import { GoogleMap, Marker, InfoWindow, useJsApiLoader } from "@react-google-maps/api";
import { useState } from "react";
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

  const [activePostId, setActivePostId] = useState<string | null>(null);

  if (!isLoaded) {
    return (
      <div className="rounded-xl h-[400px] flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">地図を読み込み中…</p>
      </div>
    );
  }

  // 青ピンアイコン
  const icon: google.maps.Icon = {
    url: "http://maps.google.com/mapfiles/ms/icons/blue-dot.png",
    scaledSize: new google.maps.Size(40, 40),
  };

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
          icon={icon}
          onClick={() => setActivePostId(post.id)}
        />
      ))}

      {activePostId && (
        (() => {
          const post = locPosts.find(p => p.id === activePostId);
          if (!post) return null;
          return (
            <InfoWindow
              position={{ lat: post.lat!, lng: post.lng! }}
              onCloseClick={() => setActivePostId(null)}
            >
              <div className="max-w-xs">
                <h3 className="font-bold text-gray-900 mb-1">{post.title}</h3>
                <p className="text-sm text-gray-600 line-clamp-3">{post.description}</p>
                <button
                  className="mt-2 text-sm text-blue-600 hover:underline"
                  onClick={() => onPostClick(post.id)}
                >
                  詳細を見る
                </button>
              </div>
            </InfoWindow>
          );
        })()
      )}
    </GoogleMap>
  );
}