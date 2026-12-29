import { useState, useEffect } from "react";
import {
  getAdminTaxonomyOptions,
  type AdminTaxonomyOption,
} from "@/lib/admin/gen3Products";

export function useProductData() {
  const [categories, setCategories] = useState<AdminTaxonomyOption[]>([]);
  const [brands, setBrands] = useState<AdminTaxonomyOption[]>([]);
  const [tags, setTags] = useState<AdminTaxonomyOption[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const results = await Promise.allSettled([
        getAdminTaxonomyOptions("catalog_categories"),
        getAdminTaxonomyOptions("catalog_brands"),
        getAdminTaxonomyOptions("catalog_tags"),
      ]);
      if (!active) return;
      for (const [index, setter] of [
        setCategories,
        setBrands,
        setTags,
      ].entries()) {
        const result = results[index];
        if (result.status === "fulfilled") setter(result.value);
        else console.error("Failed to load catalog options", result.reason);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  return { categories, brands, tags };
}
