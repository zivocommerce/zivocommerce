"use client";

import { getPrimaryContentLanguage } from "@/i18n/locales";

import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import { listGen3MediaAssets } from "@/lib/media/gen3MediaLibrary";
import type { MediaAsset } from "@/lib/media/mediaLibraryTypes";
import {
  localizedMediaText,
  mediaCdnUrl,
  type MediaKind,
} from "@/lib/media/library";

type Asset = MediaAsset;

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (asset: {
    kind: MediaKind;
    url: string;
    storageKey: string;
    alt?: string;
    title?: string;
    description?: string;
    posterUrl?: string | null;
  }) => void;
  language?: string;
};

export default function MediaLibraryDialog({
  open,
  onClose,
  onSelect,
  language = getPrimaryContentLanguage(),
}: Props) {
  const t = useTranslations("admin");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await listGen3MediaAssets();
      setAssets(rows);
    } catch (loadError) {
      console.error("Failed to load media library:", loadError);
      setError(t("media.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{t("media.pickTitle")}</DialogTitle>
      <DialogContent>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : error ? (
          <Typography color="error">{error}</Typography>
        ) : assets.length === 0 ? (
          <Typography color="text.secondary">{t("media.empty")}</Typography>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: 1.5,
            }}
          >
            {assets.map((asset) => {
              const kind: MediaKind =
                asset.kind === "video" ? "video" : "image";
              const url = mediaCdnUrl(asset.storageKey);
              return (
                <Button
                  key={asset.storageKey}
                  onClick={() => {
                    onSelect({
                      kind,
                      url,
                      storageKey: asset.storageKey,
                      alt: localizedMediaText(asset.alt, language),
                      title: localizedMediaText(asset.title, language),
                      description: localizedMediaText(
                        asset.description,
                        language,
                      ),
                      posterUrl: asset.posterUrl,
                    });
                    onClose();
                  }}
                  sx={{
                    p: 1,
                    height: 140,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    textTransform: "none",
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  {kind === "video" ? (
                    <Box
                      component="video"
                      src={url}
                      muted
                      sx={{
                        width: "100%",
                        height: 88,
                        objectFit: "cover",
                        bgcolor: "action.hover",
                      }}
                    />
                  ) : (
                    <Box
                      component="img"
                      src={url}
                      alt={asset.fileName}
                      sx={{ width: "100%", height: 88, objectFit: "cover" }}
                    />
                  )}
                  <Typography variant="caption" noWrap sx={{ mt: 0.5 }}>
                    {asset.fileName}
                  </Typography>
                </Button>
              );
            })}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("common.cancel")}</Button>
      </DialogActions>
    </Dialog>
  );
}
