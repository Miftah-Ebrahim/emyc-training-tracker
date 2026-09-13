"use client";

import Link from "next/link";
import { ArrowLeft, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CertificateData {
  enrollmentId: string;
  traineeId: string;
  traineeName: string;
  traineeCode: string;
  courseTitle: string;
  courseCode: string;
  cohortName: string;
  branchName: string;
  branchCode: string;
  branchCity: string | null;
  startDate: string;
  endDate: string;
  completedAt: string;
  completedModules: number;
  totalModules: number;
  avgPracticalScore: number | null;
  avgTheoreticalScore: number | null;
  serial: string;
  qrDataUrl: string;
}

export function CertificateView({ data }: { data: CertificateData }) {
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-6 print:bg-white print:p-0">
      <style>{`@page { size: A4 landscape; margin: 10mm; }`}</style>

      {/* Non-printable Action Toolbar */}
      <div className="mx-auto mb-5 flex max-w-[1050px] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/trainees/${data.traineeId}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted"
        >
          <ArrowLeft className="size-4" />
          Back to Trainee
        </Link>

        <Button
          type="button"
          onClick={() => window.print()}
          className="h-9 gap-2"
        >
          <Printer className="size-4" />
          Print / Download PDF
        </Button>
      </div>

      {/* Landscape A4 Swiss-Minimalist Certificate */}
      <div className="mx-auto max-w-[1050px] bg-white text-slate-950 shadow-none print:max-w-none print:w-full">
        <div className="border-2 border-slate-900 p-2">
          <div className="flex min-h-[670px] flex-col justify-between border border-slate-400 px-8 py-8 sm:px-12 sm:py-10 print:min-h-[180mm]">
            {/* Top Emblem & Header */}
            <div className="flex items-start justify-between gap-6 border-b border-slate-200 pb-5">
              <div className="flex items-center gap-3">
                <div className="flex size-12 items-center justify-center border-2 border-slate-900 bg-slate-900 text-white">
                  <ShieldCheck className="size-6" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-600">
                    EMYC Training Operations
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {data.branchName} ({data.branchCode})
                    {data.branchCity ? ` · ${data.branchCity}` : ""}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  Certificate Serial
                </p>
                <p className="font-mono text-xs font-bold text-slate-900">
                  {data.serial}
                </p>
              </div>
            </div>

            {/* Center Body */}
            <div className="my-auto space-y-6 py-6 text-center">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.35em] text-slate-500">
                  Official Academic &amp; Vocational Credential
                </p>
                <h1 className="text-3xl font-bold tracking-[0.12em] text-slate-950 sm:text-4xl">
                  CERTIFICATE OF COMPLETION
                </h1>
              </div>

              <p className="text-sm text-slate-600">This certifies that</p>

              <div className="space-y-1.5">
                <p className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                  {data.traineeName}
                </p>
                <p className="inline-block border border-slate-300 bg-slate-50 px-3 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  ID: {data.traineeCode}
                </p>
              </div>

              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-700">
                has successfully fulfilled all practical and theoretical
                requirements of the training program
              </p>

              <div className="space-y-1">
                <p className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                  {data.courseTitle}
                </p>
                <p className="text-sm font-medium text-slate-600">
                  Cohort: {data.cohortName} · Course Code:{" "}
                  <span className="font-mono">{data.courseCode}</span>
                </p>
              </div>

              {/* Metadata Grid */}
              <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 border-y border-slate-200 py-4 text-left sm:grid-cols-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Training Period (GC)
                  </p>
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    {data.startDate} – {data.endDate}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Completion Date (GC)
                  </p>
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    {data.completedAt}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Curriculum
                  </p>
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    {data.completedModules}/{data.totalModules} Modules Completed
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Average Scores
                  </p>
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    P: {data.avgPracticalScore ?? "—"} · T:{" "}
                    {data.avgTheoreticalScore ?? "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Signatures & Verification QR */}
            <div className="flex flex-col items-end justify-between gap-6 pt-4 sm:flex-row">
              <div className="grid w-full flex-1 grid-cols-1 gap-8 sm:grid-cols-2">
                <div className="space-y-1.5 pt-6">
                  <div className="border-t border-slate-900 pt-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      EMYC Program Director
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Headquarters Verification
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-6">
                  <div className="border-t border-slate-900 pt-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Branch Coordinator / Amir
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {data.branchName} ({data.branchCode})
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 border border-slate-200 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={data.qrDataUrl}
                  alt={`Verification QR for ${data.serial}`}
                  className="size-20 object-contain"
                />
                <div className="max-w-36 space-y-0.5 text-[10px] text-slate-600">
                  <p className="font-bold uppercase tracking-wider text-slate-900">
                    Verify Credential
                  </p>
                  <p className="font-mono break-all">{data.traineeCode}</p>
                  <p className="font-mono">{data.completedAt}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
