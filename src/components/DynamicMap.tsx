"use client";

import dynamic from "next/dynamic";
import type { WasteReport } from "@/lib/types";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[420px] w-full items-center justify-center rounded border border-border bg-surface text-sm text-muted"
      aria-busy="true"
    >
      Loading Pokhara map...
    </div>
  ),
});

interface DynamicMapProps {
  mode: "view" | "pick";
  reports?: WasteReport[];
  selectedLat?: number | null;
  selectedLng?: number | null;
  onSelectLocation?: (lat: number, lng: number) => void;
  heightClassName?: string;
  detailBasePath?: string;
}

export function DynamicMap(props: DynamicMapProps) {
  return <LeafletMap {...props} />;
}
