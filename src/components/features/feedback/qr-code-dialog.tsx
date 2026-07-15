"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function QrCodeDialog({
  open,
  onOpenChange,
  cohortName,
  courseTitle,
  branchName,
  feedbackToken,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cohortName: string;
  courseTitle: string;
  branchName: string;
  feedbackToken: string;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [feedbackUrl, setFeedbackUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    const url = `${window.location.origin}/feedback/${feedbackToken}`;
    let cancelled = false;

    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setFeedbackUrl(url);
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeedbackUrl(url);
          setQrDataUrl(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [feedbackToken, open]);

  async function handleCopy() {
    if (!feedbackUrl) return;
    try {
      await navigator.clipboard.writeText(feedbackUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  const safeSlug = cohortName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Trainee Feedback QR Code</DialogTitle>
          <DialogDescription>
            {courseTitle} · {cohortName} ({branchName})
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          {qrDataUrl ? (
            <div className="rounded-lg border bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={`Feedback QR code for ${cohortName}`}
                className="size-56 object-contain"
              />
            </div>
          ) : (
            <div className="flex size-56 items-center justify-center rounded-lg border bg-muted/30 text-xs text-muted-foreground">
              Generating QR code...
            </div>
          )}

          {feedbackUrl ? (
            <p className="w-full break-all rounded-md border bg-muted/30 px-3 py-2 text-center font-mono text-xs text-muted-foreground">
              {feedbackUrl}
            </p>
          ) : null}
        </div>

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handleCopy}
            className="gap-1.5"
          >
            {copied ? (
              <>
                <Check className="size-4" />
                Copied Link
              </>
            ) : (
              <>
                <Copy className="size-4" />
                Copy Link
              </>
            )}
          </Button>

          {qrDataUrl ? (
            <a
              href={qrDataUrl}
              download={`emyc-feedback-qr-${safeSlug || "cohort"}.png`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Download className="size-4" />
              Download PNG
            </a>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
