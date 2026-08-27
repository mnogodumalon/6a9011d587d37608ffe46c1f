import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Loeschanfragen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    beschreibung?: string;
    kategorie?: LookupValue;
    prioritaet?: LookupValue;
    antragsteller_vorname?: string;
    antragsteller_nachname?: string;
    antragsteller_email?: string;
    antragsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    bestaetigung?: boolean;
  };
}

export const APP_IDS = {
  LOESCHANFRAGEN: '6a9011b51e6498f863f6285f',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'loeschanfragen': {
    kategorie: [{ key: "kundendaten", get label() { return lookupLabel('loeschanfragen', 'kategorie', "kundendaten") ?? "Kundendaten"; } }, { key: "produktdaten", get label() { return lookupLabel('loeschanfragen', 'kategorie', "produktdaten") ?? "Produktdaten"; } }, { key: "bestelldaten", get label() { return lookupLabel('loeschanfragen', 'kategorie', "bestelldaten") ?? "Bestelldaten"; } }, { key: "dokumente", get label() { return lookupLabel('loeschanfragen', 'kategorie', "dokumente") ?? "Dokumente"; } }, { key: "sonstiges", get label() { return lookupLabel('loeschanfragen', 'kategorie', "sonstiges") ?? "Sonstiges"; } }],
    prioritaet: [{ key: "niedrig", get label() { return lookupLabel('loeschanfragen', 'prioritaet', "niedrig") ?? "Niedrig"; } }, { key: "mittel", get label() { return lookupLabel('loeschanfragen', 'prioritaet', "mittel") ?? "Mittel"; } }, { key: "hoch", get label() { return lookupLabel('loeschanfragen', 'prioritaet', "hoch") ?? "Hoch"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'loeschanfragen': {
    'titel': 'string/text',
    'beschreibung': 'string/textarea',
    'kategorie': 'lookup/select',
    'prioritaet': 'lookup/radio',
    'antragsteller_vorname': 'string/text',
    'antragsteller_nachname': 'string/text',
    'antragsteller_email': 'string/email',
    'antragsdatum': 'date/date',
    'bestaetigung': 'bool',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateLoeschanfragen = StripLookup<Loeschanfragen['fields']>;