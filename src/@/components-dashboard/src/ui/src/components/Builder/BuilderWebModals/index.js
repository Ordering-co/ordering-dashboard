import React, { useState } from 'react'

import { BuilderSiteSettings as BuilderSiteSettingsController, ToastType, useLanguage, useToast, useUtils } from '../../../../../index'
import { ArrowDown, ArrowUp, CircleAlert, Info, Megaphone, Plus, Trash2 } from '../../Shared/Icon'
import { Button, ConfirmDialog, DataTable, Dialog, EmptyState, IconButton, InlineNotice, RadioGroup, Skeleton, Status } from '../../Shared/Product'
import '../BuilderWebSite/builder-site.css'
import '../ThemeSchemaEditor/theme-editor.css'
import { ModalEditor } from './ModalEditor'
import { TemplateMedia } from './TemplateMedia'
import { appNeedsSetup, modalName, stateLabel, templateHelp, templateLabel, whenWhere } from './labels'
import {
  MODAL_KEYS,
  MODAL_SLOTS,
  MODAL_TEMPLATES,
  firstFreeSlot,
  hasAppIds,
  isUsed,
  newModalValues,
  offered,
  readSlot,
  readSlotRaw,
  schemaHasModals,
  slotPath,
  slotsInvalid,
  stateOf,
  validateSlot
} from './modalsModel'
import './builder-modals.css'

// the Modals tab of a website. The modals are `site.modals.m1…m3` of the website's settings: the same controller as the
// Website settings tab reads and saves them (`BuilderSiteSettings`: edits, Save, Discard, image upload), so nothing here calls the API.
// A slot with a template is a modal; the order of the slots is their priority (the first one that applies shows).

const PendingCell = ({ t }) => <span className='odc-bm-pending'>{t('BUILDER_MODALS_PENDING', 'Pending backend')}</span>

