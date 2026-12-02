"use client";

import React from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function NotificationsSection() {
  const { notifications, markNotificationRead, markAllNotificationsRead } =
    useBorrowBox();

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[19px] font-bold text-on-surface">
            Notification Center
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={markAllNotificationsRead}
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="pt-10 pb-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-secondary mx-auto" />
            <p className="text-[15px] font-semibold text-on-surface">
              No notifications yet
            </p>
            <p className="text-[13px] text-on-surface-variant">
              Request updates, handovers, and wanted responses appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((notif) => (
            <Card
              key={notif.id}
              className={cn(
                "border border-outline-variant/25 transition-colors",
                notif.unread && "bg-surface-container-low/70"
              )}
            >
              <CardContent className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={cn(
                        "w-2 h-2 rounded-full shrink-0",
                        notif.unread ? "bg-secondary" : "bg-outline-variant"
                      )}
                    />
                    <span className="text-[14px] font-semibold text-on-surface">
                      {notif.title}
                    </span>
                    {notif.unread && <Badge variant="brand">New</Badge>}
                  </div>
                  <p className="text-[13px] text-on-surface-variant">
                    {notif.body}
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {new Date(notif.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {notif.unread && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => markNotificationRead(notif.id)}
                    >
                      Mark Read
                    </Button>
                  )}
                  <Link
                    href={notif.href}
                    onClick={() => markNotificationRead(notif.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-inverse-surface"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
