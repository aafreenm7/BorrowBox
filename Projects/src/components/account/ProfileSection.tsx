"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Award, Edit3, Mail, MapPin, ShieldCheck, Star } from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { ProfileEditFormValues, profileEditSchema } from "@/lib/schemas";
import { TransactionsSection } from "@/components/account/TransactionsSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export function ProfileSection() {
  const { currentUser, updateProfile } = useBorrowBox();
  const [editOpen, setEditOpen] = useState(false);

  const form = useForm<ProfileEditFormValues>({
    resolver: zodResolver(profileEditSchema),
    defaultValues: {
      name: currentUser?.name ?? "",
      department: currentUser?.department ?? "",
      yearOfStudy: currentUser?.yearOfStudy ?? "",
      campusZone: currentUser?.campusZone ?? DEMO_CAMPUS.zones[0].shortLabel,
      bio: currentUser?.bio ?? "",
    },
  });

  if (!currentUser) return null;

  const openEdit = () => {
    form.reset({
      name: currentUser.name,
      department: currentUser.department,
      yearOfStudy: currentUser.yearOfStudy,
      campusZone: currentUser.campusZone,
      bio: currentUser.bio,
    });
    setEditOpen(true);
  };

  const onSubmit = form.handleSubmit((values) => {
    const res = updateProfile(currentUser.id, values);
    if (res.ok) {
      setEditOpen(false);
    }
  });

  return (
    <div className="space-y-6">
      <Card className="border border-outline-variant/25">
        <CardContent className="pt-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold text-[22px] flex items-center justify-center shrink-0 ring-2 ring-surface-container-high">
                {currentUser.initials}
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[20px] font-bold text-on-surface">
                    {currentUser.name}
                  </h2>
                  <Badge variant={currentUser.isVerifiedDemo ? "available" : "neutral"}>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {currentUser.isVerifiedDemo
                      ? "Campus Verified (Demo Only)"
                      : "Demo Account (Unverified)"}
                  </Badge>
                </div>
                <p className="text-[13px] font-semibold text-secondary">
                  {currentUser.collegeName}
                </p>
                <p className="text-[13px] text-on-surface-variant">
                  {currentUser.department} • {currentUser.yearOfStudy}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-[12px] text-on-surface-variant pt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-secondary" />
                    {currentUser.email} (Demo)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-secondary" />
                    {currentUser.campusZone}
                  </span>
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={openEdit}
              className="shrink-0"
            >
              <Edit3 className="w-4 h-4" />
              Edit Profile
            </Button>
          </div>

          <p className="text-[13px] text-on-surface bg-surface-container-low rounded-xl p-3.5 leading-relaxed">
            {currentUser.bio}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-surface-container-low p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[16px] font-bold text-on-surface tabular-nums">
                  {currentUser.demoTrustScore}%
                </div>
                <div className="text-[11px] font-semibold text-on-surface-variant">
                  Demo Trust Score (Mock Metric)
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-container-low p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-surface-container text-secondary flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              </div>
              <div>
                <div className="text-[16px] font-bold text-on-surface tabular-nums">
                  {currentUser.rating.toFixed(2)} / 5.0
                </div>
                <div className="text-[11px] font-semibold text-on-surface-variant">
                  Demo Peer Rating
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-container-low p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-status-available-bg text-status-available-fg flex items-center justify-center shrink-0 font-bold text-[14px]">
                {currentUser.completedHandovers}
              </div>
              <div>
                <div className="text-[16px] font-bold text-on-surface tabular-nums">
                  {currentUser.onTimeRate}% On-Time
                </div>
                <div className="text-[11px] font-semibold text-on-surface-variant">
                  Completed Handovers
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Unified Borrow & Lend Activity Overview */}
      <div className="space-y-2">
        <h2 className="text-[20px] font-bold text-on-surface">
          Borrowing &amp; Lending Overview
        </h2>
        <p className="text-[12px] text-on-surface-variant">
          Track active loans, borrow requests, incoming requests, and completed handovers.
        </p>
      </div>
      <TransactionsSection scope="activity" />

      {/* Edit Profile Dialog */}
      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Demo Student Profile"
      >
        <form onSubmit={onSubmit} className="space-y-3.5">
          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Full Name
            </label>
            <Input {...form.register("name")} />
            {form.formState.errors.name && (
              <p className="text-[11px] text-error mt-1">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Department
              </label>
              <Input {...form.register("department")} />
              {form.formState.errors.department && (
                <p className="text-[11px] text-error mt-1">
                  {form.formState.errors.department.message}
                </p>
              )}
            </div>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Year of Study
              </label>
              <Input {...form.register("yearOfStudy")} />
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Primary Campus Zone
            </label>
            <Select {...form.register("campusZone")}>
              {DEMO_CAMPUS.zones.map((z) => (
                <option key={z.id} value={z.shortLabel}>
                  {z.shortLabel}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Short Bio
            </label>
            <Textarea rows={3} {...form.register("bio")} />
            {form.formState.errors.bio && (
              <p className="text-[11px] text-error mt-1">
                {form.formState.errors.bio.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Profile Changes</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
