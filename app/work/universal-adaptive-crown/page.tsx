import type { Metadata } from "next";
import CrownLab from "./CrownLab";

export const metadata: Metadata = {
  title: "Universal Adaptive Crown — Josh Rosenkranz",
  description:
    "An interactive laboratory for a tactile navigation dial, with live tuning for touch, scrolling, materials, and clutch behavior.",
  alternates: { canonical: "/work/universal-adaptive-crown" },
  openGraph: {
    title: "Universal Adaptive Crown — Josh Rosenkranz",
    description: "Try the interactive Crown and tune how it feels.",
    url: "/work/universal-adaptive-crown",
    type: "website",
  },
};

export default function UniversalAdaptiveCrownPage() {
  return <CrownLab />;
}
