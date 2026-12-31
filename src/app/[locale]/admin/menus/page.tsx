"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import { getPromotionStatusMeta } from "@/lib/admin/promotionStatus";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  Typography,
  alpha,
} from "@mui/material";
import {
  ArrowDownward,
  ArrowUpward,
  DeleteOutlined,
  KeyboardArrowDown,
  KeyboardArrowRight,
} from "@mui/icons-material";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import MediaLibraryDialog from "@/components/admin/MediaLibraryDialog";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { useSectionLocale } from "@/components/admin/useSectionLocale";
import { loadGen3HeaderMenu, saveHeaderMenu } from "@/lib/admin/saveHeaderMenu";
import {
  loadMenuLinkChoices,
  type MenuLinkCatalog,
} from "@/lib/admin/loadMenuLinkChoices";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { resolveLocalizedText } from "@/i18n/locales";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";
import {
  MENU_LINK_FIXED,
  MENU_LINK_PICKS,
  blankMenuNode,
  isMenuLinkPick,
  menuLinkOfType,
  normalizeMenuTree,
  parseHeaderMenu,
  type MenuLink,
  type MenuLinkType,
  type MenuNode,
} from "@/lib/navigation/headerMenu";

type Choice = { slug: string; label: string };

const LINK_TYPES: MenuLinkType[] = [
  ...MENU_LINK_FIXED,
  ...MENU_LINK_PICKS,
  "promotion",
  "url",
  "external",
];

const EMPTY_NODES: MenuNode[] = [];

function moveRow<T>(list: T[], index: number, delta: number): T[] {
  const next = index + delta;
  if (next < 0 || next >= list.length) return list;
  const copy = list.slice();
  const [row] = copy.splice(index, 1);
  copy.splice(next, 0, row);
  return copy;
}

type NodePlace = {
  node: MenuNode;
  index: number;
  count: number;
  parentId: string | null;
};

function locateNode(
  nodes: MenuNode[],
  id: string,
  parentId: string | null = null,
): NodePlace | null {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node.id === id) {
      return { node, index, count: nodes.length, parentId };
    }
    const child = locateNode(node.children, id, node.id);
    if (child) return child;
  }
  return null;
}

function containsId(nodes: MenuNode[], id: string): boolean {
  return nodes.some((node) => node.id === id || containsId(node.children, id));
}

function replaceNode(
  nodes: MenuNode[],
  id: string,
  next: MenuNode,
): MenuNode[] {
  return nodes.map((node) =>
    node.id === id
      ? next
      : { ...node, children: replaceNode(node.children, id, next) },
  );
}

function editSiblings(
  nodes: MenuNode[],
  id: string,
  edit: (siblings: MenuNode[]) => MenuNode[],
): MenuNode[] {
  if (nodes.some((node) => node.id === id)) return edit(nodes);
  return nodes.map((node) => ({
    ...node,
    children: editSiblings(node.children, id, edit),
  }));
}

function moveNode(nodes: MenuNode[], id: string, delta: number): MenuNode[] {
  return editSiblings(nodes, id, (siblings) => {
    const index = siblings.findIndex((node) => node.id === id);
    return moveRow(siblings, index, delta);
  });
}

function removeNode(nodes: MenuNode[], id: string): MenuNode[] {
  return editSiblings(nodes, id, (siblings) =>
    siblings.filter((node) => node.id !== id),
  );
}

function addChildNode(
  nodes: MenuNode[],
  parentId: string,
  child: MenuNode,
): MenuNode[] {
  return nodes.map((node) =>
    node.id === parentId
      ? { ...node, children: [...node.children, child] }
      : { ...node, children: addChildNode(node.children, parentId, child) },
  );
}

function selectionAfterRemove(nodes: MenuNode[], id: string): string {
  const place = locateNode(nodes, id);
  if (!place) return "";
  const siblings = place.parentId
    ? (locateNode(nodes, place.parentId)?.node.children ?? [])
    : nodes;
  if (place.index > 0) return siblings[place.index - 1]?.id ?? "";
  if (place.index + 1 < siblings.length) {
    return siblings[place.index + 1]?.id ?? "";
  }
  return place.parentId ?? "";
}

