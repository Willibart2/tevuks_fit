// Backup: one JSON file with every table, photos and sounds included as base64.
// Import replaces all data on this device (after a confirmation in the UI).
import { db, type TevuksDb } from './db';

export const BACKUP_APP = 'tevuks_fit';
export const BACKUP_FORMAT = 1;

/** Tables in the backup. "active" (a running workout) is device-local and left out. */
export const BACKUP_TABLES = ['settings', 'sessions', 'sets', 'dayLog', 'progress', 'measurements', 'photos', 'tests', 'extras'] as const;
type TableName = (typeof BACKUP_TABLES)[number];

interface EncodedBlob {
  $blob: string;
  type: string;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  appVersion?: string;
  tables: Partial<Record<TableName, Record<string, unknown>[]>>;
}

export interface BackupSummary {
  sessions: number;
  photos: number;
  measurements: number;
  exportedAt: string;
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encodeRow(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Blob) out[k] = { $blob: toBase64(new Uint8Array(await v.arrayBuffer())), type: v.type } satisfies EncodedBlob;
    else out[k] = v;
  }
  return out;
}

function decodeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v && typeof v === 'object' && '$blob' in v) {
      const e = v as EncodedBlob;
      out[k] = new Blob([fromBase64(e.$blob)], { type: e.type });
    } else out[k] = v;
  }
  return out;
}

export async function exportBackup(database: TevuksDb = db, appVersion?: string): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  for (const name of BACKUP_TABLES) {
    const rows = (await database.table(name).toArray()) as Record<string, unknown>[];
    tables[name] = await Promise.all(rows.map(encodeRow));
  }
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), appVersion, tables };
}

/** Throws a readable error key when the file is not a backup of this app. */
export function parseBackup(json: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('notJson');
  }
  const f = data as Partial<BackupFile>;
  if (!f || f.app !== BACKUP_APP || typeof f.tables !== 'object' || !f.tables) throw new Error('notBackup');
  if ((f.format ?? 0) > BACKUP_FORMAT) throw new Error('newerFormat');
  return f as BackupFile;
}

export function summarizeBackup(f: BackupFile): BackupSummary {
  return {
    sessions: f.tables.sessions?.length ?? 0,
    photos: f.tables.photos?.length ?? 0,
    measurements: f.tables.measurements?.length ?? 0,
    exportedAt: f.exportedAt,
  };
}

/** Replaces all data with the backup's content. */
export async function importBackup(f: BackupFile, database: TevuksDb = db): Promise<void> {
  const names = BACKUP_TABLES.map((n) => database.table(n));
  await database.transaction('rw', names, async () => {
    for (const name of BACKUP_TABLES) {
      const table = database.table(name);
      await table.clear();
      const rows = f.tables[name] ?? [];
      if (rows.length) await table.bulkPut(rows.map(decodeRow));
    }
  });
}

export function backupFileName(d = new Date()): string {
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `tevuks-fit-backup-${iso}.json`;
}
