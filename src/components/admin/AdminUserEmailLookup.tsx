"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useState } from "react";
import {
  Box,
  Button,
  FormHelperText,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import { lookupUserProfileByExactEmail } from "@/lib/admin/userProfileAdmin";

type LookupUser = {
  profileOwner: string;
  email?: string | null;
  userName?: string | null;
  isEnabled?: boolean | null;
};

interface AdminUserEmailLookupProps<User extends LookupUser> {
  value: User | null;
  onChange: (user: User | null) => void;
  label: string;
  helperText?: string;
  required?: boolean;
}

export default function AdminUserEmailLookup(
  props: AdminUserEmailLookupProps<LookupUser>,
) {
  return <UserEmailLookup {...props} lookup={lookupUserProfileByExactEmail} />;
}

export function UserEmailLookup<User extends LookupUser>({
  value,
  onChange,
  label,
  helperText,
  required = false,
  lookup,
}: AdminUserEmailLookupProps<User> & {
  lookup: (email: string) => Promise<User | null>;
}) {
  const t = useTranslations("admin");
  const [email, setEmail] = useState(value?.email ?? "");
  const [lookingUp, setLookingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!value) return;
    setEmail(value.email?.trim() || "");
  }, [value]);

  const handleLookup = async () => {
    const query = email.trim();
    setError(null);
    if (!query) {
      onChange(null);
      return;
    }
    setLookingUp(true);
    try {
      const user = await lookup(query);
      if (!user || user.isEnabled === false) {
        onChange(null);
        setError(t("allowedOwners.userNotFound", { email: query }));
        return;
      }
      onChange(user);
      if (user.email) setEmail(user.email);
    } catch (err) {
      onChange(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Box>
        {/*
          Admin labels are static above the field (not floating). Align the
          button to the input bottom, and keep helper text outside this row.
        */}
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
          <TextField
            size="small"
            fullWidth
            type="email"
            label={label}
            placeholder="user@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
              if (value) onChange(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleLookup();
              }
            }}
            required={required}
          />
          <Button
            variant="outlined"
            onClick={() => void handleLookup()}
            disabled={lookingUp || !email.trim()}
            sx={{
              whiteSpace: "nowrap",
              flexShrink: 0,
              height: 32,
            }}
          >
            {t("common.search")}
          </Button>
        </Box>
        {helperText ? (
          <FormHelperText sx={{ mx: 0, mt: 0.5 }}>{helperText}</FormHelperText>
        ) : null}
      </Box>
      {value ? (
        <Typography variant="body2" color="text.secondary">
          {value.email || value.userName || value.profileOwner}
        </Typography>
      ) : null}
      {error ? (
        <AdminErrorDialog message={error} onClose={() => setError(null)} />
      ) : null}
    </Box>
  );
}
