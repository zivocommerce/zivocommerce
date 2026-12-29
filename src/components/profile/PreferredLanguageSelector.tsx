"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import {
  readGen3PreferredLanguage,
  saveGen3PreferredLanguage,
} from "@/lib/auth/gen3CustomerPreferences";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { resolveStoredLanguage } from "./resolveStoredLanguage";

export default function PreferredLanguageSelector({
  userId,
  hideHint = false,
}: {
  userId: string;
  hideHint?: boolean;
}) {
  const t = useTranslations("frontend");
  const languages = useEnabledLanguages();
  const [storedLanguage, setStoredLanguage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const saveInProgress = useRef(false);
  const allowedCodes = new Set(languages.map(({ code }) => code));

  useEffect(() => {
    let active = true;
    void readGen3PreferredLanguage(userId)
      .then((language) => {
        if (active) setStoredLanguage(language);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const handleLanguageChange = async (language: string) => {
    if (loading || saveInProgress.current || !allowedCodes.has(language))
      return;
    saveInProgress.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await saveGen3PreferredLanguage(language);
      setStoredLanguage(language);
    } catch {
      setFailed(true);
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  };

  const selectValue = languages.length
    ? resolveStoredLanguage(storedLanguage, allowedCodes)
    : "";

  if (languages.length <= 1) return null;

  return (
    <Box className="zivo-favored-tongue-slot">
      <div className="zivo-tongue-chooser-encloser">
        {loading ? (
          <Skeleton
            variant="rounded"
            className="zivo-tongue-chooser zivo-tongue-chooser-bones"
          />
        ) : (
          <FormControl size="small" className="zivo-tongue-chooser">
            <InputLabel id="zivo-favored-tongue-caption">
              {t("persona.favoredTongue")}
            </InputLabel>
            <Select
              labelId="zivo-favored-tongue-caption"
              value={selectValue}
              disabled={saving || !languages.length}
              label={t("persona.favoredTongue")}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              {languages.map((lang) => (
                <MenuItem key={lang.code} value={lang.code}>
                  {lang.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </div>
      {failed && <Alert severity="error">{t("shared.fault")}</Alert>}
      {hideHint ? null : (
        <Typography
          variant="body2"
          color="text.secondary"
          className="zivo-favored-tongue-cue"
        >
          {t("persona.favoredTongueMailCue")}
        </Typography>
      )}
    </Box>
  );
}
