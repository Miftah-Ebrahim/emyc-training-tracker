"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookCheck,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  Users,
  X,
} from "lucide-react";
import { cn } from "cn";
import type { UserProfile } from "@/lib/auth";
import { signOutAction } from "@/app/(auth)/login/actions";
import { InstallPwaButton } from "@/components/pwa-register";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Trainees", href: "/trainees", icon: Users },
  { label: "Attendance", href: "/attendance", icon: ClipboardCheck },
  { label: "Progress", href: "/progress", icon: BookCheck },
  { label: "Feedback", href: "/feedback", icon: MessageSquare },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Admin", href: "/admin", icon: Shield, adminOnly: true },
];

function SidebarContent({
  profile,
  pathname,
  onNavigate,
}: {
  profile: UserProfile;
  pathname: string;
  onNavigate?: () => void;
}) {
  const [isPending, startTransition] = useTransition();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || profile.role === "super_admin"
  );

  function handleSignOut() {
    startTransition(async () => {
      await signOutAction();
    });
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex h-14 items-center gap-2.5 border-b px-4">
        <div className="flex size-8 items-center justify-center rounded-md border bg-muted/40">
          <Building2 className="size-4 text-foreground" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">
            EMYC Portal
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            Training Tracker
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <Separator />

      <div className="space-y-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-foreground">
              {profile.full_name}
            </p>
            <Badge variant={profile.role === "super_admin" ? "default" : "secondary"}>
              {profile.role === "super_admin" ? "Super Admin" : "Trainer"}
            </Badge>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {profile.email}
          </p>
          {profile.role === "trainer" ? (
            <p className="truncate text-xs text-muted-foreground">
              Branch:{" "}
              <span className="font-medium text-foreground">
                {profile.branch ? `${profile.branch.name} (${profile.branch.code})` : "Unassigned"}
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <InstallPwaButton className="h-9 w-full justify-start" />
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full justify-start gap-2"
            onClick={handleSignOut}
            disabled={isPending}
          >
            <LogOut className="size-4" />
            <span>{isPending ? "Signing out..." : "Sign Out"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  profile,
  children,
}: {
  profile: UserProfile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-muted/20">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-background lg:block print:hidden">
        <div className="sticky top-0 h-screen">
          <SidebarContent profile={profile} pathname={pathname} />
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4 lg:hidden print:hidden">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-foreground" />
            <span className="text-sm font-semibold tracking-tight">
              EMYC Portal
            </span>
          </div>
          <div className="flex items-center gap-2">
            <InstallPwaButton />
            <Badge variant={profile.role === "super_admin" ? "default" : "secondary"}>
              {profile.role === "super_admin" ? "Super Admin" : "Trainer"}
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-10"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </Button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div
              className="fixed inset-0 bg-black/30"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r bg-background">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 size-10"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
              >
                <X className="size-5" />
              </Button>
              <SidebarContent
                profile={profile}
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
