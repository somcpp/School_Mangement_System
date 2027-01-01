/** Download rows as a spreadsheet file. Values are quoted, and nothing in them can run as a formula. */
export const toCsv = (rows: (string | number | null)[][]) =>
  rows
    .map((row) =>
      row
        .map((value) => {
          const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value ?? '');
          return `"${text.replace(/"/g, '""')}"`;
        })
        .join(','),
    )
    .join('\n');

export const downloadCsv = (filename: string, rows: (string | number | null)[][]) => {
  // The mark at the start makes Excel read Indian names and ₹ correctly.
  const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(rows)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.replace(/\s+/g, '-').toLowerCase();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};
