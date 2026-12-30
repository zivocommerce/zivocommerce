declare module "zivo-purify-bundle" {
  import type { DOMPurify } from "dompurify";
  const purify: DOMPurify;
  export default purify;
}
