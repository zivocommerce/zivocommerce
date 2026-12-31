"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import AdminTimezoneSwitcher from "@/components/admin/AdminTimezoneSwitcher";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Divider,
  FormControlLabel,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminFormActions from "@/components/admin/AdminFormActions";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { CloudUpload } from "@mui/icons-material";
import Image from "next/image";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { saveSiteSettings } from "@/lib/admin/saveSiteSettings";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { getGen3BlogApiTokenStatus } from "@/lib/admin/gen3BlogApiToken";
import type { UpsertSystemConfigInput } from "@/lib/admin/upsertSystemConfig";
import {
  PUBLIC_SITE_CONFIG_KEYS,
  SITE_CONFIG_KEYS,
  readStoredSiteSettings,
  serializeSiteLocalizedNames,
  type SiteLocalizedNames,
  type SiteSettings,
} from "@/config/siteSettings";
import { type BlogApiSettings } from "@/config/blogSettings";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

function SettingsSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <AdminFormSection title={title} titleHint={hint}>
      {children}
    </AdminFormSection>
  );
}

type AssetField = "logoUrl" | "logoWhiteUrl" | "faviconUrl";

async function loadSiteSettingsFromDb(): Promise<{
  settings: SiteSettings;
  blog: BlogApiSettings;
}> {
  const [values, apiTokenConfigured] = await Promise.all([
    fetchPublicConfig(PUBLIC_SITE_CONFIG_KEYS),
    getGen3BlogApiTokenStatus(),
  ]);
  return {
    settings: readStoredSiteSettings(values),
    blog: { apiTokenConfigured },
  };
}

type SiteSettingsSnapshot = {
  name: string;
  url: string;
  tagline: string;
  names: string;
  logoUrl: string;
  logoWhiteUrl: string;
  faviconUrl: string;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyInfoVisible: string;
  timezone: string;
};

function captureSiteSnapshot(input: {
  name: string;
  url: string;
  tagline: string;
  names: SiteLocalizedNames;
  logoUrl: string;
  logoWhiteUrl: string;
  faviconUrl: string;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyInfoVisible: boolean;
  timezone: string;
}): SiteSettingsSnapshot {
  return {
    name: input.name.trim(),
    url: input.url.trim().replace(/\/$/, ""),
    tagline: input.tagline.trim(),
    names: serializeSiteLocalizedNames(input.names),
    logoUrl: input.logoUrl.trim(),
    logoWhiteUrl: input.logoWhiteUrl.trim(),
    faviconUrl: input.faviconUrl.trim(),
    companyName: input.companyName.trim(),
    companyAddress: input.companyAddress.trim(),
    companyPhone: input.companyPhone.trim(),
    companyEmail: input.companyEmail.trim(),
    companyInfoVisible: input.companyInfoVisible ? "true" : "false",
    timezone: input.timezone,
  };
}

function pushIfChanged(
  tasks: UpsertSystemConfigInput[],
  changed: boolean,
  item: UpsertSystemConfigInput,
) {
  if (changed) tasks.push(item);
}

