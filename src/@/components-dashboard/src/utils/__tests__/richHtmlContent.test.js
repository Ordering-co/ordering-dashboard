import { describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'
import { editorContextOf, richHtmlExtensions, tidyHtml } from '../../ui/src/components/Shared/RichHtmlEditor/richHtml'
import { previewDocument } from '../richHtmlContent'

// redesign CTA_BUTTON_STYLE, hexToRgb, the toolbar's initial colors and previewDocument moved out of
// RichHtmlEditor/richHtml.js and preview.js into this content module (they end up in the saved HTML or the preview
// iframe, not in the Dashboard's own paint). These three outputs were captured from the code BEFORE the move and are
// hard-coded here, so a change to the moved values breaks this test before it breaks a consumer's saved content.

describe('richHtmlContent: the editor output is byte-identical across the move', () => {
  it('the link-as-button HTML (createLink with isButton) is unchanged', () => {
    const editor = new Editor({ extensions: richHtmlExtensions, content: '<p>Visit us</p>' })
    editor.commands.focus('end')
    editorContextOf(editor).invoke('editor.createLink', { text: 'Order now', url: 'https://www.ordering.co/demo/', isNewWindow: true, isButton: true })
    const html = tidyHtml(editor.getHTML())
    editor.destroy()
    expect(html).toBe('<p>Visit us<a target="_blank" href="https://www.ordering.co/demo/"><button style="font-size: 9px; color: white; padding: 6px 11px; cursor: pointer; border-radius: 4px; background: rgb(44, 123, 229); border: medium;">Order now</button></a></p>')
  })

  it('a text color and a background color (hexToRgb through tidyHtml/setColor) are unchanged', () => {
    const editor = new Editor({ extensions: richHtmlExtensions, content: '<p>Red</p>' })
    editor.commands.selectAll()
    editor.chain().focus().setColor('#ff0000').run()
    editor.chain().focus().setBackgroundColor('#00ff00').run()
    const html = tidyHtml(editor.getHTML())
    editor.destroy()
    expect(html).toBe('<p><span style="background-color: rgb(0, 255, 0); color: rgb(255, 0, 0);">Red</span></p>')
  })

  it('previewDocument(html) is unchanged', () => {
    expect(previewDocument('<p>Hello <b>world</b></p>')).toBe(
      '<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<base target="_blank">\n<style>body { margin: 16px; font: 14px/1.5 system-ui, -apple-system, \'Segoe UI\', Roboto, sans-serif; color: #212529; background: #fff; }\nimg, iframe, video { max-width: 100%; }</style>\n</head>\n<body>\n<p>Hello <b>world</b></p>\n</body>\n</html>'
    )
  })
})
