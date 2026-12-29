"use client";

import { usePathname, useRouter } from "next/navigation";
import Pagination from "@/components/user/Pagination";

export default function BlogPagination({
  currentPage,
  totalItems,
  itemsPerPage,
}: {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <Pagination
      currentPage={currentPage}
      totalItems={totalItems}
      itemsPerPage={itemsPerPage}
      onPageChange={(page) => {
        const href = page <= 1 ? pathname : `${pathname}?page=${page}`;
        router.push(href);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    />
  );
}
