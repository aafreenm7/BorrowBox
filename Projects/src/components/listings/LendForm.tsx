"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, Upload } from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import {
  CATEGORIES,
  CONDITIONS,
  LendListingFormValues,
  lendListingSchema,
} from "@/lib/schemas";
import { ImagePickerField } from "@/components/listings/ImagePickerField";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export function LendForm() {
  const router = useRouter();
  const { currentUser, createListing } = useBorrowBox();
  const [images, setImages] = useState<string[]>([]);
  const [previewData, setPreviewData] = useState<LendListingFormValues | null>(
    null
  );

  const pickupHubs = Array.from(
    new Set(DEMO_CAMPUS.zones.flatMap((z) => z.hubs))
  );

  const form = useForm<LendListingFormValues>({
    resolver: zodResolver(lendListingSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "Calculators",
      condition: "Like New",
      availabilityStatus: "available",
      maxDurationDays: 7,
      depositAmount: 0,
      pickupSpot: pickupHubs[0] ?? "Science Hall Lobby",
      visibility: "campus",
    },
  });

  const handlePreview = form.handleSubmit((data) => {
    setPreviewData(data);
  });

  const handlePublish = () => {
    const v = previewData ?? form.getValues();
    const res = createListing({
      listingType: "borrow",
      title: v.title,
      description: v.description,
      category: v.category,
      condition: v.condition,
      images,
      availabilityStatus: v.availabilityStatus,
      maxDurationDays: v.maxDurationDays,
      depositAmount: v.depositAmount,
      pickupSpot: v.pickupSpot,
      visibility: v.visibility,
    });

    if (res.ok && res.data) {
      router.push(`/listings/${res.data.id}`);
    }
  };

  if (!currentUser) {
    return (
      <Card className="max-w-lg mx-auto">
        <CardContent className="pt-6 text-center space-y-3">
          <p className="text-[14px] font-semibold text-on-surface">
            Please sign in to a demo student account before lending an item.
          </p>
          <Button type="button" onClick={() => router.push("/login")}>
            Log in or Register
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <Badge variant="brand">Lend Mode</Badge>
          <h1 className="text-[24px] md:text-[28px] font-bold text-on-surface mt-1">
            Lend an Item to Campus Peers
          </h1>
          <p className="text-[13px] text-on-surface-variant">
            Share calculators, textbooks, lab kits, or tools temporarily at{" "}
            {DEMO_CAMPUS.shortName}.
          </p>
        </div>
        <div className="text-[12px] font-bold text-secondary bg-surface-container px-3 py-1.5 rounded-full">
          {previewData ? "Step 2 of 2: Preview" : "Step 1 of 2: Item Details"}
        </div>
      </div>

      {!previewData ? (
        <form onSubmit={handlePreview} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <Card>
              <CardContent className="pt-5">
                <ImagePickerField images={images} onChange={setImages} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Item Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-[13px] font-semibold text-on-surface block mb-1">
                    Item Title *
                  </label>
                  <Input
                    placeholder="e.g. TI-84 Plus CE, Soldering Iron Kit"
                    {...form.register("title")}
                  />
                  {form.formState.errors.title && (
                    <p className="text-[11px] text-error mt-1">
                      {form.formState.errors.title.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[13px] font-semibold text-on-surface block mb-1">
                      Category
                    </label>
                    <Select {...form.register("category")}>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-[13px] font-semibold text-on-surface block mb-1">
                      Condition
                    </label>
                    <Select {...form.register("condition")}>
                      {CONDITIONS.map((cond) => (
                        <option key={cond} value={cond}>
                          {cond}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="text-[13px] font-semibold text-on-surface block mb-1">
                    Description &amp; Included Accessories *
                  </label>
                  <Textarea
                    rows={4}
                    placeholder="Describe condition, battery state, relevant courses, and return expectations..."
                    {...form.register("description")}
                  />
                  {form.formState.errors.description && (
                    <p className="text-[11px] text-error mt-1">
                      {form.formState.errors.description.message}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Borrowing Terms &amp; Handover</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[13px] font-semibold text-on-surface block mb-1">
                      Max Duration (days)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={120}
                      {...form.register("maxDurationDays", {
                        valueAsNumber: true,
                      })}
                    />
                    {form.formState.errors.maxDurationDays && (
                      <p className="text-[11px] text-error mt-1">
                        {form.formState.errors.maxDurationDays.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-[13px] font-semibold text-on-surface block mb-1">
                      Availability
                    </label>
                    <Select {...form.register("availabilityStatus")}>
                      <option value="available">Available Now</option>
                      <option value="unavailable">Paused / Draft</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="text-[13px] font-semibold text-on-surface block mb-1">
                    Optional Deposit Amount (INR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    {...form.register("depositAmount", {
                      valueAsNumber: true,
                    })}
                  />
                  {form.formState.errors.depositAmount && (
                    <p className="text-[11px] text-error mt-1">
                      {form.formState.errors.depositAmount.message}
                    </p>
                  )}
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Recorded as a user-reported amount only. BorrowBox does not
                    collect or hold deposits.
                  </p>
                </div>

                <div>
                  <label className="text-[13px] font-semibold text-on-surface block mb-1">
                    Pickup Location
                  </label>
                  <Select {...form.register("pickupSpot")}>
                    {pickupHubs.map((hub) => (
                      <option key={hub} value={hub}>
                        {hub}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="text-[13px] font-semibold text-on-surface block mb-1">
                    Listing Visibility
                  </label>
                  <Select {...form.register("visibility")}>
                    <option value="campus">All Campus Students</option>
                    <option value="zone_only">Nearby Zone Focus</option>
                  </Select>
                </div>

                <Button type="submit" size="lg" className="w-full">
                  <Eye className="w-4 h-4" />
                  <span>Preview Listing</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          </div>
        </form>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Preview Your Borrow Listing</CardTitle>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPreviewData(null)}
              >
                <ArrowLeft className="w-4 h-4" />
                Edit Details
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-52 aspect-[4/3] rounded-xl overflow-hidden bg-surface-container shrink-0">
                <ResilientImage
                  src={images[0]}
                  alt={previewData.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="brand">Borrow Listing</Badge>
                  <Badge variant="available">{previewData.condition}</Badge>
                  <Badge variant="neutral">{previewData.category}</Badge>
                </div>
                <h2 className="text-[20px] font-bold text-on-surface">
                  {previewData.title}
                </h2>
                <p className="text-[13px] text-on-surface-variant leading-relaxed">
                  {previewData.description}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-surface-container-low text-[13px]">
              <div>
                <div className="text-[11px] font-bold uppercase text-on-surface-variant">
                  Max Window
                </div>
                <div className="font-semibold text-on-surface">
                  {previewData.maxDurationDays} days
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-on-surface-variant">
                  User-Reported Deposit
                </div>
                <div className="font-semibold text-on-surface">
                  {previewData.depositAmount > 0
                    ? `₹${previewData.depositAmount} (Arranged offline)`
                    : "None (₹0)"}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-on-surface-variant">
                  Pickup Hub
                </div>
                <div className="font-semibold text-on-surface">
                  {previewData.pickupSpot}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPreviewData(null)}
              >
                Back to Edit
              </Button>
              <Button type="button" size="lg" onClick={handlePublish}>
                <Upload className="w-4 h-4" />
                <span>Publish Listing</span>
                <CheckCircle2 className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
