"use client";

import { FileText, Globe } from "lucide-react";
import type { RouteType } from "@/types/chat";

interface RouteBadgeProps {
  route: RouteType | null;
}

export function RouteBadge({ route }: RouteBadgeProps) {
  if (!route) return null;

  const isWeb = route === "web";

  return (
    <span
      className={
        isWeb
          ? "inline-flex items-center gap-1.5 rounded-full border border-[#EED08B] bg-[#FEF3D9] px-2.5 py-0.5 text-xs font-medium text-[#854D0E]"
          : "inline-flex items-center gap-1.5 rounded-full border border-[#C5D8BA] bg-[#EBF2E6] px-2.5 py-0.5 text-xs font-medium text-[#2D4F27]"
      }
    >
      {isWeb ? (
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{isWeb ? "Web" : "Document"}</span>
    </span>
  );
}
