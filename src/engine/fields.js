/**
 * Field factories used by lesson definitions to describe their inputs.
 * Each field knows how to parse the text a student typed and how to format a
 * value back into text (for presets and random inputs).
 */
import {
  formatDirectedEdges, formatDirectedWeightedEdges, formatEdges, formatItems, formatPairs, formatLevelOrder, formatIntervals, formatList, formatOps, formatWeightedEdges,
  parseDirectedEdges, parseDirectedWeightedEdges, parseEdges, parseItems, parsePairs, parseLevelOrder, parseInteger, parseIntervals, parseIntList, parseOps, parseText, parseWeightedEdges,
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

export const weightedEdgesField = (name, label, limits = {}, help = 'Weighted edges like 0-1:4, 0-2:1 (from-to:weight, nodes numbered from 0)') => ({
  name, label, kind: 'text', help, placeholder: '0-1:4, 0-2:1, 1-3:2',
  parse: (raw) => parseWeightedEdges(raw, limits),
  format: formatWeightedEdges,
});

export const directedEdgesField = (name, label, limits = {}, help = 'Directed edges like 0>1, 0>2 (from>to, nodes numbered from 0)') => ({
  name, label, kind: 'text', help, placeholder: '0>1, 0>2, 1>3',
  parse: (raw) => parseDirectedEdges(raw, limits),
  format: formatDirectedEdges,
});

export const intervalsField = (name, label, limits = {}, help = 'Activities like 1-4, 3-5, 0-6 (start-finish)') => ({
  name, label, kind: 'text', help, placeholder: '1-4, 3-5, 0-6',
  parse: (raw) => parseIntervals(raw, limits),
  format: formatIntervals,
});

export const directedWeightedEdgesField = (name, label, limits = {}, help = 'Directed weighted edges like 0>1:4, 1>2:-3 (from>to:weight; negative weights allowed)') => ({
  name, label, kind: 'text', help, placeholder: '0>1:4, 1>2:-3',
  parse: (raw) => parseDirectedWeightedEdges(raw, limits),
  format: formatDirectedWeightedEdges,
});

export const levelOrderField = (name, label, limits = {}, help = 'Level order, left to right; null (or -) for a missing child, e.g. 1, 2, 3, null, 5') => ({
  name, label, kind: 'text', help, placeholder: '1, 2, 3, null, 5',
  parse: (raw) => parseLevelOrder(raw, limits),
  format: formatLevelOrder,
});

export const itemsField = (name, label, limits = {}, help = 'Items as value:weight, e.g. 60:10, 100:20, 120:30') => ({
  name, label, kind: 'text', help, placeholder: '60:10, 100:20',
  parse: (raw) => parseItems(raw, limits),
  format: formatItems,
});

export const pairsField = (name, label, limits = {}, help = 'Pairs like 1:2, -3:4') => ({
  name, label, kind: 'text', help, placeholder: '1:2, -3:4',
  parse: (raw) => parsePairs(raw, { label, ...limits }),
  format: formatPairs,
});

export const selectField = (name, label, options) => ({
  name, label, kind: 'select', options,
  parse: (raw) => (options.some((o) => o.value === raw) ? { value: raw } : { error: `Choose a valid ${label}.` }),
  format: (v) => v,
});
