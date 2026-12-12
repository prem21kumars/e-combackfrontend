/**
 * Shared Date Preset Matching & Spreadsheet/JSON Export Utilities
 * Used across Reports, Orders, Products, Inventory, Categories, and Coupons
 */

export const DATE_PRESETS = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'custom', label: 'Custom' },
];

const startOfLocalDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
const endOfLocalDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

/**
 * Checks if a date string/timestamp falls inside the selected date preset or custom range.
 */
export const matchesDatePreset = (dateInput, preset = 'all', customFrom = '', customTo = '', referenceDate = new Date()) => {
  if (!preset || preset === 'all') return true;
  if (!dateInput) return false;

  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return false;

  const now = referenceDate instanceof Date ? referenceDate : new Date();
  const todayStart = startOfLocalDay(now);
  const todayEnd = endOfLocalDay(now);

  if (preset === 'today') {
    return dt >= todayStart && dt <= todayEnd;
  }

  if (preset === 'yesterday') {
    const y = new Date(todayStart);
    y.setDate(y.getDate() - 1);
    return dt >= y && dt <= endOfLocalDay(y);
  }

  if (preset === '7d') {
    const start = new Date(todayStart);
    start.setDate(start.getDate() - 6);
    return dt >= start && dt <= todayEnd;
  }

  if (preset === '30d') {
    const start = new Date(todayStart);
    start.setDate(start.getDate() - 29);
    return dt >= start && dt <= todayEnd;
  }

  if (preset === 'month') {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return dt >= monthStart && dt <= todayEnd;
  }

  if (preset === 'custom') {
    if (customFrom) {
      const fromDt = new Date(`${customFrom}T00:00:00`);
      if (!Number.isNaN(fromDt.getTime()) && dt < fromDt) return false;
    }
    if (customTo) {
      const toDt = new Date(`${customTo}T23:59:59.999`);
      if (!Number.isNaN(toDt.getTime()) && dt > toDt) return false;
    }
    return true;
  }

  return true;
};

const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Triggers a client-side CSV download with UTF-8 BOM (Excel-safe for ₹ and Unicode).
 */
export const exportToCsv = (filename, headers, rows) => {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  const csvContent = `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Triggers a formatted JSON file download.
 */
export const exportToJson = (filename, payload) => {
  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
