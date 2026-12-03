export function sanitizeFileName(value: string): string {
  return value.replace(/[\/\\]/g, '').replace(/[\x00-\x1f]/g, '');
}

export function sanitizePath(value: string): string {
  return value.replace(/[<>"|?*]/g, '').replace(/[\x00-\x1f]/g, '');
}