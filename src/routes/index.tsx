import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const ImportedGame = lazy(() => import("@/components/imported-game/Game.jsx"));
export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Apex Overdrive — North Pole Winter Grand Prix" },
    { name: "description", content: "Race through 3D arcade tracks, customize your garage, and compete in Apex Overdrive." },
    { property: "og:title", content: "Apex Overdrive — North Pole Winter Grand Prix" },
    { property: "og:description", content: "3D arcade combat racing, custom cars, winter tracks, and multiplayer competition." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});
function Index() {
  const loading = <div className="apex-loading">Loading Apex Overdrive…</div>;
  return <div className="apex-game-root"><ClientOnly fallback={loading}><Suspense fallback={loading}><ImportedGame /></Suspense></ClientOnly></div>;
}
