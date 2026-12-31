"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormHelperText,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import { lookupUserProfileByExactEmail } from "@/lib/admin/userProfileAdmin";

function appendUniqueLines(current: string, additions: string[]): string {
  const existing = new Set(
    current
      .split(/[\n,]+/)
      .map((line) => line.trim())
      .filter(Boolean),
  );
  for (const item of additions) {
    existing.add(item);
  }
  return Array.from(existing).join("\n");
}

interface AllowedOwnersFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export default function AllowedOwnersField({
  value,
  onChange,
}: AllowedOwnersFieldProps) {
  const t = useTranslations("admin");
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupResult, setLookupResult] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const handleLookup = async () => {
    setLookupError(null);
    setLookupResult(null);
    const email = lookupEmail.trim();
    if (!email) return;

    setLookingUp(true);
    try {
      const user = await lookupUserProfileByExactEmail(email);
      const owner = user?.profileOwner ?? user?.userName;
      if (!user || !owner || user.isEnabled === false) {
        setLookupError(t("allowedOwners.userNotFound", { email }));
        return;
      }

      setLookupResult(owner);
      onChange(appendUniqueLines(value, [user.email?.trim() || email]));
      setLookupEmail("");
    } catch (error) {
      setLookupError(error instanceof Error ? error.message : String(error));
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <Box>
        {/*
          Admin labels sit above the field. Keep the button on the input,
          and the helper text below the row.
        */}
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
          <TextField
            size="small"
            fullWidth
            label={t("allowedOwners.lookupByEmail")}
            placeholder="user@example.com"
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleLookup();
              }
            }}
          />
          <Button
            type="button"
            variant="outlined"
            onClick={() => void handleLookup()}
            disabled={lookingUp || !lookupEmail.trim()}
            sx={{
              whiteSpace: "nowrap",
              flexShrink: 0,
              height: 32,
              minHeight: 32,
              py: 0,
            }}
          >
            {t("allowedOwners.lookupAndAdd")}
          </Button>
        </Box>
        <FormHelperText sx={{ mx: 0, mt: 0.5 }}>
          {t("allowedOwners.lookupHelper")}
        </FormHelperText>
      </Box>

      {lookupResult && (
        <Alert severity="success" onClose={() => setLookupResult(null)}>
          {t("allowedOwners.foundUsername")}
          <Typography component="span" sx={{ fontFamily: "monospace" }}>
            {lookupResult}
          </Typography>
        </Alert>
      )}
      {lookupError && (
        <AdminErrorDialog
          message={lookupError}
          onClose={() => setLookupError(null)}
        />
      )}

      <TextField
        label={t("allowedOwners.ownersField")}
        multiline
        minRows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        helperText={t("allowedOwners.ownersHelper")}
      />
    </Box>
  );
}
