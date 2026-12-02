"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { LogOut, RotateCcw, ShieldCheck, Users } from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function SettingsSection({
  onNavigateProfile,
}: {
  onNavigateProfile: () => void;
}) {
  const router = useRouter();
  const {
    currentUser,
    allUsers,
    switchDemoUser,
    selectedZoneId,
    setSelectedZoneId,
    updateProfile,
    signOutDemo,
    resetDemoData,
  } = useBorrowBox();

  if (!currentUser) return null;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences (Demo)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low">
            <div>
              <div className="text-[13px] font-semibold text-on-surface">
                Borrow &amp; Lend Request Updates
              </div>
              <div className="text-[12px] text-on-surface-variant">
                In-app alerts when peers request, approve, or confirm handovers.
              </div>
            </div>
            <Switch
              checked={currentUser.notificationPrefs.requestUpdates}
              aria-label="Request Updates"
              onCheckedChange={(checked) =>
                updateProfile(currentUser.id, {
                  notificationPrefs: { requestUpdates: checked },
                })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low">
            <div>
              <div className="text-[13px] font-semibold text-on-surface">
                Return Window Reminders
              </div>
              <div className="text-[12px] text-on-surface-variant">
                Remind before agreed return deadlines (demo preference only).
              </div>
            </div>
            <Switch
              checked={currentUser.notificationPrefs.handoverReminders}
              aria-label="Return Window Reminders"
              onCheckedChange={(checked) =>
                updateProfile(currentUser.id, {
                  notificationPrefs: { handoverReminders: checked },
                })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low">
            <div>
              <div className="text-[13px] font-semibold text-on-surface">
                Wanted Board Alerts
              </div>
              <div className="text-[12px] text-on-surface-variant">
                Highlight matching student requests in your campus zone.
              </div>
            </div>
            <Switch
              checked={currentUser.notificationPrefs.wantedAlerts}
              aria-label="Wanted Board Alerts"
              onCheckedChange={(checked) =>
                updateProfile(currentUser.id, {
                  notificationPrefs: { wantedAlerts: checked },
                })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account &amp; Campus Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Active Handover Zone ({DEMO_CAMPUS.shortName})
            </label>
            <Select
              value={selectedZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
            >
              {DEMO_CAMPUS.zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.label} ({zone.hubs.join(", ")})
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onNavigateProfile}
            >
              Edit Profile Details
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Prototype Demo Account Switcher */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-4 h-4 text-secondary" />
            Demo Accounts &amp; Reset (Prototype Testing)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-[12px] text-on-surface-variant">
            Switch between demo student accounts to test borrower and lender
            workflows.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {allUsers.map((u) => {
              const active = u.id === currentUser.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => switchDemoUser(u.id)}
                  className={cn(
                    "text-left p-3 rounded-xl border transition-colors cursor-pointer",
                    active
                      ? "bg-secondary-fixed/50 border-secondary text-on-surface"
                      : "bg-surface-container-low border-outline-variant hover:bg-surface-container"
                  )}
                >
                  <div className="text-[13px] font-semibold flex items-center justify-between gap-2">
                    <span className="truncate">{u.name}</span>
                    {active && (
                      <span className="text-[11px] font-bold text-secondary shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                    {u.roleSummary}
                  </div>
                </button>
              );
            })}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={resetDemoData}>
            <RotateCcw className="w-4 h-4" />
            Reset Demo Data
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-secondary" />
            Safety &amp; Prototype Boundaries
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-[13px] text-on-surface-variant leading-relaxed">
          <p>
            • Meet at public campus handover hubs (Science Hall Lobby, Main
            Library 3rd Fl Desk, or Student Union Info Desk).
          </p>
          <p>
            • BorrowBox does not process payments, UPI transfers, wallets, or
            escrow holds. Any optional refundable deposit is arranged directly
            between students.
          </p>
          <p>
            • Authentication and permissions in this prototype use browser
            localStorage; production security will be enforced via Supabase Auth
            and Row-Level Security.
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            signOutDemo();
            router.replace("/login");
          }}
        >
          <LogOut className="w-4 h-4" />
          Sign Out of Demo Session
        </Button>
      </div>
    </div>
  );
}
