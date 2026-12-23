/**
 * CodeMirror 6 set-up (Phase 5). Imported lazily by CodeEditor, so the ~200 kB editor is only
 * downloaded when a code editor is actually shown. Keyboard users leave the editor with
 * Escape then Tab (CodeMirror's tab-focus mode), because Tab itself indents.
 */
import { basicSetup } from 'codemirror';
import { indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

const LANGUAGE_SUPPORT = { python, cpp, java };

// CodeMirror's default colours include #e40 (3.8:1 on white, below WCAG AA). Every colour here
// has at least 4.5:1 contrast on the white editor background (checked by the axe scan in e2e).
const accessibleHighlighting = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword, t.modifier], color: '#6d28d9' },
  { tag: [t.string, t.special(t.string), t.character, t.regexp], color: '#15803d' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#b45309' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: '#57534e', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.definition(t.function(t.variableName))], color: '#1d4ed8' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName)], color: '#0e7490' },
  { tag: [t.propertyName, t.attributeName], color: '#9d174d' },
  { tag: [t.processingInstruction, t.meta], color: '#7c2d12' },
  { tag: t.invalid, color: '#b91c1c' },
]);

export function createEditor({ parent, value, language, label, describedBy, onChange }) {
  const languageSlot = new Compartment();
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        syntaxHighlighting(accessibleHighlighting),
        keymap.of([indentWithTab]),
        EditorView.lineWrapping,
        languageSlot.of(LANGUAGE_SUPPORT[language]?.() ?? []),
        EditorView.contentAttributes.of({ 'aria-label': label, ...(describedBy ? { 'aria-describedby': describedBy } : {}) }),
        EditorView.updateListener.of((update) => { if (update.docChanged) onChange(update.state.doc.toString()); }),
      ],
    }),
  });
  return {
    view,
    setValue(next) {
      const current = view.state.doc.toString();
      if (current !== next) view.dispatch({ changes: { from: 0, to: current.length, insert: next } });
    },
    setLanguage(next) { view.dispatch({ effects: languageSlot.reconfigure(LANGUAGE_SUPPORT[next]?.() ?? []) }); },
    destroy() { view.destroy(); },
  };
}
