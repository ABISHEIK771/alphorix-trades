export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateIndia(val: unknown): string {
  if (!val) return 'Just now';
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (val instanceof Date) {
    return val.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return 'Recently';
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function maskEmail(raw: string): string {
  const clean = (raw || '').trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return clean || '—';
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (!domain) return '***';
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

export function maskPhone(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '—';
  const digits = clean.replace(/\s+/g, '');
  if (digits.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export function maskAddress(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '********';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function maskUpiId(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return 'Not provided';
  const atIndex = clean.indexOf('@');
  if (atIndex > 0) {
    const handle = clean.slice(0, atIndex);
    const provider = clean.slice(atIndex + 1);
    return `${handle.slice(0, Math.min(2, handle.length))}***@${provider}`;
  }
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}***${clean.slice(-1)}`;
}

export function maskUtr(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return 'Not provided';
  const hasPrefix = clean.startsWith('UTR_');
  const core = hasPrefix ? clean.slice(4) : clean;
  if (core.length <= 4) return hasPrefix ? 'UTR_****' : '****';
  return `${hasPrefix ? 'UTR_' : ''}****${core.slice(-4)}`;
}

export function maskAccountNumber(raw: string): string {
  const clean = (raw || '').replace(/\s+/g, '');
  if (!clean) return '—';
  if (clean.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function maskIfsc(raw: string): string {
  const clean = (raw || '').trim().toUpperCase();
  if (!clean) return '—';
  if (clean.length <= 5) return '•••••';
  return `${clean.slice(0, 4)}***${clean.slice(-2)}`;
}

