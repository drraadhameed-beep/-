import type { ArchiveEntry } from '../types/manuscript';

const STORAGE_KEY = 'diwan_al_tahqiq_archive_v1';
const MAX_ENTRIES = 40;

export function loadArchive(): ArchiveEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveArchiveEntry(entry: Omit<ArchiveEntry, 'id' | 'createdAt'>): ArchiveEntry {
  const created: ArchiveEntry = {
    ...entry,
    id: `${entry.type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const current = loadArchive();
    const updated = [created, ...current].slice(0, MAX_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues silently while returning created record
  }
  return created;
}

export function deleteArchiveEntry(id: string): ArchiveEntry[] {
  try {
    const updated = loadArchive().filter((item) => item.id !== id);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}
