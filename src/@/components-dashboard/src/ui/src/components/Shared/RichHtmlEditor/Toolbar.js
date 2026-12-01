import React, { useState } from 'react'
import { useEditorState } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  Bold,
  CodeXml,
  Eraser,
  FoldHorizontal,
  FoldVertical,
  Highlighter,
  Image,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Table,
  Trash2,
  Type,
  Underline,
  Video
} from 'lucide-react'

import { IconButton } from '../Product'
import { TOOLBAR_BACKGROUND_COLOR, TOOLBAR_TEXT_COLOR } from '../../../../../utils/richHtmlContent'
import { ColorTool, ToolGroup, ToolSelect, ToolSelectWrap, ToolbarBar } from './styles'

// redesign the icons used to carry their own `size='1em'` (a sized() wrapper) because the plain
// `ToolButton` did not set one; Product's IconButton sizes its icon itself (`--od-x-icon`), so these are the
// bare lucide components, aliased to the names the toolbar's bootstrap-icon history used.
const ArrowBarDown = BetweenHorizontalEnd
const ArrowBarRight = BetweenVerticalEnd
const ArrowsCollapse = FoldVertical
const ArrowsCollapseVertical = FoldHorizontal
const CameraVideo = Video
const CodeSlash = CodeXml
const Fonts = Type
const Link45deg = LinkIcon
const ListOl = ListOrdered
const ListUl = List
const TextCenter = AlignCenter
const TextIndentLeft = IndentIncrease
const TextIndentRight = IndentDecrease
const TextLeft = AlignLeft
const TextRight = AlignRight
const Trash3 = Trash2
const TypeBold = Bold
const TypeItalic = Italic
const TypeUnderline = Underline

const HEADINGS = [1, 2, 3, 4, 5, 6]
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 18, 24, 36]
const ALIGNMENTS = ['left', 'center', 'right', 'justify']
const INDENT_STEP = 25
const INDENTED = ['paragraph', 'heading']

// Inside a list it nests the item; elsewhere it moves the block by the margin Summernote used, so pages written with it keep their steps.
const indent = (chain, editor, step) => {
  if (editor.isActive('listItem')) return step > 0 ? chain.sinkListItem('listItem') : chain.liftListItem('listItem')
  return chain.command(({ tr, state }) => {
    const { from, to } = state.selection
    state.doc.nodesBetween(from, to, (node, position) => {
      if (!INDENTED.includes(node.type.name)) return
      const margin = Math.max(0, (parseInt(node.attrs.marginLeft, 10) || 0) + step)
      tr.setNodeMarkup(position, undefined, { ...node.attrs, marginLeft: margin ? `${margin}px` : null })
    })
    return true
  })
}

const blockOf = (editor) => {
  if (editor.isActive('codeBlock')) return 'pre'
  if (editor.isActive('blockquote')) return 'blockquote'
  const level = HEADINGS.find(heading => editor.isActive('heading', { level: heading }))
  return level ? `h${level}` : 'p'
}

const setBlock = (editor, block) => {
  const chain = editor.chain().focus()
  if (editor.isActive('blockquote') && block !== 'blockquote') chain.unsetBlockquote()
  if (block === 'pre') return chain.setCodeBlock().run()
  if (block === 'blockquote') return chain.setParagraph().setBlockquote().run()
  if (block.startsWith('h')) return chain.setHeading({ level: Number(block.slice(1)) }).run()
  return chain.setParagraph().run()
}

// redesign Product has no compact toolbar color tool (ColorField wraps the legacy bootstrap picker,
// by-file, not suitable for a dense formatting bar), so this stays a native `<input type='color'>` with its icon
// and swatch styled from tokens.
const ColorPicker = ({ label, Icon, color, disabled, onChange }) => (
  <ColorTool title={label} $disabled={disabled}>
    <Icon className='odc-icon' aria-hidden='true' />
    <span style={{ background: color }} />
    <input type='color' aria-label={label} value={color} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
  </ColorTool>
)

