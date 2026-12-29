export const MENU_LINK_FIXED = [
  "home",
  "products",
  "categories",
  "brands",
  "tags",
  "blog",
] as const;

export const MENU_LINK_PICKS = [
  "category",
  "brand",
  "tag",
  "product",
  "blogCategory",
  "post",
] as const;

export type MenuLinkFixed = (typeof MENU_LINK_FIXED)[number];
export type MenuLinkPick = (typeof MENU_LINK_PICKS)[number];

export type MenuLink =
  | { type: "promotion"; promotionId: string }
  | { type: MenuLinkFixed }
  | { type: MenuLinkPick; slug: string }
  | { type: "url"; path: string }
  | { type: "external"; url: string };

export type MenuLinkType = MenuLink["type"];

export type MenuNode = {
  id: string;
  label: string;
  imageKey: string | null;
  link: MenuLink;
  children: MenuNode[];
};

export type ResolvedNavChild = {
  path: string;
  label: string;
};

export type ResolvedNavBrand = {
  path: string;
  label: string;
  logo: string | null;
};

export type ResolvedNavItem = {
  path: string;
  label: string;
  submenu?: ResolvedNavChild[];
  brandMenu?: ResolvedNavBrand[];
  emptyLabel?: string;
};

const FIXED = new Set<string>(MENU_LINK_FIXED);
const PICKS = new Set<string>(MENU_LINK_PICKS);

export function createHeaderMenuId(): string {
  return `m-${Math.random().toString(36).slice(2, 10)}`;
}

export function blankMenuNode(): MenuNode {
  return {
    id: createHeaderMenuId(),
    label: "",
    imageKey: null,
    link: { type: "home" },
    children: [],
  };
}

export function isMenuLinkPick(type: string): type is MenuLinkPick {
  return PICKS.has(type);
}

export function menuLinkOfType(
  type: MenuLinkType,
  previous: MenuLink,
): MenuLink {
  if (type === "promotion")
    return {
      type,
      promotionId: previous.type === type ? previous.promotionId : "",
    };
  if (type === "url") {
    return { type, path: previous.type === "url" ? previous.path : "/" };
  }
  if (type === "external") {
    return {
      type,
      url: previous.type === "external" ? previous.url : "",
    };
  }
  if (isMenuLinkPick(type)) {
    const slug =
      previous.type === type && "slug" in previous ? previous.slug : "";
    return { type, slug };
  }
  return { type: type as MenuLinkFixed };
}

export function menuLinkPath(
  link: MenuLink,
  promotions?: ReadonlyMap<string, string>,
): string {
  switch (link.type) {
    case "promotion": {
      const slug = promotions?.get(link.promotionId);
      return slug ? "/promotions/" + slug : "";
    }
    case "home":
      return "/";
    case "products":
      return "/products";
    case "categories":
      return "/categories";
    case "brands":
      return "/brands";
    case "tags":
      return "/tags";
    case "blog":
      return "/blog";
    case "category":
      return link.slug ? `/category/${link.slug}` : "";
    case "brand":
      return link.slug ? `/brands/${link.slug}` : "";
    case "tag":
      return link.slug ? `/tags/${link.slug}` : "";
    case "product":
      return link.slug ? `/product/${link.slug}` : "";
    case "blogCategory":
      return link.slug ? `/blog/${link.slug}` : "";
    case "post":
      return link.slug ? `/post/${link.slug}` : "";
    case "url":
      return normalizeSitePath(link.path);
    case "external":
      return normalizeExternalUrl(link.url);
  }
}

/** http(s) only. Anything else is empty so it cannot be saved or rendered. */
export function normalizeExternalUrl(value: string): string {
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}

export function isExternalMenuHref(path: string): boolean {
  return /^https?:\/\//i.test(path);
}

export function normalizeSitePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed.startsWith("//")) return "";
  if (/^https?:/i.test(trimmed)) return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function parseSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim();
  if (!slug || slug.includes("/") || slug.includes("?") || slug.includes("#")) {
    return null;
  }
  return slug;
}

function parseLink(value: unknown): MenuLink | null {
  const record = asRecord(value);
  if (!record || typeof record.type !== "string") return null;
  if (FIXED.has(record.type)) return { type: record.type as MenuLinkFixed };
  if (record.type === "promotion") {
    const promotionId = parseSlug(record.promotionId);
    return promotionId ? { type: "promotion", promotionId } : null;
  }
  if (record.type === "page") {
    const slug = parseSlug(record.slug);
    if (!slug) return null;
    return { type: "post", slug };
  }
  if (PICKS.has(record.type)) {
    const slug = parseSlug(record.slug);
    if (!slug) return null;
    return { type: record.type as MenuLinkPick, slug };
  }
  if (record.type === "url") {
    if (typeof record.path !== "string") return null;
    const path = normalizeSitePath(record.path);
    if (!path) return null;
    return { type: "url", path };
  }
  if (record.type === "external") {
    if (typeof record.url !== "string") return null;
    const url = normalizeExternalUrl(record.url);
    if (!url) return null;
    return { type: "external", url };
  }
  return null;
}

