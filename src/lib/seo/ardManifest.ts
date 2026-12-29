export type ArdManifestInput = {
  name: string;
  url: string;
};

export type ArdEntry = {
  identifier: string;
  displayName: string;
  description: string;
  type: string;
  url: string;
  representativeQueries: string[];
};

export type ArdManifest = {
  entries: ArdEntry[];
};

const URN_HOST = /^[a-zA-Z0-9.-]+$/;

/**
 * Catalog at `/.well-known/ard.json`. Lighthouse treats an HTML 200 on that
 * path as a broken manifest. The only published resource is `/llms.txt`.
 */
export function buildArdManifest(input: ArdManifestInput): ArdManifest {
  let page: URL;
  try {
    page = new URL(input.url);
  } catch {
    return { entries: [] };
  }

  if (
    (page.protocol !== "https:" && page.protocol !== "http:") ||
    !URN_HOST.test(page.hostname)
  ) {
    return { entries: [] };
  }

  const name = input.name.replace(/\s+/g, " ").trim() || page.hostname;
  const origin = page.origin;

  return {
    entries: [
      {
        identifier: `urn:air:${page.hostname}:guide:public-pages`,
        displayName: `${name} public pages`,
        description: `Public catalog, policy, and language pages published by ${name}.`,
        type: "application/llms.txt",
        url: `${origin}/llms.txt`,
        representativeQueries: [
          `Which products does ${name} list?`,
          "Where can I read shipping and returns information?",
          "What languages are available on this site?",
          "How can a shopper reach customer support?",
        ],
      },
    ],
  };
}
