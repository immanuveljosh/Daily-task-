import { createSign } from 'node:crypto';
import { HttpError } from './server.js';

/** Text, numbers and empty cells. Sent as RAW, so Google never runs text as a formula. */
export type Cell = string | number;

export interface Tab {
  title: string;
  header: string[];
  rows: Cell[][];
}

interface GoogleSettings {
  email: string;
  privateKey: string;
  sheetId: string;
}

const API = 'https://sheets.googleapis.com/v4/spreadsheets';
const ROWS_PER_REQUEST = 2000;

/** `null` when Google Sheets is not set up. */
export function googleSettings(): GoogleSettings | null {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  // The key is often pasted with quotes and with \n in place of real line breaks.
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.trim().replace(/^"|"$/g, '').replaceAll('\\n', '\n');
  // Accept the whole address of the Sheet as well as only its id.
  const sheet = process.env.GOOGLE_SHEET_ID?.trim();
  const sheetId = sheet && (/\/d\/([\w-]+)/.exec(sheet)?.[1] ?? sheet);
  return email && privateKey && sheetId ? { email, privateKey, sheetId } : null;
}

const problem = (message: string) => new HttpError(502, 'server', message);

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(25_000) });
  } catch {
    throw problem('Google could not be reached. Try again in a moment.');
  }
}

/** Swaps the service account key for a token that works for one hour. */
async function getToken({ email, privateKey }: GoogleSettings): Promise<string> {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  let signature: string;
  try {
    signature = createSign('RSA-SHA256').update(unsigned).sign(privateKey, 'base64url');
  } catch {
    throw problem('GOOGLE_PRIVATE_KEY is not a complete key. Copy it again from the JSON file.');
  }
  const response = await send('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string };
  if (!body.access_token)
    throw problem('Google did not accept the service account. Check GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY.');
  return body.access_token;
}

/** 1 → A, 27 → AA */
function columnName(n: number): string {
  let s = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

interface SheetProperties {
  sheetId: number;
  title: string;
  gridProperties: { rowCount: number; columnCount: number };
}

/**
 * Makes each tab hold exactly the given rows. New values are written over the old ones and only
 * then are left-over rows cleared, so a failure half way never leaves an empty Sheet.
 */
export async function replaceTabs(settings: GoogleSettings, tabs: Tab[]): Promise<void> {
  const token = await getToken(settings);

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await send(`${API}/${encodeURIComponent(settings.sheetId)}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.ok) return (await response.json()) as T;
    const text = await response.text();
    console.error('Google Sheets', response.status, text);
    if (response.status === 403 && /SERVICE_DISABLED|has not been used/.test(text))
      throw problem('Turn on the Google Sheets API in your Google Cloud project, wait a minute and try again.');
    if (response.status === 403) throw problem(`Share the Sheet with ${settings.email} as Editor, then try again.`);
    if (response.status === 404) throw problem('The Google Sheet was not found. Check GOOGLE_SHEET_ID.');
    if (response.status === 429) throw problem('Google is limiting requests. Wait a minute and try again.');
    if (/must not be an Office file/.test(text))
      throw problem('This is an Excel file. Open it in Google Sheets and choose File, Save as Google Sheets.');
    throw problem('Google Sheets returned an error. Try again in a moment.');
  }

  const { sheets } = await call<{ sheets: { properties: SheetProperties }[] }>(
    'GET',
    '?fields=sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))',
  );
  const existing = new Map(sheets.map((s) => [s.properties.title.toLowerCase(), s.properties]));

  // Add missing tabs and make small ones big enough.
  const requests = tabs.flatMap((tab): object[] => {
    const rowCount = tab.rows.length + 2;
    const columnCount = tab.header.length;
    const sheet = existing.get(tab.title.toLowerCase());
    if (!sheet)
      return [{ addSheet: { properties: { title: tab.title, gridProperties: { rowCount, columnCount, frozenRowCount: 1 } } } }];
    const grid = sheet.gridProperties;
    if (grid.rowCount >= rowCount && grid.columnCount >= columnCount) return [];
    return [
      {
        updateSheetProperties: {
          properties: {
            sheetId: sheet.sheetId,
            gridProperties: {
              rowCount: Math.max(grid.rowCount, rowCount),
              columnCount: Math.max(grid.columnCount, columnCount),
            },
          },
          fields: 'gridProperties.rowCount,gridProperties.columnCount',
        },
      },
    ];
  });
  if (requests.length) await call('POST', ':batchUpdate', { requests });

  for (const tab of tabs) {
    const all: Cell[][] = [tab.header, ...tab.rows];
    for (let start = 0; start < all.length; start += ROWS_PER_REQUEST) {
      await call('POST', '/values:batchUpdate', {
        valueInputOption: 'RAW',
        data: [{ range: `'${tab.title}'!A${start + 1}`, values: all.slice(start, start + ROWS_PER_REQUEST) }],
      });
    }
  }
  await call('POST', '/values:batchClear', {
    ranges: tabs.map((tab) => `'${tab.title}'!A${tab.rows.length + 2}:${columnName(tab.header.length)}`),
  });
}
