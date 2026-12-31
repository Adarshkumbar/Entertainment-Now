import type { TimeInput } from "../types/domain";

const pad = (value: number): string => String(value).padStart(2, "0");

export const parseCsvRows = (input: string): string[][] => {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === "\\" && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (inQuotes) {
    throw new Error("Unclosed quoted field in CSV.");
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
};

export const csvCell = (value: unknown): string => {
  if (value == null) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

export const toCsv = (
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>
): string => {
  const lines = [headers, ...rows].map((row) =>
    row.map((cell) => csvCell(cell)).join(",")
  );
  return `${lines.join("\r\n")}\r\n`;
};

const toDate = (value: TimeInput | unknown): Date | null => {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    try {
      const date = (value as { toDate: () => Date }).toDate();
      return Number.isFinite(date.getTime()) ? date : null;
    } catch {
      return null;
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : null;
  }
  return null;
};

/** ISO 8601 UTC timestamp, or an empty string when the value is missing. */
export const isoUtc = (value: unknown): string => {
  const date = toDate(value);
  return date ? date.toISOString() : "";
};

/** Local calendar date as YYYY-MM-DD, matching the diary date convention. */
export const calendarDate = (value: unknown): string => {
  const date = toDate(value);
  if (!date) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
};

/** Map the 0.5-10 app rating to Letterboxd's 0.5-5 stars (ties round up). */
export const letterboxdStars = (rating: number | null | undefined): string => {
  if (rating == null || !Number.isFinite(Number(rating))) return "";
  const stars = Math.min(5, Math.max(0.5, Math.round(Number(rating)) / 2));
  return Number.isInteger(stars) ? String(stars) : stars.toFixed(1);
};

export const releaseYear = (releaseDate: string | null | undefined): string => {
  const match = String(releaseDate || "").trim().match(/^(\d{4})/);
  return match ? match[1] : "";
};

export const jsonArrayCell = (values: string[] | null | undefined): string =>
  JSON.stringify(Array.isArray(values) ? values : []);

export const utf8ByteLength = (text: string): number =>
  new TextEncoder().encode(text).length;
