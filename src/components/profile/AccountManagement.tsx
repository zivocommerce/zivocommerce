"use client";

import { localizedPath } from "@/i18n/localizedPath";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { signOutAndRedirect } from "@/utils/signOutRedirect";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
} from "@mui/material";

import ChangePasswordDialog from "./ChangePasswordDialog";
import PreferredLanguageSelector from "./PreferredLanguageSelector";

export default function AccountManagement({ userId }: { userId: string }) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const languages = useEnabledLanguages();
  const [openPasswordDialog, setOpenPasswordDialog] = useState(false);
  const [openLogoutDialog, setOpenLogoutDialog] = useState(false);

  return (
    <div className="zivo-persona-matter zivo-member-prefs">
      <h2 className="zivo-persona-bandsec-headingtext">
        {t("persona.memberAdminpanel")}
      </h2>

      <div className="zivo-member-prefs-roster">
        {languages.length > 1 ? (
          <div className="zivo-member-prefs-rank">
            <div className="zivo-member-prefs-text">
              <h3 className="zivo-member-prefs-titletext">
                {t("persona.favoredTongue")}
              </h3>
              <p className="zivo-member-prefs-cue">
                {t("persona.favoredTongueMailCue")}
              </p>
            </div>
            <div className="zivo-member-prefs-act">
              <PreferredLanguageSelector userId={userId} hideHint />
            </div>
          </div>
        ) : null}

        <div className="zivo-member-prefs-rank">
          <div className="zivo-member-prefs-text">
            <h3 className="zivo-member-prefs-titletext">
              {t("persona.swapSecret")}
            </h3>
            <p className="zivo-member-prefs-cue">
              {t("persona.swapSecretCue")}
            </p>
          </div>
          <div className="zivo-member-prefs-act">
            <Button
              className="zivo-member-prefs-ctl"
              variant="outlined"
              onClick={() => setOpenPasswordDialog(true)}
            >
              {t("persona.swapSecret")}
            </Button>
          </div>
        </div>

        <div className="zivo-member-prefs-rank">
          <div className="zivo-member-prefs-text">
            <h3 className="zivo-member-prefs-titletext">
              {t("gate.enterAway")}
            </h3>
            <p className="zivo-member-prefs-cue">{t("persona.signoutCue")}</p>
          </div>
          <div className="zivo-member-prefs-act">
            <Button
              className="zivo-member-prefs-ctl"
              variant="outlined"
              onClick={() => setOpenLogoutDialog(true)}
            >
              {t("gate.enterAway")}
            </Button>
          </div>
        </div>
      </div>

      {openPasswordDialog && (
        <ChangePasswordDialog onClose={() => setOpenPasswordDialog(false)} />
      )}

      <Dialog
        open={openLogoutDialog}
        onClose={() => setOpenLogoutDialog(false)}
        className="zivo-sheet zivo-sheet--hearth zivo-signout-affirm-sheet"
        aria-labelledby="zivo-signout-affirm-headingtext"
      >
        <DialogContent>
          <DialogContentText
            id="zivo-signout-affirm-headingtext"
            className="zivo-signout-affirm-headingtext"
            component="p"
          >
            {t("persona.signoutAffirmHeading")}
          </DialogContentText>
          <DialogContentText className="zivo-signout-affirm-note" component="p">
            {t("persona.signoutAffirmNote")}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setOpenLogoutDialog(false)}
            className="zivo-signout-affirm-abort"
            color="inherit"
          >
            {t("shared.dismiss")}
          </Button>
          <Button
            onClick={() => signOutAndRedirect(localizedPath(locale, "/logout"))}
            variant="contained"
            className="zivo-signout-affirm-sendoff"
            disableElevation
          >
            {t("gate.signout")}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
