"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SessionRefreshPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/login");
  }, [router]);
  return null;
}
