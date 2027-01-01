import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  FaCheckCircle,
  FaExclamationTriangle,
  FaFileUpload,
  FaSpinner,
} from "react-icons/fa";

import type { AuthUserLike } from "../../types/domain";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
import {
  MAX_IMPORT_FILE_BYTES,
  type DetectedImportFileKind,
  type ImportIssue,
  type ImportIssueCategory,
  type ImportPlan,
  type ImportReason,
  type ImportSourceFile,
} from "../../services/importCsv";
import {
  analyzeImport,
  createImportMatchCache,
  executeImport,
  type ImportExecutionResult,
  type ImportMatchCache,
  type ImportProgress,
} from "../../services/importData";

type DataImportSectionProps = {
  uid: string;
  user: AuthUserLike | null;
  onImported?: () => void;
};

type ImportStage =
  | "idle"
  | "reading"
  | "analyzing"
  | "ready"
  | "importing"
  | "done";

const ISSUE_RENDER_LIMIT = 100;

const REASON_KEYS: Record<ImportReason, TranslationKey> = {
  fileTooLarge: "dataImport.reason.fileTooLarge",
  malformedCsv: "dataImport.reason.malformedCsv",
  emptyFile: "dataImport.reason.emptyFile",
  missingRequiredColumns: "dataImport.reason.missingRequiredColumns",
  tooManyRows: "dataImport.reason.tooManyRows",
  missingTitle: "dataImport.reason.missingTitle",
  invalidTmdbId: "dataImport.reason.invalidTmdbId",
  invalidYear: "dataImport.reason.invalidYear",
  invalidRating: "dataImport.reason.invalidRating",
  missingRating: "dataImport.reason.missingRating",
  invalidBoolean: "dataImport.reason.invalidBoolean",
  invalidDate: "dataImport.reason.invalidDate",
  missingWatchDate: "dataImport.reason.missingWatchDate",
  needsDateFallbackConfirmation:
    "dataImport.reason.needsDateFallbackConfirmation",
  missingReview: "dataImport.reason.missingReview",
  invalidTags: "dataImport.reason.invalidTags",
  invalidStatus: "dataImport.reason.invalidStatus",
  invalidMediaKey: "dataImport.reason.invalidMediaKey",
  invalidEntryId: "dataImport.reason.invalidEntryId",
  invalidTimestamp: "dataImport.reason.invalidTimestamp",
  invalidNumber: "dataImport.reason.invalidNumber",
  noteTooLong: "dataImport.reason.noteTooLong",
  unmatched: "dataImport.reason.unmatched",
  ambiguous: "dataImport.reason.ambiguous",
  lookupFailed: "dataImport.reason.lookupFailed",
  conflictingFields: "dataImport.reason.conflictingFields",
  existingConflict: "dataImport.reason.existingConflict",
  unsupportedFile: "dataImport.reason.unsupportedFile",
};

const ISSUE_GROUPS: Array<{
  key: ImportIssueCategory;
  labelKey: TranslationKey;
}> = [
  { key: "conflicts", labelKey: "dataImport.issueConflicts" },
  { key: "invalid", labelKey: "dataImport.issueInvalid" },
  { key: "unmatched", labelKey: "dataImport.issueUnmatched" },
  { key: "ambiguous", labelKey: "dataImport.issueAmbiguous" },
];

const COUNT_FIELDS: Array<{
  key: keyof ImportPlan["counts"];
  labelKey: TranslationKey;
}> = [
  { key: "rowsFound", labelKey: "dataImport.countRows" },
  { key: "titlesMerged", labelKey: "dataImport.countTitles" },
  { key: "matchedRows", labelKey: "dataImport.countMatched" },
  { key: "willImport", labelKey: "dataImport.countWillImport" },
  { key: "alreadyPresent", labelKey: "dataImport.countAlreadyPresent" },
  { key: "overwritesExisting", labelKey: "dataImport.countOverwrites" },
  { key: "conflicts", labelKey: "dataImport.countConflicts" },
  { key: "unmatched", labelKey: "dataImport.countUnmatched" },
  { key: "ambiguous", labelKey: "dataImport.countAmbiguous" },
  { key: "invalid", labelKey: "dataImport.countInvalid" },
];

