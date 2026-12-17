import type { Metadata } from "next";
import CrownLab from "./CrownLab";
import { resolveGuide, resolveHistoryTab } from "./content";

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

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: SearchParams[string]) {
  return Array.isArray(value) ? value[0] : value;
}

export default function UniversalAdaptiveCrownPage({ searchParams }: { searchParams: SearchParams }) {
  const historyTab = resolveHistoryTab(firstValue(searchParams.history), firstValue(searchParams.tab));
  const guide = resolveGuide(firstValue(searchParams.guide), historyTab);
  return <CrownLab initialHistoryTab={historyTab} initialGuide={guide}
    initialFullScreen={guide || firstValue(searchParams.test) === 'fullscreen'} />;
}
