export function generateId(prefix = 'vg'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `${prefix}_${timePart}_${randomPart}`;
}

export function generateSequentialCode(prefix: string, existingCodes: string[], start = 100): string {
  const clean = prefix.trim().toUpperCase() || 'VG';
  const pattern = new RegExp(`^${clean}-(\\d+)$`);
  let maxNum = start;
  for (const code of existingCodes) {
    const match = code.match(pattern);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${clean}-${maxNum + 1}`;
}