type TreeEntry = {
  node: MenuNode;
  prefix: string;
  index: number;
  count: number;
};

function treeEntries(
  nodes: MenuNode[],
  expanded: ReadonlySet<string>,
  ancestorsLast: boolean[] = [],
): TreeEntry[] {
  const entries: TreeEntry[] = [];
  nodes.forEach((node, index) => {
    const last = index === nodes.length - 1;
    const stem = ancestorsLast
      .map((ancestorLast) => (ancestorLast ? "    " : "│   "))
      .join("");
    entries.push({
      node,
      prefix: `${stem}${last ? "└── " : "├── "}`,
      index,
      count: nodes.length,
    });
    if (node.children.length > 0 && expanded.has(node.id)) {
      entries.push(
        ...treeEntries(node.children, expanded, [...ancestorsLast, last]),
      );
    }
  });
  return entries;
}

function linkSummary(
  link: MenuLink,
  choices: Record<string, Choice[]>,
  typeLabel: string,
): string {
  if (link.type === "url") {
    const path = link.path.trim();
    return path ? `${typeLabel} · ${path}` : typeLabel;
  }
  if (link.type === "external") {
    const url = link.url.trim();
    return url ? `${typeLabel} · ${url}` : typeLabel;
  }
  if (link.type === "promotion" || "slug" in link) {
    const slug = (
      link.type === "promotion" ? link.promotionId : link.slug
    ).trim();
    if (!slug) return typeLabel;
    const label =
      choices[link.type]?.find((option) => option.slug === slug)?.label || slug;
    return `${typeLabel} · ${label}`;
  }
  return typeLabel;
}

function choiceLabel(name: unknown, lang: string, slug: string): string {
  return resolveLocalizedText(name, lang).trim() || slug;
}

function withCurrent(options: Choice[], slug: string): Choice[] {
  if (!slug || options.some((option) => option.slug === slug)) return options;
  return [{ slug, label: slug }, ...options];
}

