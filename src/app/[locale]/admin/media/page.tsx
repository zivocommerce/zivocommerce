"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { CloudUpload, ContentCopy, Delete, Edit } from "@mui/icons-material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminLoading from "@/components/admin/AdminLoading";
import {
  deleteGen3MediaAsset,
  listGen3MediaAssets,
  updateGen3MediaAsset,
} from "@/lib/media/gen3MediaLibrary";
import type { MediaAsset } from "@/lib/media/mediaLibraryTypes";
import { isLibraryAssetKey } from "@/lib/blog/storageCleanup";
import {
  findMediaReferences,
  type MediaReference,
} from "@/lib/media/findMediaReferences";
import { parseLocalizedJson, getPrimaryContentLanguage } from "@/i18n/locales";
import {
  mediaCdnUrl,
  mediaFileError,
  mediaJsonField,
  uploadLibraryFile,
  type MediaKind,
} from "@/lib/media/library";

type Asset = MediaAsset;

const SYSTEM_FOLDERS = [
  "banners",
  "products",
  "brands",
  "categories",
  "blog",
  "site",
] as const;

function formatBytes(size: number | null | undefined): string {
  if (!size || size < 0) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function textMap(value: unknown): Record<string, string> {
  return { ...(parseLocalizedJson(value) ?? {}) };
}

export default function MediaLibraryPage() {
  const t = useTranslations("admin");
  const contentLanguages = useEnabledLanguages();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [severity, setSeverity] = useState<"success" | "error">("success");
  const [blocked, setBlocked] = useState<MediaReference[] | null>(null);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [editLanguage, setEditLanguage] = useState(getPrimaryContentLanguage());
  const [editFileName, setEditFileName] = useState("");
  const [editAlt, setEditAlt] = useState<Record<string, string>>({});
  const [editTitle, setEditTitle] = useState<Record<string, string>>({});
  const [editDescription, setEditDescription] = useState<
    Record<string, string>
  >({});
  const [editPosterUrl, setEditPosterUrl] = useState("");

  const startEdit = (asset: Asset) => {
    const codes = contentLanguages.map((language) => language.code);
    setEditing(asset);
    const primary = getPrimaryContentLanguage();
    setEditLanguage(codes.includes(primary) ? primary : (codes[0] ?? primary));
    setEditFileName(asset.fileName);
    setEditAlt(textMap(asset.alt));
    setEditTitle(textMap(asset.title));
    setEditDescription(textMap(asset.description));
    setEditPosterUrl(asset.posterUrl ?? "");
  };

  const saveEdit = async () => {
    if (!editing || busyKey) return;
    setBusyKey(editing.storageKey);
    try {
      const alt = mediaJsonField(editAlt);
      const title = mediaJsonField(editTitle);
      const description = mediaJsonField(editDescription);
      const fileName = editFileName.trim() || editing.fileName;
      const posterUrl = editPosterUrl.trim() || null;
      await updateGen3MediaAsset(editing.storageKey, {
        fileName,
        alt,
        title,
        description,
        posterUrl,
      });
      setAssets((rows) =>
        rows.map((row) =>
          row.storageKey === editing.storageKey
            ? {
                ...row,
                fileName,
                alt,
                title,
                description,
                posterUrl,
              }
            : row,
        ),
      );
      setEditing(null);
      setSeverity("success");
      setMessage(t("media.saveSuccess"));
    } catch (error) {
      console.error("Failed to save media details:", error);
      setSeverity("error");
      setMessage(t("media.saveFailed"));
    } finally {
      setBusyKey(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const rows = await listGen3MediaAssets(true);
      setAssets(rows);
    } catch (error) {
      console.error("Failed to load media:", error);
      setLoadFailed(true);
      setSeverity("error");
      setMessage(t("media.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setMessage("");
    setBlocked(null);
    let uploaded = 0;
    let problemMessage = "";
    try {
      for (const file of Array.from(files)) {
        const problem = mediaFileError(file);
        if (problem === "type") {
          problemMessage = t("media.unsupportedType", { name: file.name });
          continue;
        }
        if (problem === "size") {
          problemMessage = t("media.fileTooLarge", { name: file.name });
          continue;
        }
        await uploadLibraryFile(file);
        uploaded += 1;
      }
      if (uploaded > 0) await load();
      if (problemMessage) {
        setSeverity("error");
        setMessage(problemMessage);
      } else {
        setSeverity("success");
        setMessage(t("media.uploadSuccess"));
      }
    } catch (error) {
      console.error("Media upload failed:", error);
      setSeverity("error");
      setMessage(t("media.uploadFailed"));
    } finally {
      setUploading(false);
    }
  };

  const copyLink = async (storageKey: string) => {
    try {
      await navigator.clipboard.writeText(mediaCdnUrl(storageKey));
      setSeverity("success");
      setMessage(t("media.copied"));
    } catch (error) {
      console.error("Copy failed:", error);
      setSeverity("error");
      setMessage(t("media.copyFailed"));
    }
  };

  const onDelete = async (asset: Asset) => {
    if (busyKey) return;
    if (!isLibraryAssetKey(asset.storageKey)) return;
    setBusyKey(asset.storageKey);
    setMessage("");
    setBlocked(null);
    try {
      const references = await findMediaReferences(asset.storageKey);
      if (references.length > 0) {
        setBlocked(references);
        setSeverity("error");
        setMessage(t("media.deleteBlocked"));
        return;
      }
      if (!confirm(t("media.confirmDelete", { name: asset.fileName }))) return;

      await deleteGen3MediaAsset(asset.storageKey);
      setAssets((prev) =>
        prev.filter((row) => row.storageKey !== asset.storageKey),
      );
      setSeverity("success");
      setMessage(t("media.deleteSuccess"));
    } catch (error) {
      console.error("Failed to delete media:", error);
      setSeverity("error");
      setMessage(t("media.deleteFailed"));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("media.title")}
        subtitle={t("media.subtitle")}
        actions={
          <Button
            variant="contained"
            component="label"
            startIcon={<CloudUpload />}
            disabled={uploading}
          >
            {uploading ? t("media.uploading") : t("media.upload")}
            <input
              hidden
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
              onChange={(event) => {
                void onUpload(event.target.files);
                event.target.value = "";
              }}
            />
          </Button>
        }
      />

      {message ? (
        severity === "error" ? (
          <AdminErrorDialog message={message} onClose={() => setMessage("")} />
        ) : (
          <Alert
            severity={severity}
            sx={{ mb: 2 }}
            onClose={() => setMessage("")}
          >
            {message}
            {blocked && blocked.length > 0 ? (
              <Box component="ul" sx={{ mt: 1, mb: 0, pl: 2 }}>
                {blocked.slice(0, 12).map((item) => (
                  <li key={`${item.kind}:${item.label}`}>
                    {item.kind === "site" || item.kind === "media"
                      ? t("media.title")
                      : t(`media.ref.${item.kind}`)}
                    : {item.label}
                  </li>
                ))}
              </Box>
            ) : null}
          </Alert>
        )
      ) : null}

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          {t("media.systemTitle")}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {t("media.systemHint")}
        </Typography>
        <Box sx={{ display: "grid", gap: 0.75 }}>
          {SYSTEM_FOLDERS.map((folder) => (
            <Typography key={folder} variant="body2">
              <strong>{t(`media.folders.${folder}.name`)}</strong>
              {" — "}
              {t(`media.folders.${folder}.note`)}
            </Typography>
          ))}
        </Box>
      </Paper>

      {loading ? (
        <AdminLoading variant="section" />
      ) : loadFailed ? null : assets.length === 0 ? (
        <Typography color="text.secondary">{t("media.empty")}</Typography>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: 2,
          }}
        >
          {assets.map((asset) => {
            const kind: MediaKind = asset.kind === "video" ? "video" : "image";
            const url = mediaCdnUrl(asset.storageKey);
            return (
              <Paper key={asset.storageKey} sx={{ p: 1.5 }}>
                {kind === "video" ? (
                  <Box
                    component="video"
                    src={url}
                    controls
                    preload="metadata"
                    sx={{
                      width: "100%",
                      height: 140,
                      objectFit: "cover",
                      bgcolor: "action.hover",
                    }}
                  />
                ) : (
                  <Box
                    component="img"
                    src={url}
                    alt={asset.fileName}
                    sx={{ width: "100%", height: 140, objectFit: "cover" }}
                  />
                )}
                <Typography
                  variant="body2"
                  noWrap
                  title={asset.fileName}
                  sx={{ mt: 1 }}
                >
                  {asset.fileName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t(`media.kind.${kind}`)} · {formatBytes(asset.byteSize)}
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
                  <Button
                    size="small"
                    startIcon={<Edit />}
                    onClick={() => startEdit(asset)}
                  >
                    {t("media.edit")}
                  </Button>
                  <Button
                    size="small"
                    startIcon={<ContentCopy />}
                    onClick={() => void copyLink(asset.storageKey)}
                  >
                    {t("media.copy")}
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    startIcon={<Delete />}
                    disabled={busyKey === asset.storageKey}
                    onClick={() => void onDelete(asset)}
                  >
                    {t("common.delete")}
                  </Button>
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}
      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{t("media.editTitle")}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px !important" }}>
          <TextField
            label={t("media.fileName")}
            value={editFileName}
            onChange={(event) => setEditFileName(event.target.value)}
            helperText={t("media.fileNameHint")}
          />
          {contentLanguages.length > 1 ? (
            <TextField
              select
              label={t("media.language")}
              value={editLanguage}
              onChange={(event) => setEditLanguage(event.target.value)}
            >
              {contentLanguages.map((language) => (
                <MenuItem key={language.code} value={language.code}>
                  {language.flag} {language.name}
                </MenuItem>
              ))}
            </TextField>
          ) : null}
          {editing?.kind === "video" ? (
            <>
              <TextField
                label={t("media.videoTitle")}
                value={editTitle[editLanguage] ?? ""}
                onChange={(event) =>
                  setEditTitle((prev) => ({
                    ...prev,
                    [editLanguage]: event.target.value,
                  }))
                }
              />
              <TextField
                label={t("media.videoDescription")}
                value={editDescription[editLanguage] ?? ""}
                onChange={(event) =>
                  setEditDescription((prev) => ({
                    ...prev,
                    [editLanguage]: event.target.value,
                  }))
                }
                multiline
                minRows={2}
              />
              <TextField
                label={t("media.posterUrl")}
                value={editPosterUrl}
                onChange={(event) => setEditPosterUrl(event.target.value)}
                helperText={t("media.posterUrlHint")}
              />
            </>
          ) : (
            <TextField
              label={t("media.altText")}
              value={editAlt[editLanguage] ?? ""}
              onChange={(event) =>
                setEditAlt((prev) => ({
                  ...prev,
                  [editLanguage]: event.target.value,
                }))
              }
              multiline
              minRows={2}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
          <Button
            variant="contained"
            onClick={() => void saveEdit()}
            disabled={Boolean(busyKey)}
          >
            {t("common.save")}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminPage>
  );
}
