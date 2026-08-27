import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [
    'titel',
    'beschreibung',
    'kategorie',
    'prioritaet',
    { row: ['antragsteller_vorname', 'antragsteller_nachname'] },
    'antragsteller_email',
    'antragsdatum',
    'bestaetigung',
  ],
  defaults: {
    'antragsdatum': { kind: 'today' },
    'prioritaet': { kind: 'lookup', key: 'mittel', label: 'Mittel' },
    'bestaetigung': { kind: 'literal', value: false },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};

export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
