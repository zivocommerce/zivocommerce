"use client";

import AdminBannerAddForm from "@/components/admin/banners/AdminBannerAddForm";

export default function AddLayoutBannerPage() {
  return <AdminBannerAddForm scope="layout" />;
}

export const dynamic = "force-dynamic";
