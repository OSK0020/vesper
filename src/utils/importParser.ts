import { BOARD_ACCENTS } from '../constants/boardAccents';
import { Bookmark, CustomBoardMeta, ParsedWorkspaceImport } from '../types';
import { getDomain } from './favicon';

interface RawBookmarkInput {
  id?: string | null;
  title?: string | null;
  url?: string | null;
  description?: string | null;
  pageName?: string | null;
  boardName?: string | null;
  pageOrder?: number | null;
  boardColumnIndex?: number | null;
  boardOrder?: number | null;
  bookmarkOrder?: number | null;
  status?: string | null;
  icon?: string | null;
  category?: string | null;
  boardAccentHex?: string | null;
}

function createUniqueId(prefix: string, index: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampColumnIndex(col: unknown): number {
  if (typeof col !== 'number' || Number.isNaN(col)) return 0;
  return Math.max(0, Math.min(3, Math.floor(col)));
}

function normalizeBookmark(raw: RawBookmarkInput, index: number, prefix: string): Bookmark | null {
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  if (!url) return null;

  const domain = getDomain(url);
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : domain || url;
  const pageName = typeof raw.pageName === 'string' && raw.pageName.trim() ? raw.pageName.trim().toUpperCase() : 'HOME';
  const boardName = typeof raw.boardName === 'string' && raw.boardName.trim() ? raw.boardName.trim().toUpperCase() : 'GENERAL';

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : createUniqueId(prefix, index),
    title,
    url,
    description: typeof raw.description === 'string' && raw.description.trim() ? raw.description.trim() : undefined,
    pageName,
    boardName,
    pageOrder: typeof raw.pageOrder === 'number' ? raw.pageOrder : 0,
    boardColumnIndex: clampColumnIndex(raw.boardColumnIndex),
    boardOrder: typeof raw.boardOrder === 'number' ? raw.boardOrder : 0,
    bookmarkOrder: typeof raw.bookmarkOrder === 'number' ? raw.bookmarkOrder : index,
    status: 'active',
    ...(typeof raw.icon === 'string' && raw.icon ? { icon: raw.icon } : {}),
    ...(typeof raw.category === 'string' && raw.category ? { category: raw.category } : {})
  };
}

function buildBoardsMetaFromBookmarks(bookmarks: Bookmark[], accentLookup?: Map<string, string>): CustomBoardMeta[] {
  const boardMap = new Map<string, CustomBoardMeta>();

  bookmarks.forEach((b) => {
    const pName = (b.pageName || 'HOME').toUpperCase();
    const bName = (b.boardName || 'GENERAL').toUpperCase();
    const key = `${pName}::${bName}`;
    if (!boardMap.has(key)) {
      const accentIndex = boardMap.size % BOARD_ACCENTS.length;
      const accentHex = accentLookup?.get(key) || BOARD_ACCENTS[accentIndex].hex;
      boardMap.set(key, {
        name: bName,
        pageName: pName,
        columnIndex: clampColumnIndex(b.boardColumnIndex),
        boardOrder: typeof b.boardOrder === 'number' ? b.boardOrder : 0,
        accentHex
      });
    }
  });

  return Array.from(boardMap.values());
}

/**
 * Parses either a LumiList portability export JSON or a standard VESPER backup JSON
 * into VESPER's normalized workspace structure.
 */
export function parseWorkspaceImport(rawInput: unknown): ParsedWorkspaceImport {
  if (!rawInput || typeof rawInput !== 'object') {
    throw new Error('Invalid JSON backup file structure.');
  }

  const data = rawInput as Record<string, unknown>;

  // 1. LumiList portability export schema
  if (data.exportType === 'lumilist-bookmark-portability' && Array.isArray(data.bookmarks)) {
    const activeRaw = (data.bookmarks as RawBookmarkInput[]).filter(
      (item) => item && item.status === 'active' && typeof item.url === 'string' && item.url.trim().length > 0
    );

    // Sort by pageOrder -> boardColumnIndex -> boardOrder -> bookmarkOrder
    activeRaw.sort((a, b) => {
      return (
        (a.pageOrder ?? 0) - (b.pageOrder ?? 0) ||
        (a.boardColumnIndex ?? 0) - (b.boardColumnIndex ?? 0) ||
        (a.boardOrder ?? 0) - (b.boardOrder ?? 0) ||
        (a.bookmarkOrder ?? 0) - (b.bookmarkOrder ?? 0)
      );
    });

    const accentLookup = new Map<string, string>();
    const importedBookmarks: Bookmark[] = [];

    activeRaw.forEach((item, idx) => {
      const normalized = normalizeBookmark(item, idx, 'lumilist');
      if (normalized) {
        importedBookmarks.push(normalized);
        if (typeof item.boardAccentHex === 'string' && item.boardAccentHex.trim()) {
          const key = `${normalized.pageName}::${normalized.boardName}`;
          accentLookup.set(key, item.boardAccentHex.trim());
        }
      }
    });

    const importedBoardsMeta = buildBoardsMetaFromBookmarks(importedBookmarks, accentLookup);

    return {
      importedBookmarks,
      importedBoardsMeta
    };
  }

  // 2. Standard VESPER backup schema (`importedBookmarks`)
  if (Array.isArray(data.importedBookmarks)) {
    const importedBookmarks = (data.importedBookmarks as Partial<Bookmark>[])
      .filter((b) => b && b.status !== 'deleted' && b.status !== 'trashed')
      .map((b, idx) => normalizeBookmark(b, idx, 'vesper'))
      .filter((b): b is Bookmark => b !== null);

    const importedBoardsMeta = Array.isArray(data.importedBoardsMeta)
      ? (data.importedBoardsMeta as CustomBoardMeta[])
      : buildBoardsMetaFromBookmarks(importedBookmarks);

    const importedPreferences =
      data.importedPreferences && typeof data.importedPreferences === 'object'
        ? (data.importedPreferences as { brightnessMode?: string; glassMode?: string })
        : undefined;

    return {
      importedBookmarks,
      importedBoardsMeta,
      importedPreferences
    };
  }

  // 3. VESPER v2 / initialBookmarks.json schema (`bookmarks` array without LumiList exportType)
  if (Array.isArray(data.bookmarks)) {
    const importedBookmarks = (data.bookmarks as Partial<Bookmark>[])
      .filter((b) => b && b.status !== 'deleted' && b.status !== 'trashed')
      .map((b, idx) => normalizeBookmark(b, idx, 'vesper'))
      .filter((b): b is Bookmark => b !== null);

    const importedBoardsMeta = Array.isArray(data.customBoardsMeta)
      ? (data.customBoardsMeta as CustomBoardMeta[])
      : buildBoardsMetaFromBookmarks(importedBookmarks);

    return {
      importedBookmarks,
      importedBoardsMeta
    };
  }

  throw new Error('Unsupported JSON schema. Expected a VESPER backup or LumiList export file.');
}
