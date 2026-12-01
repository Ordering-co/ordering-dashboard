import React, { useEffect, useRef } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { CodeHost } from './styles'

const LANGUAGES = { html, css }

// redesign CodeMirror's theme takes CSS strings, so these read the same tokens as styles.js (CodeHost
// mirrors the min-height while this chunk loads). No --od-* fits 240px/480px exactly, so they are the control
// height composed, like the previous commit's insert-image.css (`calc(var(--od-x-control-height) * 3.75)`).
const theme = EditorView.theme({
  '&': { fontSize: 'var(--od-x-type-ui-size)', backgroundColor: 'var(--od-bg)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--od-font-mono)', minHeight: 'calc(var(--od-x-control-height) * 7.5)', maxHeight: 'calc(var(--od-x-control-height) * 15)', overflow: 'auto' },
  '.cm-content': { padding: 'var(--od-space-2) 0' }
})

// CodeMirror is the editor of a single language. It owns its text while it is open: `value` is only the text it starts with, and
// `onChange` hears every edit.
export const CodeEditor = ({ language, value, onChange, label, invalid, describedBy }) => {
  const host = useRef(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const attributes = {
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': label || '',
      ...(invalid ? { 'aria-invalid': 'true' } : {}),
      ...(describedBy ? { 'aria-describedby': describedBy } : {})
    }
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value ?? '',
        extensions: [
          basicSetup,
          LANGUAGES[language](),
          theme,
          EditorView.contentAttributes.of(attributes),
          EditorView.updateListener.of(update => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString())
          })
        ]
      })
    })
    return () => view.destroy()
    // The editor is created once per tab; `value` is its starting text and typing never goes back through props.
  }, [language])

  return <CodeHost ref={host} />
}

export default CodeEditor