export const Toolbar = ({ editor, t, codeView, video = true, onToggleCode, onCodeIntent, onInsert }) => {
  const [textColor, setTextColor] = useState(TOOLBAR_TEXT_COLOR)
  const [background, setBackground] = useState(TOOLBAR_BACKGROUND_COLOR)
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => current
      ? {
          block: blockOf(current),
          bold: current.isActive('bold'),
          italic: current.isActive('italic'),
          underline: current.isActive('underline'),
          bulletList: current.isActive('bulletList'),
          orderedList: current.isActive('orderedList'),
          align: ALIGNMENTS.find(align => current.isActive({ textAlign: align })) || 'left',
          fontSize: current.getAttributes('textStyle').fontSize || '',
          table: current.isActive('table')
        }
      : {}
  }) || {}
  const disabled = codeView || !editor

  const tool = (label, Icon, command, pressed) => (
    <IconButton
      icon={Icon}
      label={label}
      variant='ghost'
      aria-pressed={pressed === undefined ? undefined : !!pressed}
      disabled={disabled}
      onClick={() => command(editor.chain().focus()).run()}
    />
  )

  return (
    <ToolbarBar role='toolbar' aria-label={t('HTML_EDITOR_TOOLBAR', 'Formatting')}>
      <ToolGroup>
        <ToolSelectWrap>
          <ToolSelect
            aria-label={t('HTML_EDITOR_TEXT_STYLE', 'Text style')}
            value={state.block || 'p'}
            disabled={disabled}
            onChange={(event) => setBlock(editor, event.target.value)}
          >
            <option value='p'>{t('HTML_EDITOR_NORMAL', 'Normal')}</option>
            {HEADINGS.map(level => <option key={level} value={`h${level}`}>{t('HTML_EDITOR_HEADING', 'Heading _level_').replace('_level_', level)}</option>)}
            <option value='blockquote'>{t('HTML_EDITOR_QUOTE', 'Quote')}</option>
            <option value='pre'>{t('HTML_EDITOR_CODE_BLOCK', 'Code')}</option>
          </ToolSelect>
        </ToolSelectWrap>
      </ToolGroup>
      <ToolGroup>
        {tool(t('HTML_EDITOR_BOLD', 'Bold'), TypeBold, chain => chain.toggleBold(), state.bold)}
        {tool(t('HTML_EDITOR_ITALIC', 'Italic'), TypeItalic, chain => chain.toggleItalic(), state.italic)}
        {tool(t('HTML_EDITOR_UNDERLINE', 'Underline'), TypeUnderline, chain => chain.toggleUnderline(), state.underline)}
        {tool(t('HTML_EDITOR_CLEAR', 'Clear formatting'), Eraser, chain => chain.unsetAllMarks())}
      </ToolGroup>
      <ToolGroup>
        <ToolSelectWrap>
          <ToolSelect
            aria-label={t('HTML_EDITOR_FONT_SIZE', 'Font size')}
            value={state.fontSize || ''}
            disabled={disabled}
            onChange={(event) => {
              const size = event.target.value
              const chain = editor.chain().focus()
              return (size ? chain.setFontSize(size) : chain.unsetFontSize()).run()
            }}
          >
            <option value=''>{t('HTML_EDITOR_FONT_SIZE_DEFAULT', 'Size')}</option>
            {FONT_SIZES.map(size => <option key={size} value={`${size}px`}>{size}</option>)}
          </ToolSelect>
        </ToolSelectWrap>
        <ColorPicker
          label={t('HTML_EDITOR_TEXT_COLOR', 'Text color')}
          Icon={Fonts}
          color={textColor}
          disabled={disabled}
          onChange={(color) => {
            setTextColor(color)
            editor.chain().focus().setColor(color).run()
          }}
        />
        <ColorPicker
          label={t('HTML_EDITOR_BACKGROUND_COLOR', 'Background color')}
          Icon={Highlighter}
          color={background}
          disabled={disabled}
          onChange={(color) => {
            setBackground(color)
            editor.chain().focus().setBackgroundColor(color).run()
          }}
        />
      </ToolGroup>
      <ToolGroup>
        {tool(t('HTML_EDITOR_BULLET_LIST', 'Bulleted list'), ListUl, chain => chain.toggleBulletList(), state.bulletList)}
        {tool(t('HTML_EDITOR_ORDERED_LIST', 'Numbered list'), ListOl, chain => chain.toggleOrderedList(), state.orderedList)}
        {tool(t('HTML_EDITOR_ALIGN_LEFT', 'Align left'), TextLeft, chain => chain.setTextAlign('left'), state.align === 'left')}
        {tool(t('HTML_EDITOR_ALIGN_CENTER', 'Center'), TextCenter, chain => chain.setTextAlign('center'), state.align === 'center')}
        {tool(t('HTML_EDITOR_ALIGN_RIGHT', 'Align right'), TextRight, chain => chain.setTextAlign('right'), state.align === 'right')}
        {tool(t('HTML_EDITOR_ALIGN_JUSTIFY', 'Justify'), AlignJustify, chain => chain.setTextAlign('justify'), state.align === 'justify')}
        {tool(t('HTML_EDITOR_OUTDENT', 'Decrease indent'), TextIndentRight, chain => indent(chain, editor, -INDENT_STEP))}
        {tool(t('HTML_EDITOR_INDENT', 'Increase indent'), TextIndentLeft, chain => indent(chain, editor, INDENT_STEP))}
      </ToolGroup>
      <ToolGroup>
        {tool(t('HTML_EDITOR_INSERT_TABLE', 'Insert table'), Table, chain => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: false }))}
        {state.table && (
          <>
            {tool(t('HTML_EDITOR_ADD_ROW', 'Add row'), ArrowBarDown, chain => chain.addRowAfter())}
            {tool(t('HTML_EDITOR_ADD_COLUMN', 'Add column'), ArrowBarRight, chain => chain.addColumnAfter())}
            {tool(t('HTML_EDITOR_DELETE_ROW', 'Delete row'), ArrowsCollapse, chain => chain.deleteRow())}
            {tool(t('HTML_EDITOR_DELETE_COLUMN', 'Delete column'), ArrowsCollapseVertical, chain => chain.deleteColumn())}
            {tool(t('HTML_EDITOR_DELETE_TABLE', 'Delete table'), Trash3, chain => chain.deleteTable())}
          </>
        )}
      </ToolGroup>
      <ToolGroup>
        <IconButton icon={Link45deg} label={t('INSERT_LINK', 'Insert link')} variant='ghost' disabled={disabled} onClick={() => onInsert('link')} />
        <IconButton icon={Image} label={t('INSERT_IMAGE', 'Insert image')} variant='ghost' disabled={disabled} onClick={() => onInsert('image')} />
        {video && <IconButton icon={CameraVideo} label={t('INSERT_VIDEO', 'Insert video')} variant='ghost' disabled={disabled} onClick={() => onInsert('video')} />}
      </ToolGroup>
      <ToolGroup>
        <IconButton
          icon={CodeSlash}
          label={t('HTML_EDITOR_CODE_VIEW', 'Edit as HTML')}
          variant='ghost'
          aria-pressed={codeView}
          disabled={!editor}
          // Pointing at or focusing the button starts loading the code editor, so the click rarely has to wait for it.
          onMouseEnter={onCodeIntent}
          onFocus={onCodeIntent}
          onClick={onToggleCode}
        />
      </ToolGroup>
    </ToolbarBar>
  )
}