function parseNode(value: unknown, ids: Set<string>): MenuNode | null {
  const record = asRecord(value);
  if (!record || typeof record.id !== "string") return null;
  const id = record.id.trim();
  if (!id || ids.has(id)) return null;
  if (typeof record.label !== "string" || !record.label.trim()) return null;
  const link = parseLink(record.link);
  if (!link || !Array.isArray(record.children)) return null;
  ids.add(id);
  const children: MenuNode[] = [];
  for (const child of record.children) {
    const parsed = parseNode(child, ids);
    if (!parsed) return null;
    children.push(parsed);
  }
  const imageKey =
    typeof record.imageKey === "string" && record.imageKey.trim()
      ? record.imageKey.trim()
      : null;
  return {
    id,
    label: record.label.trim(),
    imageKey,
    link,
    children,
  };
}

function extractItemList(raw: unknown): unknown[] | null {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      return extractItemList(JSON.parse(trimmed));
    } catch {
      return null;
    }
  }
  if (Array.isArray(raw)) return raw;
  return null;
}

/** Stored menu for one language. Invalid JSON is null. An empty list is valid. */
export function parseHeaderMenu(raw: unknown): MenuNode[] | null {
  const list = extractItemList(raw);
  if (!list) return null;
  const ids = new Set<string>();
  const nodes: MenuNode[] = [];
  for (const entry of list) {
    const node = parseNode(entry, ids);
    if (!node) return null;
    nodes.push(node);
  }
  return nodes;
}

export type MenuTreeError = "needLabel" | "needTarget";

function normalizeNode(
  node: MenuNode,
  ids: Set<string>,
): { node: MenuNode } | { error: MenuTreeError } {
  const id = node.id.trim();
  if (!id || ids.has(id)) return { error: "needLabel" };
  const label = node.label.trim();
  if (!label) return { error: "needLabel" };
  ids.add(id);

  let link: MenuLink;
  if (node.link.type === "promotion") {
    const promotionId = parseSlug(node.link.promotionId);
    if (!promotionId) return { error: "needTarget" };
    link = { type: "promotion", promotionId };
  } else if (node.link.type === "url") {
    const path = normalizeSitePath(node.link.path);
    if (!path) return { error: "needTarget" };
    link = { type: "url", path };
  } else if (node.link.type === "external") {
    const url = normalizeExternalUrl(node.link.url);
    if (!url) return { error: "needTarget" };
    link = { type: "external", url };
  } else if ("slug" in node.link) {
    const slug = parseSlug(node.link.slug);
    if (!slug) return { error: "needTarget" };
    link = { type: node.link.type, slug };
  } else {
    link = { type: node.link.type };
  }

  const children: MenuNode[] = [];
  for (const child of node.children) {
    const normalized = normalizeNode(child, ids);
    if ("error" in normalized) return normalized;
    children.push(normalized.node);
  }

  return {
    node: {
      id,
      label,
      imageKey: node.imageKey?.trim() || null,
      link,
      children,
    },
  };
}

/** Trim and check the editor tree before save. Keeps nested levels. */
export function normalizeMenuTree(
  nodes: MenuNode[],
): { ok: true; nodes: MenuNode[] } | { ok: false; error: MenuTreeError } {
  if (nodes.length === 0) return { ok: true, nodes: [] };
  const ids = new Set<string>();
  const normalized: MenuNode[] = [];
  for (const node of nodes) {
    const result = normalizeNode(node, ids);
    if ("error" in result) return { ok: false, error: result.error };
    normalized.push(result.node);
  }
  return { ok: true, nodes: normalized };
}

function childNav(
  node: MenuNode,
  imageUrl: (imageKey: string) => string | null,
  promotions?: ReadonlyMap<string, string>,
): {
  path: string;
  label: string;
  logo: string | null;
  pictured: boolean;
} | null {
  const label = node.label.trim();
  const path = menuLinkPath(node.link, promotions);
  if (!label || !path) return null;
  const key = node.imageKey?.trim() || "";
  const logo = key ? imageUrl(key) : null;
  return { path, label, logo, pictured: Boolean(key) };
}

/**
 * Storefront nav is two levels. Deeper children are kept in the editor and ignored here.
 * A second level that includes a picture uses the picture row.
 */
export function resolveStorefrontNav(
  nodes: MenuNode[],
  imageUrl: (imageKey: string) => string | null = () => null,
  promotions?: ReadonlyMap<string, string>,
): ResolvedNavItem[] {
  const resolved: ResolvedNavItem[] = [];
  for (const node of nodes) {
    const label = node.label.trim();
    const path = menuLinkPath(node.link, promotions);
    if (!label || !path) continue;
    const children = node.children
      .map((child) => childNav(child, imageUrl, promotions))
      .filter((child): child is NonNullable<typeof child> => child != null);
    if (children.length === 0) {
      resolved.push({ path, label });
      continue;
    }
    if (children.some((child) => child.pictured)) {
      resolved.push({
        path,
        label,
        brandMenu: children.map((child) => ({
          path: child.path,
          label: child.label,
          logo: child.logo,
        })),
      });
      continue;
    }
    resolved.push({
      path,
      label,
      submenu: children.map((child) => ({
        path: child.path,
        label: child.label,
      })),
    });
  }
  return resolved;
}