export default function SiteSettingsPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const contentLanguages = useEnabledLanguages();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<AssetField | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [tagline, setTagline] = useState("");
  const [names, setNames] = useState<SiteLocalizedNames>({});
  const [logoUrl, setLogoUrl] = useState("");
  const [logoWhiteUrl, setLogoWhiteUrl] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyInfoVisible, setCompanyInfoVisible] = useState(false);
  const [blogApiTokenConfigured, setBlogApiTokenConfigured] = useState(false);
  const [timezone, setTimezone] = useState("UTC");
  const [cacheVersion, setCacheVersion] = useState("");
  const snapshotRef = useRef<SiteSettingsSnapshot | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { settings, blog } = await loadSiteSettingsFromDb();
      setName(settings.name);
      setUrl(settings.url);
      setTagline(settings.tagline);
      setNames(settings.names);
      setLogoUrl(settings.logoUrl);
      setLogoWhiteUrl(settings.logoWhiteUrl);
      setFaviconUrl(settings.faviconUrl);
      setCompanyName(settings.companyName);
      setCompanyAddress(settings.companyAddress);
      setCompanyPhone(settings.companyPhone);
      setCompanyEmail(settings.companyEmail);
      setCompanyInfoVisible(settings.companyInfoVisible);
      setBlogApiTokenConfigured(blog.apiTokenConfigured);
      setTimezone(settings.timezone);
      setCacheVersion(settings.cacheVersion);
      snapshotRef.current = captureSiteSnapshot(settings);
    } catch (err) {
      console.error(err);
      setError(t("system.version.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAssetUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: AssetField,
    kind: string,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingField(field);
    setError("");
    setMessage("");
    try {
      const path = await uploadAdminImage(file, "zivo-gallery/storefrontsite");
      await saveSiteSettings(
        [{ key: SITE_CONFIG_KEYS[field], value: path }],
        [path],
      );
      if (field === "logoUrl") setLogoUrl(path);
      if (field === "logoWhiteUrl") setLogoWhiteUrl(path);
      if (field === "faviconUrl") setFaviconUrl(path);

      if (snapshotRef.current) {
        snapshotRef.current = {
          ...snapshotRef.current,
          [field]: path,
        };
      }
      router.refresh();
      setMessage(t("system.version.uploadSuccess", { kind }));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : t("system.version.uploadFailed"),
      );
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async () => {
    if (!snapshotRef.current) return;
    setSaving(true);
    startNavigationProgress({ hold: true });
    setMessage("");
    setError("");
    try {
      const prev = snapshotRef.current;
      const next = captureSiteSnapshot({
        name,
        url,
        tagline,
        names,
        logoUrl,
        logoWhiteUrl,
        faviconUrl,
        companyName,
        companyAddress,
        companyPhone,
        companyEmail,
        companyInfoVisible,
        timezone,
      });
      const tasks: UpsertSystemConfigInput[] = [];

      pushIfChanged(tasks, next.name !== prev?.name, {
        key: SITE_CONFIG_KEYS.name,
        value: next.name,
        description: "Default site display name",
        category: "site",
      });
      pushIfChanged(tasks, next.url !== prev?.url, {
        key: SITE_CONFIG_KEYS.url,
        value: next.url,
        description: "Public site URL (no trailing slash)",
        category: "site",
      });
      pushIfChanged(tasks, next.tagline !== prev?.tagline, {
        key: SITE_CONFIG_KEYS.tagline,
        value: next.tagline,
        description: "Site tagline / subtitle",
        category: "site",
      });
      pushIfChanged(tasks, next.names !== prev?.names, {
        key: SITE_CONFIG_KEYS.names,
        value: next.names,
        description: "Localized site names JSON",
        category: "site",
      });
      pushIfChanged(tasks, next.logoUrl !== prev?.logoUrl, {
        key: SITE_CONFIG_KEYS.logoUrl,
        value: next.logoUrl,
        description: "Site logo path or URL",
        category: "site",
      });
      pushIfChanged(tasks, next.logoWhiteUrl !== prev?.logoWhiteUrl, {
        key: SITE_CONFIG_KEYS.logoWhiteUrl,
        value: next.logoWhiteUrl,
        description: "Site logo (light/white) path or URL",
        category: "site",
      });
      pushIfChanged(tasks, next.faviconUrl !== prev?.faviconUrl, {
        key: SITE_CONFIG_KEYS.faviconUrl,
        value: next.faviconUrl,
        description: "Favicon / apple-touch-icon path or URL",
        category: "site",
      });
      pushIfChanged(tasks, next.companyName !== prev?.companyName, {
        key: SITE_CONFIG_KEYS.companyName,
        value: next.companyName,
        description: "Footer company name",
        category: "site",
      });
      pushIfChanged(tasks, next.companyAddress !== prev?.companyAddress, {
        key: SITE_CONFIG_KEYS.companyAddress,
        value: next.companyAddress,
        description: "Footer company address",
        category: "site",
      });
      pushIfChanged(tasks, next.companyPhone !== prev?.companyPhone, {
        key: SITE_CONFIG_KEYS.companyPhone,
        value: next.companyPhone,
        description: "Footer company phone",
        category: "site",
      });
      pushIfChanged(tasks, next.companyEmail !== prev?.companyEmail, {
        key: SITE_CONFIG_KEYS.companyEmail,
        value: next.companyEmail,
        description: "Footer company email",
        category: "site",
      });
      pushIfChanged(
        tasks,
        next.companyInfoVisible !== prev?.companyInfoVisible,
        {
          key: SITE_CONFIG_KEYS.companyInfoVisible,
          value: next.companyInfoVisible,
          description: "Show company details in the footer",
          category: "site",
        },
      );
      pushIfChanged(tasks, next.timezone !== prev?.timezone, {
        key: SITE_CONFIG_KEYS.timezone,
        value: next.timezone,
        description: "Store business timezone (IANA)",
        category: "site",
      });
      if (!tasks.length) {
        setMessage(t("system.version.noChanges"));
        return;
      }

      await saveSiteSettings(tasks);
      snapshotRef.current = next;
      router.refresh();

      setMessage(t("system.version.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : t("system.version.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  const renderAssetField = (
    label: string,
    field: AssetField,
    value: string,
    onChange: (value: string) => void,
    kind: string,
    previewWidth: number,
    previewHeight: number,
  ) => (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography variant="subtitle2">{label}</Typography>
      <Box
        sx={{
          display: "flex",
          gap: 2,
          alignItems: "flex-start",
          flexWrap: "wrap",
        }}
      >
        <Box
          sx={{
            width: previewWidth,
            height: previewHeight,
            border: "1px solid #e0e0e0",
            borderRadius: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            bgcolor: field === "logoWhiteUrl" ? "#1c1917" : "#fafafa",
            position: "relative",
          }}
        >
          {value.trim() ? (
            <Image
              key={value}
              src={resolveSiteAssetUrl(value, label, cacheVersion || "1")}
              alt={label}
              fill
              unoptimized
              sizes={`${previewWidth}px`}
              style={{ objectFit: "contain" }}
            />
          ) : (
            <Typography
              variant="caption"
              sx={{
                px: 1,
                textAlign: "center",
                color:
                  field === "logoWhiteUrl"
                    ? "rgba(255,255,255,0.72)"
                    : "text.secondary",
              }}
            >
              {t("system.version.assetUnset")}
            </Typography>
          )}
        </Box>
        <Box
          sx={{
            flex: 1,
            minWidth: 240,
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          <TextField
            label={t("system.version.pathOrUrl")}
            disabled={uploadingField === field || saving}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            size="small"
            fullWidth
            helperText={
              value.trim()
                ? t("system.version.pathOrUrlHelper")
                : t("system.version.pathOrUrlUnsetHelper")
            }
          />
          <Button
            variant="outlined"
            component="label"
            startIcon={<CloudUpload />}
            disabled={saving || uploadingField !== null}
            sx={{ alignSelf: "flex-start" }}
          >
            {uploadingField === field
              ? t("system.version.uploading")
              : t("system.version.uploadImage")}
            <input
              type="file"
              hidden
              accept="image/*,.ico"
              onChange={(e) => void handleAssetUpload(e, field, kind)}
            />
          </Button>
        </Box>
      </Box>
    </Box>
  );

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.version.title")}
        subtitle={t("system.version.pageLayoutHint")}
      />

      {message && (
        <AdminSuccessDialog
          open={Boolean(message)}
          message={message}
          onConfirm={() => setMessage("")}
        />
      )}
      {error && (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      )}

      {loading ? (
        <AdminLoading variant="section" />
      ) : (
        <div className="admin-form">
          <SettingsSection title={t("system.version.basicInfo")}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextField
                label={t("system.version.siteNameDefault")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                fullWidth
                placeholder={t("system.version.siteNamePlaceholder")}
              />
              <TextField
                label={t("system.version.siteUrl")}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                fullWidth
                placeholder="https://example.com"
              />
              <TextField
                label={t("system.version.siteTagline")}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                fullWidth
                placeholder={t("system.version.siteTaglinePlaceholder")}
              />
            </Box>

            <Divider sx={{ my: 3 }} />

            <LocalizedTextField
              languages={contentLanguages}
              label={t("system.version.multilingualNames")}
              values={names as Record<string, string>}
              onChange={(next) => setNames(next as SiteLocalizedNames)}
              helperText={t("system.version.multilingualHint")}
            />
          </SettingsSection>

          <SettingsSection
            title={t("system.version.companyInfo")}
            hint={t("system.version.companyInfoHint")}
          >
            <FormControlLabel
              control={
                <Switch
                  checked={companyInfoVisible}
                  onChange={(event) =>
                    setCompanyInfoVisible(event.target.checked)
                  }
                />
              }
              label={t("system.version.companyInfoVisible")}
            />
            <Box
              sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}
            >
              <TextField
                label={t("system.version.companyName")}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                fullWidth
              />
              <TextField
                label={t("system.version.companyAddress")}
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
                fullWidth
                multiline
                minRows={2}
              />
              <TextField
                label={t("system.version.companyPhone")}
                value={companyPhone}
                onChange={(e) => setCompanyPhone(e.target.value)}
                fullWidth
              />
              <TextField
                label={t("system.version.companyEmail")}
                value={companyEmail}
                onChange={(e) => setCompanyEmail(e.target.value)}
                fullWidth
              />
            </Box>
          </SettingsSection>

          <SettingsSection title={t("system.version.brandAssets")}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {renderAssetField(
                t("system.version.logoLight"),
                "logoUrl",
                logoUrl,
                setLogoUrl,
                "logo",
                160,
                64,
              )}
              {renderAssetField(
                t("system.version.logoDark"),
                "logoWhiteUrl",
                logoWhiteUrl,
                setLogoWhiteUrl,
                "logo-white",
                160,
                64,
              )}
              {renderAssetField(
                t("system.version.favicon"),
                "faviconUrl",
                faviconUrl,
                setFaviconUrl,
                "favicon",
                64,
                64,
              )}
            </Box>
          </SettingsSection>

          <SettingsSection
            title={t("system.version.blogApi")}
            hint={t("system.version.blogApiHint")}
          >
            <Alert severity={blogApiTokenConfigured ? "success" : "info"}>
              {t(
                blogApiTokenConfigured
                  ? "system.version.blogApiTokenConfigured"
                  : "system.version.blogApiNotConfigured",
              )}
            </Alert>
          </SettingsSection>

          <SettingsSection
            title={t("timezone.panelTitle")}
            hint={t("timezone.panelHint")}
          >
            <AdminTimezoneSwitcher
              value={timezone}
              savedValue={snapshotRef.current?.timezone ?? "UTC"}
              onChange={setTimezone}
              disabled={saving || uploadingField !== null}
            />
          </SettingsSection>

          <AdminFormActions>
            <Button
              variant="contained"
              onClick={() => void handleSave()}
              disabled={saving || uploadingField !== null}
            >
              {saving ? t("common.saving") : t("system.version.saveSettings")}
            </Button>
            <Button
              variant="outlined"
              onClick={() => void load()}
              disabled={saving || uploadingField !== null}
            >
              {t("system.version.reload")}
            </Button>
            <Typography variant="caption" color="text.secondary">
              {t("system.version.saveAllHint")}
            </Typography>
          </AdminFormActions>
        </div>
      )}
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
