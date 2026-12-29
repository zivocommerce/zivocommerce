"use client";

import AdminBannerList from "@/components/admin/banners/AdminBannerList";

export default function LayoutBannerListPage() {
  return <AdminBannerList scope="layout" />;
}

export const dynamic = "force-dynamic";