const mergeResults = (
  previous: ImportExecutionResult,
  next: ImportExecutionResult
): ImportExecutionResult => ({
  attemptedItems: previous.attemptedItems + next.attemptedItems,
  writtenItems: previous.writtenItems + next.writtenItems,
  writtenLibrary: previous.writtenLibrary + next.writtenLibrary,
  writtenDiary: previous.writtenDiary + next.writtenDiary,
  writtenReviews: previous.writtenReviews + next.writtenReviews,
  failedItemIndexes: next.failedItemIndexes,
  cancelled: next.cancelled,
});

export default function DataImportSection({
  uid,
  user,
  onImported,
}: DataImportSectionProps) {
  const { t, tp } = useI18n();
  const [stage, setStage] = useState<ImportStage>("idle");
  const [sources, setSources] = useState<ImportSourceFile[]>([]);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [useDateFallback, setUseDateFallback] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [resolutions, setResolutions] = useState<Record<string, number>>({});
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const [error, setError] = useState<TranslationKey | "">("");
  const [result, setResult] = useState<ImportExecutionResult | null>(null);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestSeqRef = useRef(0);
  const cacheRef = useRef<ImportMatchCache | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  const busy =
    stage === "reading" || stage === "analyzing" || stage === "importing";

  const kindLabel = (kind: DetectedImportFileKind): string => {
    switch (kind) {
      case "native-library":
        return t("dataImport.kindNativeLibrary");
      case "native-diary":
        return t("dataImport.kindNativeDiary");
      case "letterboxd-watchlist":
        return t("dataImport.kindWatchlist");
      case "letterboxd-watched":
        return t("dataImport.kindWatched");
      case "letterboxd-ratings":
        return t("dataImport.kindRatings");
      case "letterboxd-diary":
        return t("dataImport.kindDiary");
      case "letterboxd-reviews":
        return t("dataImport.kindReviews");
      default:
        return t("dataImport.kindUnsupported");
    }
  };

  const reasonLabel = (reason: ImportReason): string => t(REASON_KEYS[reason]);

  const runAnalysis = async (
    nextSources: ImportSourceFile[],
    nextFallback: boolean,
    nextReplace: boolean,
    nextResolutions: Record<string, number>,
    seq: number
  ) => {
    setStage("analyzing");
    setError("");
    setPlan(null);
    setConfirmingReplace(false);
    const cache = cacheRef.current ?? createImportMatchCache();
    cacheRef.current = cache;
    try {
      const nextPlan = await analyzeImport(uid, nextSources, {
        useDateFallback: nextFallback,
        cache,
        replaceExisting: nextReplace,
        resolutions: nextResolutions,
      });
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      setPlan(nextPlan);
      setStage("ready");
    } catch {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      setStage("idle");
      setError("dataImport.analyzeError");
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;

    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    setStage("reading");
    setError("");
    setPlan(null);
    setSources([]);
    setResult(null);
    setProgress(null);
    setUseDateFallback(false);
    setReplaceExisting(false);
    setResolutions({});
    setConfirmingReplace(false);
    setCancelling(false);

    try {
      const nextSources = await Promise.all(
        selected.map(async (file) => {
          const canRead =
            /\.csv$/i.test(file.name) &&
            file.size <= MAX_IMPORT_FILE_BYTES;
          const text = canRead ? await file.text() : "";
          return { name: file.name, size: file.size, text };
        })
      );
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      cacheRef.current = createImportMatchCache();
      setSources(nextSources);
      await runAnalysis(nextSources, false, false, {}, seq);
    } catch {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      setSources([]);
      setStage("idle");
      setError("dataImport.fileReadError");
    }
  };

  const handleRetryAnalysis = () => {
    if (!sources.length || busy) return;
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;
    setResult(null);
    setProgress(null);
    void runAnalysis(
      sources,
      useDateFallback,
      replaceExisting,
      resolutions,
      seq
    );
  };

  const handleFallbackToggle = (event: ChangeEvent<HTMLInputElement>) => {
    if (busy || !sources.length) return;
    const checked = event.target.checked;
    setUseDateFallback(checked);
    setResult(null);
    setProgress(null);
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;
    void runAnalysis(sources, checked, replaceExisting, resolutions, seq);
  };

  const handleReplaceToggle = (event: ChangeEvent<HTMLInputElement>) => {
    if (busy || !sources.length) return;
    const checked = event.target.checked;
    setReplaceExisting(checked);
    setConfirmingReplace(false);
    setResult(null);
    setProgress(null);
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;
    void runAnalysis(
      sources,
      useDateFallback,
      checked,
      resolutions,
      seq
    );
  };

  const handleResolutionChange = (key: string, value: string) => {
    setResolutions((previous) => {
      const next = { ...previous };
      if (!value) {
        delete next[key];
      } else {
        const tmdbId = Number(value);
        if (Number.isSafeInteger(tmdbId) && tmdbId > 0) {
          next[key] = tmdbId;
        }
      }
      return next;
    });
  };

  const handleApplyResolutions = () => {
    if (!sources.length || busy) return;
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;
    setResult(null);
    setProgress(null);
    void runAnalysis(
      sources,
      useDateFallback,
      replaceExisting,
      resolutions,
      seq
    );
  };

  const beginImport = async (onlyItemIndexes?: number[]) => {
    if (!plan || !user || stage === "importing") return;
    const controller = new AbortController();
    abortRef.current = controller;
    setError("");
    setCancelling(false);
    setConfirmingReplace(false);
    setStage("importing");
    setProgress({
      completedItems: 0,
      totalItems: onlyItemIndexes?.length ?? plan.items.length,
    });

    try {
      const next = await executeImport(uid, user, plan, {
        signal: controller.signal,
        onlyItemIndexes,
        onProgress: (nextProgress) => {
          if (mountedRef.current) setProgress(nextProgress);
        },
      });
      if (!mountedRef.current) return;
      setResult((previous) =>
        onlyItemIndexes && previous
          ? mergeResults(previous, next)
          : next
      );
      setStage("done");
      if (
        next.writtenItems > 0 ||
        next.writtenLibrary > 0 ||
        next.writtenDiary > 0 ||
        next.writtenReviews > 0
      ) {
        onImported?.();
      }
    } catch {
      if (!mountedRef.current) return;
      setStage("ready");
      setError("dataImport.importError");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const cancelImport = () => {
    setCancelling(true);
    abortRef.current?.abort();
  };

  const candidateLabel = (
    candidate: NonNullable<ImportIssue["candidates"]>[number]
  ): string => {
    const title =
      candidate.title || candidate.originalTitle || t("dataImport.untitled");
    const year = candidate.releaseDate.match(/^\d{4}/)?.[0];
    return `${title}${year ? ` (${year})` : ""} - TMDB ${candidate.tmdbId}`;
  };

  const renderIssue = (issue: ImportIssue, key: string) => {
    const resolutionKey = issue.resolutionKey;
    const candidates = issue.candidates ?? [];
    const selected =
      resolutionKey && resolutions[resolutionKey] != null
        ? String(resolutions[resolutionKey])
        : "";
    return (
      <li key={key}>
        <div className="dataImportIssueTitle">
          <strong>{issue.title || t("dataImport.untitled")}</strong>
          {issue.year != null && <span> ({issue.year})</span>}
        </div>
        <div className="dataImportIssueReason">
          {reasonLabel(issue.reason)}
          {issue.detail ? ` - ${issue.detail}` : ""}
        </div>
        <div className="dataImportIssueRef">
          {issue.refs
            .map((ref) =>
              ref.rowNumber
                ? `${ref.fileName}:${ref.rowNumber}`
                : ref.fileName
            )
            .join(", ")}
        </div>
        {issue.reason === "ambiguous" &&
          resolutionKey &&
          candidates.length > 0 && (
            <label className="dataImportResolution">
              <span>{t("dataImport.resolvePick")}</span>
              <select
                value={selected}
                onChange={(event) =>
                  handleResolutionChange(resolutionKey, event.target.value)
                }
                disabled={busy}
              >
                <option value="">{t("dataImport.resolvePlaceholder")}</option>
                {candidates.map((candidate) => (
                  <option key={candidate.tmdbId} value={candidate.tmdbId}>
                    {candidateLabel(candidate)}
                  </option>
                ))}
              </select>
            </label>
          )}
      </li>
    );
  };

  const canImport =
    stage === "ready" &&
    Boolean(user) &&
    Boolean(plan) &&
    !plan?.fatalError &&
    (plan?.items.length ?? 0) > 0;

  const selectedAmbiguousCount =
    plan?.issues.ambiguous.filter(
      (issue) =>
        issue.resolutionKey &&
        resolutions[issue.resolutionKey] != null
    ).length ?? 0;

  const progressPercent =
    progress && progress.totalItems > 0
      ? Math.min(
          100,
          Math.round((progress.completedItems / progress.totalItems) * 100)
        )
      : 0;

  return (
    <section
      className="dataImportSection"
      aria-labelledby="dataImportHeading"
    >
      <h3 id="dataImportHeading">{t("dataImport.heading")}</h3>
      <p>{t("dataImport.desc")}</p>

      <div className="dataImportPicker">
        <button
          type="button"
          className="primaryBtn dataImportPick"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? (
            <FaSpinner aria-hidden="true" />
          ) : (
            <FaFileUpload aria-hidden="true" />
          )}
          {t("dataImport.pickFiles")}
        </button>
        <input
          ref={inputRef}
          className="dataImportFileInput"
          type="file"
          accept=".csv,text/csv"
          multiple
          tabIndex={-1}
          aria-label={t("dataImport.pickFiles")}
          onChange={handleFileChange}
        />
      </div>
      <p className="dataImportHint">{t("dataImport.formats")}</p>
      <p className="dataImportHint">{t("dataImport.limits")}</p>

      {stage === "reading" && (
        <p className="dataImportState" role="status">
          {t("dataImport.reading")}
        </p>
      )}
      {stage === "analyzing" && (
        <p className="dataImportState" role="status">
          <FaSpinner aria-hidden="true" /> {t("dataImport.analyzing")}
        </p>
      )}

      {error && (
        <div className="dataImportError" role="alert">
          <p>
            <FaExclamationTriangle aria-hidden="true" /> {t(error)}
          </p>
          {error === "dataImport.analyzeError" &&
            sources.length > 0 &&
            stage === "idle" && (
              <button
                type="button"
                className="ghostBtn"
                onClick={handleRetryAnalysis}
              >
                {t("common.retry")}
              </button>
            )}
        </div>
      )}

      {(stage === "ready" || stage === "importing") && plan && (
        <div className="dataImportPreview">
          {plan.fatalError && (
            <div className="dataImportFatal" role="alert">
              <strong>{t("dataImport.fatalError")}</strong>{" "}
              <span>{reasonLabel(plan.fatalError)}</span>
            </div>
          )}

          {plan.fileSummaries.length > 0 && (
            <div className="dataImportBlocks">
              <h4>{t("dataImport.filesHeading")}</h4>
              <ul className="dataImportFiles">
                {plan.fileSummaries.map((file, index) => (
                  <li key={`${file.fileName}-${index}`}>
                    <div className="dataImportFileInfo">
                      <span className="dataImportFileName">
                        {file.fileName}
                      </span>
                      <span className="dataImportFileMeta">
                        {kindLabel(file.kind)}
                        {!file.ignored && ` - ${tp("dataExport.rows", file.rowCount)}`}
                      </span>
                    </div>
                    {file.ignored && !file.error && (
                      <span className="dataImportFileBadge">
                        {t("dataImport.fileUnsupported")}
                      </span>
                    )}
                    {file.error && (
                      <span className="dataImportFileBadge dataImportFileBadgeError">
                        {reasonLabel(file.error)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="dataImportBlocks">
            <h4>{t("dataImport.summaryHeading")}</h4>
            <dl className="dataImportCounts">
              {COUNT_FIELDS.map(({ key, labelKey }) => (
                <div key={key}>
                  <dt>{t(labelKey)}</dt>
                  <dd>{plan.counts[key]}</dd>
                </div>
              ))}
            </dl>
          </div>

          {plan.sampleMatches.length > 0 && (
            <div className="dataImportBlocks">
              <h4>{t("dataImport.sampleHeading")}</h4>
              <ul className="dataImportSamples">
                {plan.sampleMatches.map((match) => (
                  <li key={match.mediaKey}>
                    {match.title}
                    {match.year != null ? ` (${match.year})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <ul className="dataImportNotes">
            <li>{t("dataImport.ratingNote")}</li>
            {plan.notes.rating10Chosen > 0 && (
              <li>
                {t("dataImport.rating10Chosen", {
                  count: plan.notes.rating10Chosen,
                })}
              </li>
            )}
            {plan.notes.truncatedReviews > 0 && (
              <li>
                {t("dataImport.reviewTruncated", {
                  count: plan.notes.truncatedReviews,
                })}
              </li>
            )}
            <li>{t("dataImport.reviewNote")}</li>
            <li>{t("dataImport.dateNote")}</li>
            <li>{t("dataImport.movieOnlyNote")}</li>
            <li>{t("dataImport.additiveNote")}</li>
          </ul>

          {plan.notes.dateFallbackAvailable > 0 && (
            <label className="dataImportCheckbox">
              <input
                type="checkbox"
                checked={useDateFallback}
                onChange={handleFallbackToggle}
                disabled={busy}
              />
              <span>
                <strong>
                  {t("dataImport.dateFallbackLabel", {
                    count: plan.notes.dateFallbackAvailable,
                  })}
                </strong>
                <small>{t("dataImport.dateFallbackCaveat")}</small>
              </span>
            </label>
          )}

          {plan.notes.hasNative && !plan.fatalError && (
            <label className="dataImportCheckbox dataImportReplaceCheckbox">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={handleReplaceToggle}
                disabled={busy}
              />
              <span>
                <strong>{t("dataImport.replaceLabel")}</strong>
                <small>{t("dataImport.replaceCaveat")}</small>
              </span>
            </label>
          )}

          {ISSUE_GROUPS.map(({ key, labelKey }) => {
            const issues = plan.issues[key];
            if (!issues.length) return null;
            const shown = issues.slice(0, ISSUE_RENDER_LIMIT);
            return (
              <details className="dataImportIssueGroup" key={key}>
                <summary>
                  {t(labelKey)} <span>{issues.length}</span>
                </summary>
                <ul>
                  {shown.map((issue, index) =>
                    renderIssue(issue, `${key}-${index}`)
                  )}
                </ul>
                {issues.length > shown.length && (
                  <p className="dataImportMoreIssues">
                    {t("dataImport.moreIssues", {
                      count: issues.length - shown.length,
                    })}
                  </p>
                )}
              </details>
            );
          })}

          {selectedAmbiguousCount > 0 && (
            <div className="dataImportResolveActions">
              <button
                type="button"
                className="ghostBtn"
                onClick={handleApplyResolutions}
                disabled={busy}
              >
                {t("dataImport.resolveApply", {
                  count: selectedAmbiguousCount,
                })}
              </button>
              <p className="dataImportHint">{t("dataImport.resolveHint")}</p>
            </div>
          )}

          {stage === "importing" ? (
            <div className="dataImportProgress" role="status">
              <p>
                {t("dataImport.importing")}
                {progress && (
                  <span>
                    {" "}
                    {t("dataImport.progress", {
                      completed: progress.completedItems,
                      total: progress.totalItems,
                    })}
                  </span>
                )}
              </p>
              <div className="dataImportProgressBar" aria-hidden="true">
                <span style={{ width: `${progressPercent}%` }} />
              </div>
              <button
                type="button"
                className="ghostBtn"
                onClick={cancelImport}
                disabled={cancelling}
              >
                {cancelling
                  ? t("dataImport.cancelling")
                  : t("dataImport.cancel")}
              </button>
            </div>
          ) : confirmingReplace &&
            replaceExisting &&
            plan.counts.overwritesExisting > 0 ? (
            <div
              className="dataImportReplaceConfirm"
              role="alertdialog"
              aria-label={t("dataImport.replaceConfirmTitle")}
            >
              <p className="dataImportReplaceTitle">
                <FaExclamationTriangle aria-hidden="true" />{" "}
                <strong>{t("dataImport.replaceConfirmTitle")}</strong>
              </p>
              <p>
                {t("dataImport.replaceConfirmBody", {
                  count: plan.counts.overwritesExisting,
                })}
              </p>
              <div className="dataImportActions">
                <button
                  type="button"
                  className="primaryBtn dataImportConfirm"
                  onClick={() => void beginImport()}
                  disabled={!canImport}
                >
                  {t("dataImport.replaceConfirmButton")}
                </button>
                <button
                  type="button"
                  className="ghostBtn"
                  onClick={() => setConfirmingReplace(false)}
                >
                  {t("dataImport.replaceCancel")}
                </button>
              </div>
            </div>
          ) : (
            <div className="dataImportActions">
              <button
                type="button"
                className="primaryBtn dataImportConfirm"
                onClick={() => {
                  if (
                    replaceExisting &&
                    plan.counts.overwritesExisting > 0
                  ) {
                    setConfirmingReplace(true);
                  } else {
                    void beginImport();
                  }
                }}
                disabled={!canImport}
              >
                {replaceExisting &&
                plan.counts.overwritesExisting > 0
                  ? t("dataImport.reviewReplace", {
                      count: plan.counts.overwritesExisting,
                    })
                  : t("dataImport.confirm", {
                      count: plan.items.length,
                    })}
              </button>
              {!plan.fatalError && plan.items.length === 0 && (
                <p className="dataImportHint">
                  {t("dataImport.nothingToImport")}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {stage === "done" && result && (
        <div className="dataImportResult" role="status">
          <h4>
            <FaCheckCircle aria-hidden="true" />{" "}
            {t("dataImport.resultHeading")}
          </h4>
          <p>{t("dataImport.resultImported", { count: result.writtenItems })}</p>
          <ul className="dataImportResultCounts">
            <li>
              {t("dataImport.resultLibrary", {
                count: result.writtenLibrary,
              })}
            </li>
            <li>{t("dataImport.resultDiary", { count: result.writtenDiary })}</li>
            <li>
              {t("dataImport.resultReviews", {
                count: result.writtenReviews,
              })}
            </li>
          </ul>
          {result.writtenItems === 0 &&
            result.writtenLibrary === 0 &&
            result.writtenDiary === 0 &&
            result.writtenReviews === 0 &&
            !result.cancelled && (
              <p className="dataImportHint">
                {t("dataImport.resultNoWrites")}
              </p>
            )}
          {result.cancelled && (
            <p className="dataImportWarningText">
              {t("dataImport.resultCancelled", {
                count: result.writtenItems,
              })}
            </p>
          )}
          {result.failedItemIndexes.length > 0 && (
            <p className="dataImportWarningText">
              {t("dataImport.resultFailed", {
                count: result.failedItemIndexes.length,
              })}
            </p>
          )}
          <div className="dataImportActions">
            {!result.cancelled && result.failedItemIndexes.length > 0 && (
              <button
                type="button"
                className="primaryBtn"
                onClick={() => void beginImport(result.failedItemIndexes)}
              >
                {t("dataImport.retryFailed")}
              </button>
            )}
            {result.cancelled && (
              <button
                type="button"
                className="ghostBtn"
                onClick={handleRetryAnalysis}
              >
                {t("dataImport.reanalyze")}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
