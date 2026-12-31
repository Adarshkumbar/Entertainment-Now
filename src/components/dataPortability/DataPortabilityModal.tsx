import { useEffect, useRef, useState } from "react";
import { FaDownload, FaTimes } from "react-icons/fa";

import {
  getExportFiles,
  type ExportFile,
} from "../../services/exportData";
import type { AuthUserLike } from "../../types/domain";
import { useI18n } from "../../i18n";
import DataImportSection from "./DataImportSection";
import "../lists/style.scss";
import "./style.scss";

type DataPortabilityModalProps = {
  show: boolean;
  onClose?: () => void;
  uid?: string | null;
  user?: AuthUserLike | null;
};

type ExportStatus = "loading" | "ready" | "empty" | "error";

export default function DataPortabilityModal({
  show,
  onClose,
  uid,
  user,
}: DataPortabilityModalProps) {
  const { t, tp } = useI18n();
  const [files, setFiles] = useState<ExportFile[]>([]);
  const [status, setStatus] = useState<ExportStatus>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<(() => void) | undefined>(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!show) return undefined;
    const active = document.activeElement;
    restoreRef.current = active instanceof HTMLElement ? active : null;
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      restoreRef.current?.focus();
    };
  }, [show]);

  useEffect(() => {
    if (!show || !uid) return undefined;
    let cancelled = false;
    setStatus("loading");
    setFiles([]);

    getExportFiles(uid)
      .then((nextFiles) => {
        if (cancelled) return;
        setFiles(nextFiles);
        setStatus(nextFiles.some((file) => file.rowCount > 0) ? "ready" : "empty");
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [show, uid, reloadKey]);

  if (!show || !uid) return null;

  const download = (file: ExportFile) => {
    const blob = new Blob([file.content], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const nativeFiles = files.filter((file) => file.format === "native");
  const letterboxdFiles = files.filter(
    (file) => file.format === "letterboxd"
  );

  const renderFile = (file: ExportFile) => (
    <li key={file.id}>
      <div className="dataExportFileInfo">
        <span className="dataExportFileName">{file.fileName}</span>
        <span className="dataExportFileMeta">
          {tp("dataExport.rows", file.rowCount)}
        </span>
      </div>
      <button
        type="button"
        className="ghostBtn dataExportDownload"
        onClick={() => download(file)}
        aria-label={t("dataExport.downloadFile", { file: file.fileName })}
      >
        <FaDownload aria-hidden="true" /> {t("dataExport.download")}
      </button>
      {file.exceedsLimit && (
        <p className="dataExportWarning" role="note">
          {t("dataExport.largeFileWarning")}
        </p>
      )}
    </li>
  );

  return (
    <div
      className="dataExportOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className="listsModal dataExportModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dataExportTitle"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable =
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not([disabled]), a[href], input:not([type="hidden"]), textarea'
            );
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="modalHead">
          <div>
            <h2 id="dataExportTitle">{t("dataExport.title")}</h2>
            <p className="modalSubtitle">{t("dataExport.subtitle")}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="iconBtn"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        {status === "loading" && (
          <p className="dataExportState" role="status">
            {t("dataExport.loading")}
          </p>
        )}

        {status === "error" && (
          <div className="dataExportState" role="alert">
            <p>{t("dataExport.loadError")}</p>
            <button
              type="button"
              className="ghostBtn"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              {t("common.retry")}
            </button>
          </div>
        )}

        {status === "empty" && (
          <p className="dataExportState">{t("dataExport.empty")}</p>
        )}

        {status === "ready" && (
          <>
            <section
              className="dataExportSection"
              aria-labelledby="dataExportNativeHeading"
            >
              <h3 id="dataExportNativeHeading">
                {t("dataExport.nativeHeading")}
              </h3>
              <p>{t("dataExport.nativeDesc")}</p>
              <ul className="dataExportFiles">{nativeFiles.map(renderFile)}</ul>
            </section>

            <section
              className="dataExportSection"
              aria-labelledby="dataExportLetterboxdHeading"
            >
              <h3 id="dataExportLetterboxdHeading">
                {t("dataExport.letterboxdHeading")}
              </h3>
              <p>{t("dataExport.letterboxdDesc")}</p>
              <ul className="dataExportFiles">
                {letterboxdFiles.map(renderFile)}
              </ul>
              <ul className="dataExportNotes">
                <li>{t("dataExport.movieOnlyNote")}</li>
                <li>{t("dataExport.ratingRoundingNote")}</li>
                <li>{t("dataExport.spoilerNote")}</li>
                <li>{t("dataExport.privateNote")}</li>
              </ul>
            </section>
          </>
        )}

        <DataImportSection
          uid={uid}
          user={user ?? null}
          onImported={() => setReloadKey((value) => value + 1)}
        />

        <div className="modalActions">
          <button type="button" className="ghostBtn" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
