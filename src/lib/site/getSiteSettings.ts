import { cache } from "react";
import { fetchSiteSettings } from "./fetchSiteSettings";

/** Server-side cached site settings (deduped per request). */
export const getSiteSettings = cache(fetchSiteSettings);