export default function HeaderMenuPage() {
  const t = useTranslations("admin");
  const languages = useEnabledLanguages();
  const [activeLang, setActiveLang] = useSectionLocale(languages);
  const [drafts, setDrafts] = useState<Record<string, MenuNode[]>>({});
  const [loadingLang, setLoadingLang] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [severity, setSeverity] = useState<"success" | "error" | "info">(
    "success",
  );
  const [catalog, setCatalog] = useState<MenuLinkCatalog | null>(null);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const startedRef = useRef(new Set<string>());

  const items = drafts[activeLang] ?? EMPTY_NODES;

  useEffect(() => {
    let cancelled = false;
    void loadMenuLinkChoices()
      .then((next) => {
        if (cancelled) return;
        setCatalog(next);
        setCatalogFailed(false);
      })
      .catch((error) => {
        console.error("Failed to load menu link choices:", error);
        if (!cancelled) setCatalogFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const started = startedRef.current;
    if (!activeLang || started.has(activeLang)) return;
    started.add(activeLang);
    let cancelled = false;
    let done = false;
    setLoadingLang(activeLang);
    void loadGen3HeaderMenu(activeLang)
      .then((data) => {
        done = true;
        if (cancelled) return;
        const parsed = data ? parseHeaderMenu(data.items) : [];
        if (data && !parsed) {
          setSeverity("error");
          setMessage(t("menus.loadFailed"));
          setDrafts((current) => ({ ...current, [activeLang]: [] }));
          return;
        }
        setDrafts((current) => ({
          ...current,
          [activeLang]: parsed ?? [],
        }));
      })
      .catch((error) => {
        done = true;
        console.error("Failed to load header menu:", error);
        if (!cancelled) {
          setDrafts((current) => ({
            ...current,
            [activeLang]: current[activeLang] ?? [],
          }));
          setSeverity("error");
          setMessage(t("menus.loadFailed"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLang("");
      });
    return () => {
      cancelled = true;
      if (!done) started.delete(activeLang);
    };
  }, [activeLang, t]);

  const choices = useMemo(() => {
    const empty: Record<string, Choice[]> = {
      category: [],
      brand: [],
      tag: [],
      product: [],
      blogCategory: [],
      post: [],
      promotion: [],
    };
    if (!catalog) return empty;
    const named = (rows: { slug: string; name: unknown }[]): Choice[] =>
      rows
        .map((row) => ({
          slug: row.slug,
          label: choiceLabel(row.name, activeLang, row.slug),
        }))
        .sort((a, b) => a.label.localeCompare(b.label));
    const titled = (
      rows: { slug: string; title: string; language: string }[],
    ): Choice[] =>
      rows
        .filter((row) => row.language === activeLang)
        .map((row) => ({ slug: row.slug, label: row.title || row.slug }))
        .sort((a, b) => a.label.localeCompare(b.label));
    return {
      category: named(catalog.categories),
      brand: named(catalog.brands),
      tag: named(catalog.tags),
      product: named(catalog.products),
      blogCategory: named(catalog.blogCategories),
      post: titled(catalog.posts),
      promotion: catalog.promotions.map((p) => ({
        slug: p.id,
        label: [
          choiceLabel(p.name, activeLang, p.slug ?? ""),
          p.slug,
          t("marketing.status." + getPromotionStatusMeta(p).status),
        ].join(" · "),
      })),
    };
  }, [catalog, activeLang, t]);

  const menuReady = !(loadingLang === activeLang && drafts[activeLang] == null);
  const visibleId =
    !menuReady || (selectedId && containsId(items, selectedId))
      ? selectedId
      : (items[0]?.id ?? "");
  const selected = useMemo(
    () => (visibleId ? locateNode(items, visibleId) : null),
    [items, visibleId],
  );

  const setItems = (next: MenuNode[]) => {
    setDrafts((current) => ({ ...current, [activeLang]: next }));
  };

  const save = async () => {
    const normalized = normalizeMenuTree(items);
    if (!normalized.ok) {
      setSeverity("error");
      setMessage(t(`menus.${normalized.error}`));
      return;
    }
    const language = activeLang;
    setSaving(true);
    setMessage("");
    startNavigationProgress({ hold: true });
    try {
      await saveHeaderMenu(language, normalized.nodes);
      await revalidateStorefront("site");
      setDrafts((current) => ({ ...current, [language]: normalized.nodes }));
      setSeverity("success");
      setMessage(t("menus.saved"));
    } catch (error) {
      console.error("Failed to save header menu:", error);
      setSeverity("error");
      setMessage(
        error instanceof Error && error.message
          ? `${t("menus.saveFailed")}：${error.message}`
          : t("menus.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  const loading = loadingLang === activeLang && drafts[activeLang] == null;

  const addRoot = () => {
    const node = blankMenuNode();
    setItems([...items, node]);
    setSelectedId(node.id);
  };

  const addChild = () => {
    if (!selected) return;
    const child = blankMenuNode();
    const parentId = selected.node.id;
    setItems(addChildNode(items, parentId, child));
    setExpandedIds((current) => {
      if (current.has(parentId)) return current;
      const next = new Set(current);
      next.add(parentId);
      return next;
    });
    setSelectedId(child.id);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const removeSelected = () => {
    if (!selected) return;
    const label = selected.node.label.trim() || t("menus.untitled");
    const message =
      selected.node.children.length > 0
        ? t("menus.confirmRemoveWithChildren", { label })
        : t("menus.confirmRemove", { label });
    if (!confirm(message)) return;
    const nextId = selectionAfterRemove(items, selected.node.id);
    setItems(removeNode(items, selected.node.id));
    setSelectedId(nextId);
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader
        title={t("menus.title")}
        subtitle={t("menus.intro")}
        actions={
          <Button
            variant="contained"
            disabled={loading || saving || !activeLang}
            onClick={() => void save()}
          >
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        }
      />

      {catalogFailed && !catalog ? (
        <AdminErrorDialog message={t("menus.catalogFailed")} />
      ) : null}

      {message ? (
        severity === "error" ? (
          <AdminErrorDialog message={message} onClose={() => setMessage("")} />
        ) : (
          <Alert severity={severity} sx={{ mb: 2 }}>
            {message}
          </Alert>
        )
      ) : null}

      <Box className="admin-lang-filter" sx={{ mb: 2 }}>
        <AdminLangToggle
          value={activeLang}
          onChange={(lang) => {
            setExpandedIds(new Set());
            setActiveLang(lang);
          }}
        />
      </Box>

      {loading ? (
        <AdminLoading />
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "minmax(0, 1fr) minmax(0, 1fr)",
            },
            gap: 2,
            alignItems: "start",
          }}
        >
          <Paper variant="outlined" sx={{ p: 1.5 }}>
            {items.length === 0 ? (
              <Alert severity="info">{t("menus.empty")}</Alert>
            ) : (
              <MenuTree
                nodes={items}
                selectedId={visibleId}
                expandedIds={expandedIds}
                choices={choices}
                onSelect={setSelectedId}
                onToggle={toggleExpanded}
                onMove={(id, delta) => {
                  setItems(moveNode(items, id, delta));
                  setSelectedId(id);
                }}
              />
            )}
            <Box sx={{ mt: 1.5 }}>
              <Button variant="outlined" onClick={addRoot}>
                {t("menus.addItem")}
              </Button>
            </Box>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }}>
            {selected ? (
              <NodeEditor
                node={selected.node}
                choices={choices}
                onChange={(next) => setItems(replaceNode(items, next.id, next))}
                onRemove={removeSelected}
                onAddChild={addChild}
                onPickImage={() => setPickingId(selected.node.id)}
              />
            ) : (
              <Typography color="text.secondary">
                {t("menus.selectItem")}
              </Typography>
            )}
          </Paper>
        </Box>
      )}

      <MediaLibraryDialog
        open={Boolean(pickingId)}
        language={activeLang}
        onClose={() => setPickingId(null)}
        onSelect={(asset) => {
          if (!pickingId) return;
          if (asset.kind !== "image") {
            setSeverity("error");
            setMessage(t("menus.imageOnly"));
            setPickingId(null);
            return;
          }
          const targetId = pickingId;
          setDrafts((current) => {
            const list = current[activeLang] ?? EMPTY_NODES;
            const place = locateNode(list, targetId);
            if (!place) return current;
            return {
              ...current,
              [activeLang]: replaceNode(list, targetId, {
                ...place.node,
                imageKey: asset.storageKey,
              }),
            };
          });
          setPickingId(null);
        }}
      />
    </AdminPage>
  );
}

function MenuTree({
  nodes,
  selectedId,
  expandedIds,
  choices,
  onSelect,
  onToggle,
  onMove,
}: {
  nodes: MenuNode[];
  selectedId: string;
  expandedIds: ReadonlySet<string>;
  choices: Record<string, Choice[]>;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onMove: (id: string, delta: number) => void;
}) {
  const t = useTranslations("admin");
  const entries = treeEntries(nodes, expandedIds);

  return (
    <Box sx={{ overflowX: "auto" }} role="tree">
      {entries.map((entry) => {
        const selected = entry.node.id === selectedId;
        const titled = entry.node.label.trim();
        const childCount = entry.node.children.length;
        const open = childCount > 0 && expandedIds.has(entry.node.id);
        const summary = linkSummary(
          entry.node.link,
          choices,
          t(`menus.types.${entry.node.link.type}`),
        );
        return (
          <Box
            key={entry.node.id}
            role="treeitem"
            aria-selected={selected}
            aria-expanded={childCount > 0 ? open : undefined}
            sx={{
              display: "flex",
              alignItems: "center",
              width: "100%",
              py: 0.25,
              borderRadius: 1,
              bgcolor: selected ? "action.selected" : "transparent",
              "&:hover": {
                bgcolor: selected ? "action.selected" : "action.hover",
              },
            }}
          >
            {childCount > 0 ? (
              <Box
                component="button"
                type="button"
                aria-label={
                  open
                    ? t("menus.collapse", {
                        label: titled || t("menus.untitled"),
                      })
                    : t("menus.expand", {
                        label: titled || t("menus.untitled"),
                      })
                }
                onClick={() => onToggle(entry.node.id)}
                sx={foldButtonSx}
              >
                {open ? (
                  <KeyboardArrowDown sx={{ fontSize: 16 }} />
                ) : (
                  <KeyboardArrowRight sx={{ fontSize: 16 }} />
                )}
              </Box>
            ) : (
              <Box sx={{ width: 18, flexShrink: 0 }} />
            )}
            <Box
              component="button"
              type="button"
              onClick={() => onSelect(entry.node.id)}
              sx={{
                display: "flex",
                alignItems: "baseline",
                flex: 1,
                minWidth: 0,
                textAlign: "left",
                border: 0,
                cursor: "pointer",
                py: 0,
                pl: 0.75,
                pr: 0.5,
                borderRadius: 1,
                fontSize: 14,
                lineHeight: 1.2,
                fontFamily: "inherit",
                color: "inherit",
                bgcolor: "transparent",
              }}
            >
              <Box
                component="span"
                aria-hidden
                sx={{
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                  whiteSpace: "pre",
                  color: "text.secondary",
                  flexShrink: 0,
                }}
              >
                {entry.prefix}
              </Box>
              <Box
                component="span"
                sx={{
                  fontWeight: selected ? 600 : 500,
                  color: titled ? "text.primary" : "text.disabled",
                  flexShrink: 0,
                }}
              >
                {titled || t("menus.untitled")}
                {childCount > 0 && !open ? (
                  <Box
                    component="span"
                    sx={{ ml: 0.75, color: "text.disabled", fontWeight: 400 }}
                  >
                    {childCount}
                  </Box>
                ) : null}
              </Box>
              <Box
                component="span"
                sx={{
                  ml: 1,
                  color: "text.secondary",
                  fontSize: 13,
                  lineHeight: 1.2,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  minWidth: 0,
                }}
              >
                {summary}
              </Box>
            </Box>
            <Box sx={{ display: "flex", flexShrink: 0, gap: 0.25, pr: 0.25 }}>
              <IconButton
                aria-label={t("menus.moveUp")}
                disabled={entry.index === 0}
                size="small"
                onClick={() => onMove(entry.node.id, -1)}
                sx={moveButtonSx}
              >
                <ArrowUpward sx={{ fontSize: 14 }} />
              </IconButton>
              <IconButton
                aria-label={t("menus.moveDown")}
                disabled={entry.index === entry.count - 1}
                size="small"
                onClick={() => onMove(entry.node.id, 1)}
                sx={moveButtonSx}
              >
                <ArrowDownward sx={{ fontSize: 14 }} />
              </IconButton>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

const foldButtonSx = {
  width: 18,
  height: 18,
  p: 0,
  border: 0,
  flexShrink: 0,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  color: "text.secondary",
  bgcolor: "transparent",
  cursor: "pointer",
};

const moveButtonSx = {
  width: 20,
  height: 20,
  borderRadius: 0.5,
  color: "primary.main",
  bgcolor: (theme: { palette: { primary: { main: string } } }) =>
    alpha(theme.palette.primary.main, 0.1),
  "&:hover": {
    bgcolor: (theme: { palette: { primary: { main: string } } }) =>
      alpha(theme.palette.primary.main, 0.18),
  },
  "&.Mui-disabled": {
    color: "action.disabled",
    bgcolor: "action.hover",
  },
};

function NodeEditor({
  node,
  choices,
  onChange,
  onRemove,
  onAddChild,
  onPickImage,
}: {
  node: MenuNode;
  choices: Record<string, Choice[]>;
  onChange: (next: MenuNode) => void;
  onRemove: () => void;
  onAddChild: () => void;
  onPickImage: () => void;
}) {
  const t = useTranslations("admin");
  const preview = node.imageKey
    ? getCachedCdnImageUrl(node.imageKey, node.label || "Menu", {
        size: { width: 112, height: 80 },
      })
    : "";

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          gap: 1,
          mb: 1.5,
        }}
      >
        <Typography variant="subtitle2">
          {node.label.trim() || t("menus.untitled")}
        </Typography>
        <Box>
          <IconButton
            aria-label={t("menus.remove")}
            onClick={onRemove}
            size="small"
          >
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Box
        sx={{
          display: "flex",
          gap: 1.5,
          alignItems: "flex-end",
          flexWrap: "wrap",
        }}
      >
        <TextField
          label={t("menus.label")}
          value={node.label}
          onChange={(event) => onChange({ ...node, label: event.target.value })}
          sx={{ flex: "1 1 220px" }}
        />
        {preview && !preview.startsWith("data:") ? (
          <Box
            component="img"
            src={preview}
            alt=""
            sx={{
              width: 35,
              height: 35,
              objectFit: "contain",
              flexShrink: 0,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 1,
            }}
          />
        ) : null}
        <Button
          variant="outlined"
          onClick={onPickImage}
          sx={{
            height: 35,
            minHeight: 35,
            px: 1.5,
            flexShrink: 0,
            whiteSpace: "nowrap",
          }}
        >
          {node.imageKey ? t("menus.changeImage") : t("menus.pickImage")}
        </Button>
        {node.imageKey ? (
          <Button
            variant="outlined"
            color="inherit"
            onClick={() => onChange({ ...node, imageKey: null })}
            sx={{
              height: 35,
              minHeight: 35,
              px: 1.5,
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            {t("menus.clearImage")}
          </Button>
        ) : null}
      </Box>

      <LinkFields
        link={node.link}
        choices={choices}
        onChange={(link) => onChange({ ...node, link })}
      />

      <Box sx={{ mt: 1.5 }}>
        <Button size="small" onClick={onAddChild}>
          {t("menus.addChild")}
        </Button>
      </Box>
    </Box>
  );
}

function LinkFields({
  link,
  choices,
  onChange,
}: {
  link: MenuLink;
  choices: Record<string, Choice[]>;
  onChange: (link: MenuLink) => void;
}) {
  const t = useTranslations("admin");
  const slug =
    link.type === "promotion"
      ? link.promotionId
      : "slug" in link
        ? link.slug
        : "";
  const pick =
    link.type === "promotion" || isMenuLinkPick(link.type) ? link.type : "";
  const options = pick ? withCurrent(choices[pick] ?? [], slug) : [];
  const selected = options.find((option) => option.slug === slug) ?? null;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "1fr",
          sm:
            pick || link.type === "url" || link.type === "external"
              ? "1fr 1fr"
              : "1fr",
        },
        gap: 1.5,
        mt: 1.5,
      }}
    >
      <TextField
        select
        label={t("menus.link")}
        value={link.type}
        onChange={(event) =>
          onChange(menuLinkOfType(event.target.value as MenuLinkType, link))
        }
      >
        {LINK_TYPES.map((type) => (
          <MenuItem key={type} value={type}>
            {t(`menus.types.${type}`)}
          </MenuItem>
        ))}
      </TextField>
      {pick ? (
        <Autocomplete
          options={options}
          value={selected}
          onChange={(_, option) => {
            if (link.type === "promotion")
              return onChange({
                type: "promotion",
                promotionId: option?.slug ?? "",
              });
            if (!isMenuLinkPick(link.type)) return;
            onChange({ type: link.type, slug: option?.slug ?? "" });
          }}
          getOptionLabel={(option) => option.label}
          isOptionEqualToValue={(option, value) => option.slug === value.slug}
          renderInput={(params) => (
            <TextField {...params} label={t("menus.target")} />
          )}
        />
      ) : null}
      {link.type === "url" ? (
        <TextField
          label={t("menus.path")}
          value={link.path}
          helperText={t("menus.pathHint")}
          onChange={(event) =>
            onChange({ type: "url", path: event.target.value })
          }
        />
      ) : null}
      {link.type === "external" ? (
        <TextField
          label={t("menus.externalUrl")}
          value={link.url}
          placeholder="https://"
          helperText={t("menus.externalHint")}
          onChange={(event) =>
            onChange({ type: "external", url: event.target.value })
          }
        />
      ) : null}
    </Box>
  );
}

export const dynamic = "force-dynamic";
