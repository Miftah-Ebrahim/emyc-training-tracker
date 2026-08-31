"use client";

import { useState } from "react";
import { cn } from "cn";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SIZE_CLASSES = {
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-20 text-xl",
} as const;

export function TraineeAvatar({
  name,
  signedUrl,
  size = "md",
  className,
}: {
  name: string;
  signedUrl: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(signedUrl && failedUrl !== signedUrl);

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted font-semibold text-muted-foreground select-none",
        SIZE_CLASSES[size],
        className
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={signedUrl!}
          alt={name}
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(signedUrl)}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}