const BuilderWebModalsUI = (props) => {
  const { schemaState, reloadSchema, hasEdits, saving, save, discard, setValue, fieldErrors, onGoToSettings } = props
  const [, t] = useLanguage()
  const [{ parseDate }] = useUtils()
  const [, { showToast }] = useToast()
  const { schema, format } = schemaState
  // `null`: the list; a slot: its editor. A new modal is a slot with a template that isn't saved yet: Discard takes it back to the list.
  const [opened, setOpened] = useState(null)
  const [choosing, setChoosing] = useState(false)
  const [pick, setPick] = useState('')
  const [toDelete, setToDelete] = useState(null)

  if (schemaState.loading && !schema) {
    return (
      <div className='odc-bs-busy' aria-busy='true'>
        <span className='odc-sr-only'>{t('LOADING', 'Loading')}</span>
        <Skeleton shape='box' block='calc(var(--od-space-6) + var(--od-space-6))' />
        <Skeleton shape='box' block='calc(var(--od-space-10) * 2.5)' />
      </div>
    )
  }

  if (schemaState.error) {
    return (
      <EmptyState
        tone='error'
        icon={CircleAlert}
        titleAs='h2'
        title={t('BUILDER_MODALS_LOAD_ERROR', 'We couldn’t load the modals')}
        description={t('BUILDER_LOAD_ERROR_HELP', 'Check your connection and try again.')}
        action={<Button variant='primary' onClick={reloadSchema}>{t('BUILDER_RETRY', 'Try again')}</Button>}
      />
    )
  }

  if (!schemaHasModals(schema)) {
    return (
      <EmptyState
        icon={Megaphone}
        titleAs='h2'
        title={t('BUILDER_MODALS_UNAVAILABLE', 'This website has no modals yet')}
        description={t('BUILDER_MODALS_UNAVAILABLE_HELP', 'Its theme schema doesn’t include them. Try again later.')}
      />
    )
  }

  const slots = Object.fromEntries(MODAL_SLOTS.map(slot => [slot, readSlot(props, schema, slot)]))
  const used = MODAL_SLOTS.filter(slot => isUsed(slots[slot]))
  const free = firstFreeSlot(slots)
  const hasApp = hasAppIds(props, schema)
  const invalid = slotsInvalid(schema, slots)
  const editing = opened && isUsed(slots[opened]) ? opened : null
  const apiErrorsOf = (slot) => Object.fromEntries(MODAL_KEYS.filter(key => fieldErrors?.[slotPath(slot, key).join('.')]).map(key => [key, true]))

  const change = (slot) => (key, value) => setValue(slotPath(slot, key), value)

  /** Writes a slot's values into another, as they are set: what isn't set takes its default back. */
  const write = (slot, raw) => MODAL_KEYS.forEach(key => setValue(slotPath(slot, key), raw[key].own ? raw[key].value : null))

  const swap = (a, b) => {
    const first = readSlotRaw(props, schema, a)
    const second = readSlotRaw(props, schema, b)
    write(a, second)
    write(b, first)
  }

  const clear = (slot) => MODAL_KEYS.forEach(key => setValue(slotPath(slot, key), null))

  const open = () => {
    setPick(hasApp ? 'app' : 'offer')
    setChoosing(true)
  }

  const create = () => {
    const slot = firstFreeSlot(slots)
    if (!slot || !pick) return
    Object.entries(newModalValues(pick)).forEach(([key, value]) => setValue(slotPath(slot, key), value))
    setChoosing(false)
    setOpened(slot)
  }

  const saveAll = async () => {
    if (invalid) return { ok: false }
    const { ok } = await save()
    if (ok) showToast(ToastType.Success, t('BUILDER_MODALS_SAVED', 'Modals saved'))
    return { ok }
  }

  const confirmDelete = () => {
    clear(toDelete)
    setToDelete(null)
  }

  if (editing) {
    const errors = validateSlot(schema, editing, slots[editing])
    return (
      <ModalEditor
        slot={editing}
        values={slots[editing]}
        schema={schema}
        format={format}
        errors={errors}
        apiErrors={apiErrorsOf(editing)}
        hasApp={hasApp}
        hasEdits={hasEdits}
        saving={saving}
        canSave={Object.keys(errors).length === 0}
        uploadImage={props.uploadImage}
        editorAction={props.editorAction}
        t={t}
        onChange={change(editing)}
        onBack={() => setOpened(null)}
        onSave={saveAll}
        onDiscard={discard}
      />
    )
  }

  const columns = [
    {
      id: 'name',
      header: t('BUILDER_MODALS_COL_MODAL', 'Modal'),
      rowHeader: true,
      cell: (slot) => (
        <span className='odc-bm-namecell'>
          <button type='button' className='odc-bm-name' onClick={() => setOpened(slot)}>{modalName(slots[slot], t)}</button>
          <span className='odc-bm-sub'>{templateLabel(slots[slot].template, t)}</span>
        </span>
      )
    },
    {
      id: 'state',
      header: t('BUILDER_MODALS_COL_STATE', 'Status'),
      cell: (slot) => {
        const values = slots[slot]
        const state = stateOf(values)
        const { family, label } = stateLabel(state, t)
        return <Status family={family} label={state === 'scheduled' ? `${label} · ${parseDate(values.starts_on, { dateOnly: true, utc: false })}` : label} />
      }
    },
    { id: 'when', className: 'odc-bm-wrap', header: t('BUILDER_MODALS_COL_WHEN', 'When and where'), cell: (slot) => whenWhere(slots[slot], t) },
    { id: 'views', className: 'odc-bm-wrap', header: t('BUILDER_MODALS_VIEWS', 'Views'), align: 'end', cell: () => <PendingCell t={t} /> },
    { id: 'clicks', className: 'odc-bm-wrap', header: t('BUILDER_MODALS_CLICKS', 'Clicks'), align: 'end', cell: () => <PendingCell t={t} /> },
    {
      id: 'actions',
      header: <span className='odc-sr-only'>{t('BUILDER_MODALS_COL_ACTIONS', 'Actions')}</span>,
      align: 'end',
      cell: (slot) => {
        const index = used.indexOf(slot)
        const name = modalName(slots[slot], t)
        return (
          <span className='odc-bm-row-actions'>
            <IconButton icon={ArrowUp} label={t('BUILDER_MODALS_MOVE_UP', 'Move _name_ up').replace('_name_', name)} disabled={index === 0} onClick={() => swap(slot, used[index - 1])} />
            <IconButton icon={ArrowDown} label={t('BUILDER_MODALS_MOVE_DOWN', 'Move _name_ down').replace('_name_', name)} disabled={index === used.length - 1} onClick={() => swap(slot, used[index + 1])} />
            <IconButton icon={Trash2} label={t('BUILDER_MODALS_DELETE', 'Delete _name_').replace('_name_', name)} onClick={() => setToDelete(slot)} />
          </span>
        )
      }
    }
  ]

  const templates = offered(schema, free ?? MODAL_SLOTS[0], 'template', MODAL_TEMPLATES)
  const deleting = toDelete && slots[toDelete] ? modalName(slots[toDelete], t) : ''

  return (
    <div className='odc-bm-page'>
      {hasEdits && (
        <InlineNotice
          tone='info'
          icon={Info}
          live={false}
          className='odc-bs-savebar'
          action={
            <span className='odc-bs-actions'>
              <Button disabled={saving} onClick={discard}>{t('DISCARD', 'Discard')}</Button>
              <Button variant='primary' disabled={saving || invalid} onClick={saveAll}>{saving ? t('BUILDER_THEME_SAVING', 'Saving…') : t('SAVE', 'Save')}</Button>
            </span>
          }
        >
          {invalid
            ? t('BUILDER_MODALS_FIX_TO_SAVE', 'Fix the marked fields to save.')
            : t('BUILDER_MODALS_UNSAVED', 'You have changes to the modals that aren’t saved yet.')}
        </InlineNotice>
      )}
      <div className='odc-bm-head'>
        <div className='odc-bm-head-title'>
          <div>
            <h2>{t('BUILDER_MODALS_TITLE_LIST', 'Modals')}</h2>
            <p>{t('BUILDER_MODALS_HELP', 'Notices that open over your website: download the app, an offer or an announcement. Only one shows at a time: if two apply, the one at the top wins.')}</p>
          </div>
        </div>
        {used.length > 0 && (
          <div className='odc-bm-actions'>
            <Button variant='primary' icon={Plus} disabled={!free} onClick={open}>{t('BUILDER_MODALS_CREATE', 'Create modal')}</Button>
          </div>
        )}
      </div>
      {!free && <p className='odc-bm-note'>{t('BUILDER_MODALS_FULL', 'All 3 places are in use. Delete a modal to create another.')}</p>}

      {used.length === 0
        ? (
          <EmptyState
            icon={Megaphone}
            titleAs='h2'
            title={t('BUILDER_MODALS_EMPTY_TITLE', 'No modals yet')}
            description={t('BUILDER_MODALS_EMPTY_HELP', 'Offer the app, share a promotion or announce special hours. You can have up to 3.')}
            action={<Button variant='primary' icon={Plus} onClick={open}>{t('BUILDER_MODALS_CREATE', 'Create modal')}</Button>}
          />
          )
        : (
          <DataTable
            label={t('BUILDER_MODALS_TITLE_LIST', 'Modals')}
            columns={columns}
            rows={used}
            getRowId={slot => slot}
            onOpenRow={setOpened}
          />
          )}
      <InlineNotice tone='info' icon={Info} live={false}>
        {t('BUILDER_MODALS_METRICS_NOTE', 'The website sends modal_view and modal_click to its tracking (Google Analytics 4, Google Tag Manager or Meta Pixel). The Builder can’t read the numbers yet: see them in your tracking tool.')}
      </InlineNotice>

      <Dialog
        open={choosing}
        onOpenChange={setChoosing}
        size='lg'
        title={t('BUILDER_MODALS_PICK_TITLE', 'Choose a template')}
        closeLabel={t('CLOSE', 'Close')}
        footer={(
          <>
            <Button onClick={() => setChoosing(false)}>{t('CANCEL', 'Cancel')}</Button>
            <Button variant='primary' disabled={!pick} onClick={create}>{t('BUILDER_MODALS_PICK_USE', 'Use template')}</Button>
          </>
        )}
      >
        <RadioGroup
          label={t('BUILDER_MODALS_TYPE', 'Type')}
          hideLabel
          variant='cards'
          orientation='horizontal'
          value={pick}
          onValueChange={setPick}
          options={templates.map(template => ({
            value: template,
            label: templateLabel(template, t),
            description: template === 'app' && !hasApp ? `${templateHelp(template, t)} ${appNeedsSetup(t)}` : templateHelp(template, t),
            disabled: template === 'app' && !hasApp,
            media: <TemplateMedia template={template} />
          }))}
        />
        {!hasApp && onGoToSettings && (
          <p className='odc-bm-note'>
            <Button variant='link' onClick={() => { setChoosing(false); onGoToSettings() }}>{t('BUILDER_MODALS_OPEN_SETTINGS', 'Open Website settings')}</Button>
          </p>
        )}
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        title={t('BUILDER_MODALS_DELETE_TITLE', 'Delete _name_?').replace('_name_', deleting)}
        confirmLabel={t('BUILDER_MODALS_DELETE_CONFIRM', 'Delete modal')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        <p>{t('BUILDER_MODALS_DELETE_HELP', 'The modal is emptied and its place is free again. It’s removed when you save.')}</p>
      </ConfirmDialog>
    </div>
  )
}

/** The website's modals: their list, and the editor of each. */
export const BuilderWebModals = (props) => (
  <BuilderSiteSettingsController {...props} productId={props.product.id} UIComponent={BuilderWebModalsUI} />
)
