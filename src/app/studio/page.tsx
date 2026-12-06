import type { Metadata } from "next";
import { Studio } from "@/anime/studio/Studio";

export const metadata: Metadata = {
  title: "Shoujo Reel Studio",
  description: "Script, wireframe and render one-minute vertical anime episodes",
};

export default function StudioPage() {
  return <Studio />;
}
