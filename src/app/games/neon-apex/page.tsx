import type { Metadata } from "next";
import { NeonApexGame } from "@/games/3d/racing/neon-apex/NeonApexGame";

export const metadata: Metadata = {
  title: "Neon Apex — Free Online Car Racing Game",
  description:
    "Race through a neon-lit highway, dodge traffic, collect credits and unleash nitro in Neon Apex, a free browser racing game.",
  openGraph: {
    title: "Neon Apex — Arcade Racing",
    description: "Own the night. Dodge traffic. Chase your record.",
    type: "website",
  },
};

export default function NeonApexPage() {
  return <NeonApexGame />;
}
