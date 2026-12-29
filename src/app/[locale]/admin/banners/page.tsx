"use client";

import AdminBannerList from "@/components/admin/banners/AdminBannerList";

export default function BannerListPage() {
  return <AdminBannerList scope="carousel" />;
}

export const dynamic = "force-dynamic";
