const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Sanitizes string values against spreadsheet formula injection and applies
 * RFC-4180 CSV quoting.
 */
export function formatCsvCell(
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);
  if (FORMULA_PREFIX_REGEX.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildCsvDocument(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const lines = [
    headers.map((h) => formatCsvCell(h)).join(","),
    ...rows.map((row) => row.map((cell) => formatCsvCell(cell)).join(",")),
  ];
  // Prepend UTF-8 BOM for clean Excel opening
  return `\uFEFF${lines.join("\r\n")}`;
}
