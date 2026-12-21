/**
 * Field factories used by lesson definitions to describe their inputs.
 * Each field knows how to parse the text a student typed and how to format a
 * value back into text (for presets and random inputs).
 */
import {
  formatEdges, formatList, formatOps, parseEdges, parseInteger, parseIntList, parseOps, parseText,
} from './inputs';

export const listField = (name, label, limits = {}, help = '') => ({
  name, label, kind: 'text', help,
  placeholder: 'e.g. 5, 1, 4, 2, 8',
  parse: (raw) => parseIntList(raw, { label, ...limits }),
  format: formatList,
});

export const intField = (name, label, limits = {}, help = '') => ({
  name, label, kind: 'number', help,
  parse: (raw) => parseInteger(raw, { label, ...limits }),
  format: (v) => String(v),
});

export const textField = (name, label, limits = {}, help = '') => ({
  name, label, kind: 'text', help,
  parse: (raw) => parseText(raw, { label, ...limits }),
  format: (v) => v,
});

export const opsField = (name, label, ops, limits = {}, help = '') => ({
  name, label, kind: 'text', help: help || `Operations: ${Object.entries(ops).map(([k, n]) => (n ? `${k} x` : k)).join(', ')}`,
  placeholder: Object.entries(ops).map(([k, n]) => (n ? `${k} 5` : k)).slice(0, 3).join(', '),
  parse: (raw) => parseOps(raw, ops, { label, ...limits }),
  format: formatOps,
});

export const edgesField = (name, label, limits = {}, help = 'Edges like 0-1, 0-2, 1-3 (nodes numbered from 0)') => ({
  name, label, kind: 'text', help,
  placeholder: '0-1, 0-2, 1-3',
  parse: (raw) => parseEdges(raw, limits),
  format: formatEdges,
});

export const selectField = (name, label, options) => ({
  name, label, kind: 'select', options,
  parse: (raw) => (options.some((o) => o.value === raw) ? { value: raw } : { error: `Choose a valid ${label}.` }),
  format: (v) => v,
});
