"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { v4 as uuidv4 } from "uuid";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useState, useEffect } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { Paper, TextField, MenuItem, Button, Box } from "@mui/material";
import { ArrowBack } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import { createGen3SupportTicket } from "@/lib/support/gen3Support";
import {
  lookupGen3NotificationRecipient,
  type NotificationRecipient,
} from "@/lib/notification/gen3AdminNotifications";
import { getTicketCategoryOptions } from "@/config/supportTicket";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import { UserEmailLookup } from "@/components/admin/AdminUserEmailLookup";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

const lookupRecipientEmail = (email: string) =>
  lookupGen3NotificationRecipient({ email_address: email });

export default function CreateTicketPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [selectedUser, setSelectedUser] =
    useState<NotificationRecipient | null>(null);
  const [category, setCategory] = useState("OTHER");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    const owner = searchParams.get("owner");
    if (!owner) return;
    void lookupGen3NotificationRecipient({ user_id: owner })
      .then((match) => {
        if (!match) return;
        setSelectedUser(match);
      })
      .catch(console.error);
  }, [searchParams]);

  const handleSubmit = async () => {
    const missing: string[] = [];
    if (!selectedUser?.profileOwner) missing.push(t("support.targetUser"));
    if (!subject.trim()) missing.push(t("support.subject"));
    if (!body.trim()) missing.push(t("support.messageBody"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    if (!selectedUser?.profileOwner) return;

    setSubmitting(true);
    startNavigationProgress({ hold: true });
    setError(null);

    try {
      const ticketId = uuidv4();
      await createGen3SupportTicket({
        ticketId,
        owner: selectedUser.profileOwner,
        category,
        subject: subject.trim(),
        body: body.trim(),
        orderNumber: orderNumber.trim() || undefined,
      });
      router.push(adminHref(locale, `/admin/support/${ticketId}`));
    } catch (err) {
      console.error(err);
      setError(String(err));
    } finally {
      setSubmitting(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <Button
        variant="outlined"
        startIcon={<ArrowBack />}
        onClick={() => router.push(adminHref(locale, "/admin/support"))}
        sx={{ mb: 2 }}
      >
        {t("support.backToTickets")}
      </Button>

      <AdminPageHeader
        title={t("support.createTicketTitle")}
        subtitle={t("support.createTicketSubtitle")}
      />

      {missingFieldsDialog}

      <Paper sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
        <UserEmailLookup
          lookup={lookupRecipientEmail}
          value={selectedUser}
          onChange={setSelectedUser}
          label={t("support.targetUser")}
          helperText={t("support.lookupUserHelper")}
          required
        />

        <TextField
          select
          label={t("support.category")}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {getTicketCategoryOptions(locale).map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>
              {opt.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          label={t("support.subject")}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
        />

        <TextField
          label={t("support.messageBody")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          multiline
          minRows={4}
          required
        />

        <TextField
          label={t("support.linkedOrderOptional")}
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
        />

        {error && (
          <AdminErrorDialog message={error} onClose={() => setError(null)} />
        )}

        <Box>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? t("support.creating") : t("support.createAndSend")}
          </Button>
        </Box>
      </Paper>
    </AdminPage>
  );
}
