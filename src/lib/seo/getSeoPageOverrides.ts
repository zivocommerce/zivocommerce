import { cache } from "react";
import { fetchSeoPageOverrides } from "./fetchSeoPageOverrides";

/** Server-side cached SEO page overrides (deduped per request). */
export const getSeoPageOverrides = cache(fetchSeoPageOverrides);
