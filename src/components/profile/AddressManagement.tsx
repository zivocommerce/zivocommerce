"use client";

import { useState, useEffect, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Button } from "@mui/material";
import {
  Add as AddIcon,
  EditOutlined as EditIcon,
  DeleteOutlined as DeleteIcon,
  PlaceOutlined as PlaceIcon,
} from "@mui/icons-material";

import {
  deleteGen3Address,
  listGen3Addresses,
  saveGen3Address,
  type SavedAddress as Address,
} from "@/lib/address/gen3Addresses";
import AddressDialog from "./AddressDialog";
import ZivoConfirmOverlay from "@/components/common/ZivoConfirmOverlay";
import AddressListSkeleton from "@/components/user/skeleton/AddressListSkeleton";
import { getCountryName } from "@/config/countries";
import { localeToLang } from "@/i18n/localeRegistry";
import { formatAddressDisplay } from "@/lib/address/formatAddressDisplay";

function AddressCard({
  address,
  countryLabel,
  onEdit,
  onDelete,
  labels,
}: {
  address: Address;
  countryLabel: string;
  onEdit: () => void;
  onDelete: () => void;
  labels: {
    defaultShipping: string;
    defaultBilling: string;
    edit: string;
    delete: string;
  };
}) {
  const { street, locality, countryLine } = formatAddressDisplay(
    address,
    countryLabel,
  );
  const hasDefaultBadges =
    address.isDefaultShipping || address.isDefaultBilling;

  return (
    <article className="zivo-locus-tile">
      <header className="zivo-locus-tile-crest">
        <div className="zivo-locus-tile-reach">
          {address.label ? (
            <span className="zivo-locus-chipmark zivo-locus-chipmark--caption zivo-locus-tile-caption">
              {address.label}
            </span>
          ) : null}
          <p className="zivo-locus-tile-titletext">
            {[address.firstName, address.lastName].filter(Boolean).join(" ")}
          </p>
          {address.phoneNumber ? (
            <p className="zivo-locus-tile-handset">{address.phoneNumber}</p>
          ) : null}
        </div>
        <div className="zivo-locus-tile-acts">
          <button
            type="button"
            className="zivo-locus-tile-act-ctl"
            onClick={onEdit}
          >
            <EditIcon aria-hidden />
            {labels.edit}
          </button>
          <button
            type="button"
            className="zivo-locus-tile-act-ctl zivo-locus-tile-act-ctl--risk"
            onClick={onDelete}
          >
            <DeleteIcon aria-hidden />
            {labels.delete}
          </button>
        </div>
      </header>

      <address className="zivo-locus-tile-locus">
        {street ? <p>{street}</p> : null}
        {locality ? <p>{locality}</p> : null}
        {countryLine ? <p>{countryLine}</p> : null}
      </address>

      <footer
        className={
          hasDefaultBadges
            ? "zivo-locus-tile-basebar"
            : "zivo-locus-tile-basebar zivo-locus-tile-basebar--gapfill"
        }
        aria-hidden={!hasDefaultBadges}
      >
        {address.isDefaultShipping ? (
          <span className="zivo-locus-chipmark zivo-locus-chipmark--freight">
            {labels.defaultShipping}
          </span>
        ) : null}
        {address.isDefaultBilling ? (
          <span className="zivo-locus-chipmark zivo-locus-chipmark--invoice">
            {labels.defaultBilling}
          </span>
        ) : null}
      </footer>
    </article>
  );
}

export default function AddressManagement({ userId }: { userId: string }) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [reload, setReload] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    void listGen3Addresses()
      .then((data) => {
        if (!active) return;
        setAddresses(
          data.sort(
            (a, b) =>
              Number(Boolean(b.isDefaultShipping)) -
                Number(Boolean(a.isDefaultShipping)) ||
              Number(Boolean(b.isDefaultBilling)) -
                Number(Boolean(a.isDefaultBilling)),
          ),
        );
      })
      .catch((error) => {
        if (!active) return;
        console.error("Error loading addresses:", error);
        setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const handleDelete = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteGen3Address(id);
      if (!mounted.current) return;
      setAddresses((prev) => prev.filter((addr) => addr.id !== id));
      setDeleteConfirmId(null);
    } catch (error) {
      if (!mounted.current) return;
      console.error("Error deleting address:", error);
      alert(t("shared.fault"));
    } finally {
      setDeleting(false);
    }
  };

  const handleEdit = (address: Address) => {
    setEditingAddress(address);
    setDialogOpen(true);
  };

  const handleAddAddress = () => {
    if (addresses.length >= 18) {
      alert(t("persona.peakLociHit"));
      return;
    }
    setEditingAddress(null);
    setDialogOpen(true);
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingAddress(null);
    setReload((value) => value + 1);
  };

  const cardLabels = {
    defaultShipping: t("persona.stdFreight"),
    defaultBilling: t("persona.stdInvoice"),
    edit: t("shared.revise"),
    delete: t("shared.drop"),
  };

  const pageHeader = (
    <>
      <div className="zivo-persona-bandsec-crest">
        <h2 className="zivo-persona-bandsec-headingtext">
          {t("persona.locusAdminpanel")}
        </h2>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddAddress}
          disabled={loading || loadFailed || addresses.length >= 18}
          className="zivo-locus-insert-ctl"
        >
          {t("persona.putLocus")}
        </Button>
      </div>
      <p className="zivo-locus-screen-cue">{t("persona.locusAdminpanelCue")}</p>
    </>
  );

  if (loading) {
    return (
      <div className="zivo-persona-matter zivo-locus-screen">
        {pageHeader}
        <AddressListSkeleton count={2} />
      </div>
    );
  }

  return (
    <div className="zivo-persona-matter zivo-locus-screen">
      {pageHeader}

      {loadFailed ? (
        <p role="alert">{t("shared.fault")}</p>
      ) : addresses.length === 0 ? (
        <div className="zivo-locus-vacant-mode">
          <PlaceIcon className="zivo-locus-vacant-mode-glyphicon" aria-hidden />
          <p className="zivo-locus-vacant-mode-wording">
            {t("persona.noneLoci")}
          </p>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleAddAddress}
            className="zivo-locus-insert-ctl"
          >
            {t("persona.putLocus")}
          </Button>
        </div>
      ) : (
        <div className="zivo-locus-roster">
          {addresses.map((address) => (
            <AddressCard
              key={address.id}
              address={address}
              countryLabel={getCountryName(address.country || "", lang)}
              onEdit={() => handleEdit(address)}
              onDelete={() => setDeleteConfirmId(address.id)}
              labels={cardLabels}
            />
          ))}
        </div>
      )}

      <AddressDialog
        open={dialogOpen}
        onClose={handleDialogClose}
        address={editingAddress}
        userId={userId}
        onSave={saveGen3Address}
        preferDefaults={!editingAddress && addresses.length === 0}
      />

      <ZivoConfirmOverlay
        open={!!deleteConfirmId}
        message={t("persona.affirmDropLocus")}
        confirmLabel={t("shared.affirm")}
        cancelLabel={t("shared.dismiss")}
        confirming={deleting}
        onConfirm={() => deleteConfirmId && handleDelete(deleteConfirmId)}
        onCancel={() => !deleting && setDeleteConfirmId(null)}
      />
    </div>
  );
}
