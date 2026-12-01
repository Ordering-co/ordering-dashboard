import React, { useEffect, useState } from 'react'
import { settingsPatch } from '../../../../../components/WhatsAppBotsList/botSettings'
import { useLanguage } from '../../../../../index'
import { DEFAULT_BOT_PRIMARY, DEFAULT_BOT_SECONDARY, INVALID_SWATCH_COLOR } from '../../../../../utils/whatsAppBotContent'
import { Button, ConfirmDialog, Sheet, Skeleton, Switch, TextField } from '../../Shared/Product'
import { BrandSelect } from './BrandSelect'
import { WhatsAppBotConnection } from './WhatsAppBotConnection'
import { WhatsAppBotTranslations } from './WhatsAppBotTranslations'
import './whatsapp-bot-panels.css'
import {
  PanelBody,
  Field,
  Hint,
  ColorRow,
  ColorPair,
  ColorClear,
  SectionLabel,
  SkeletonStack,
  Swatch,
  BranchSelect,
  SavedNote,
  ErrorBox,
  ConnectionCard,
  ConnectionActions
} from './styles'

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

const swatchValue = (value, fallback) => {
  if (HEX_COLOR.test(value)) return value
  return value ? INVALID_SWATCH_COLOR : fallback
}

const CONTROL = 'var(--od-x-control-height-lg)'

// The shape of the form while it loads: a label and a control per field, then the colours and the button. Widths are shares of the row.
export const SettingsSkeleton = () => (
  <SkeletonStack aria-hidden='true'>
    <Field as='div'>
      <Skeleton size='20%' />
      <Skeleton block={CONTROL} />
    </Field>
    <Field as='div'>
      <Skeleton size='18%' />
      <Skeleton size='var(--od-x-switch-width)' block='var(--od-x-switch-height)' shape='round' />
    </Field>
    <Field as='div'>
      <Skeleton size='35%' />
      <Skeleton block={CONTROL} />
    </Field>
    <SectionLabel as='div'>
      <Skeleton size='45%' />
    </SectionLabel>
    <ColorPair>
      {['40%', '50%'].map(labelSize => (
        <Field as='div' key={labelSize}>
          <Skeleton size={labelSize} />
          <ColorRow>
            <Skeleton size={CONTROL} block={CONTROL} shape='box' />
            <Skeleton block={CONTROL} />
            <Skeleton size={CONTROL} block={CONTROL} shape='box' />
          </ColorRow>
        </Field>
      ))}
    </ColorPair>
    <ConnectionActions>
      <Skeleton block={CONTROL} />
    </ConnectionActions>
  </SkeletonStack>
)

export const ColorField = ({ label, hint, value, fallback, onChange }) => {
  const [, t] = useLanguage()
  return (
    <Field as='div'>
      {label}
      <ColorRow>
        <Swatch
          type='color'
          aria-hidden='true'
          tabIndex={-1}
          value={swatchValue(value, fallback)}
          onChange={(event) => onChange(event.target.value)}
        />
        <TextField
          aria-label={label}
          value={value}
          maxLength={7}
          spellCheck={false}
          placeholder={fallback}
          onChange={onChange}
        />
        <ColorClear type='button' onClick={() => onChange('')}>
          {t('WHATSAPP_BOT_CLEAR_COLOR', 'Clear')}
        </ColorClear>
      </ColorRow>
      {hint ? <Hint>{hint}</Hint> : null}
    </Field>
  )
}

const brandIdText = (brandId) => (brandId == null || brandId === '' ? '' : String(brandId))

export const WhatsAppBotPanel = (props) => {
  const {
    open,
    settingsState,
    saveBotSettings,
    reloadBotSettings,
    onClose,
    title,
    brandId,
    brandName,
    brandsState,
    loadBrands,
    loadMoreBrands,
    connectionProps,
    translationsProps,
    enabled,
    enabledSaving = false,
    onEnabledChange
  } = props
  const { loading, saving, error, saved } = settingsState
  const {
    brands = [],
    loading: brandsLoading = false,
    loadingMore: brandsLoadingMore = false,
    loaded: brandsLoaded = false,
    error: brandsError = null,
    hasNextPage: brandsHasNextPage = false
  } = brandsState || {}
  const [, t] = useLanguage()
  const [draft, setDraft] = useState(saved)
  const savedBrandId = brandIdText(brandId)
  const [draftBrandId, setDraftBrandId] = useState(savedBrandId)
  const [confirmBrand, setConfirmBrand] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  useEffect(() => {
    setDraft(saved)
  }, [saved])

  useEffect(() => {
    setDraftBrandId(savedBrandId)
    setConfirmBrand(false)
  }, [savedBrandId])

  useEffect(() => {
    if (!open || brandsLoaded || brandsLoading) return
    loadBrands?.()
  }, [open, brandsLoaded, brandsLoading])

  if (!open) return null

  const patch = saved && draft ? settingsPatch(saved, draft) : {}
  const brandChanged = draftBrandId !== savedBrandId && draftBrandId !== ''
  const canSave = !saving && (Object.keys(patch).length > 0 || brandChanged)
  const showSaved = Boolean(settingsState.savedNotice) && !saving && !error && Object.keys(patch).length === 0 && !brandChanged
  const selectedBrand = brands.find(brand => String(brand.id) === draftBrandId) ||
    (draftBrandId ? { id: Number(draftBrandId), name: brandName || title, enabled: true, logo: null } : null)

  const update = (key, value) => setDraft(prev => ({ ...(prev || saved), [key]: value }))

  // The scrim, Escape and the close button ask first when something is changed and unsaved; saving blocks nothing.
  const requestClose = () => {
    if (!saving && (Object.keys(patch).length > 0 || brandChanged)) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }

  const save = () => {
    if (!canSave) return
    if (brandChanged) {
      setConfirmBrand(true)
      return
    }
    saveBotSettings(patch)
  }

  const confirmBrandChange = () => {
    setConfirmBrand(false)
    saveBotSettings(patch, {
      franchiseId: Number(draftBrandId),
      brand: selectedBrand
    })
  }

  return (
    <>
    <Sheet
      open={open}
      onOpenChange={(next) => { if (!next) requestClose() }}
      title={title ?? ''}
      closeLabel={t('CLOSE', 'Close')}
      className='wabot-sheet'
      id='whatsapp_bot_settings'
    >
      <PanelBody>
        {loading && <SettingsSkeleton />}
        {error && (
          <ErrorBox role='alert'>
            <p>{error.map(code => t(code, code)).join(', ')}</p>
            {!saved && (
              <Button variant='primary' onClick={reloadBotSettings}>
                {t('RETRY', 'Retry')}
              </Button>
            )}
          </ErrorBox>
        )}
        {saved && draft && (
          <>
            <Field as='div'>
              {t('WHATSAPP_BOT_BRAND', 'Brand')}
              <BrandSelect
                aria-label={t('WHATSAPP_BOT_BRAND', 'Brand')}
                value={draftBrandId}
                brands={brands}
                disabled={saving}
                loading={brandsLoading && !brandsLoaded}
                loadingMore={brandsLoadingMore}
                hasNextPage={brandsHasNextPage}
                onLoadMore={loadMoreBrands}
                fallbackName={brandName || title}
                placeholder={t('WHATSAPP_BOT_SELECT_BRAND', 'Select a brand')}
                loadingLabel={t('WHATSAPP_BOT_BRANDS_LOADING', 'Loading brands...')}
                loadingMoreLabel={t('WHATSAPP_BOT_BRANDS_LOADING_MORE', 'Loading more brands...')}
                disabledLabel={t('WHATSAPP_BOT_BRAND_DISABLED_LABEL', 'Disabled')}
                onChange={setDraftBrandId}
              />
              {brandsError && (
                <ErrorBox role='alert'>
                  <p>{t('WHATSAPP_BOT_BRANDS_ERROR', 'The brands could not be loaded.')}</p>
                  <Button variant='primary' onClick={loadBrands}>
                    {t('RETRY', 'Retry')}
                  </Button>
                </ErrorBox>
              )}
            </Field>
            {typeof enabled === 'boolean' && (
              <Switch
                checked={enabled}
                disabled={saving || enabledSaving}
                onCheckedChange={(value) => onEnabledChange?.(value)}
              >
                {t('WHATSAPP_ENABLE_AGENT', 'Enable Agent')}
              </Switch>
            )}
            <Field as='div'>
              {t('WHATSAPP_BOT_BRANCH_LABEL', 'Branch selection')}
              <BranchSelect
                aria-label={t('WHATSAPP_BOT_BRANCH_LABEL', 'Branch selection')}
                value={draft.branchSelectionMode}
                onChange={(event) => update('branchSelectionMode', event.target.value)}
              >
                <option value='auto'>{t('WHATSAPP_BOT_BRANCH_AUTO', 'Pick the closest open store')}</option>
                <option value='marketplace'>{t('WHATSAPP_BOT_BRANCH_MARKETPLACE', 'Let the customer choose the store')}</option>
              </BranchSelect>
              <Hint>
                {draft.branchSelectionMode === 'marketplace'
                  ? t('WHATSAPP_BOT_BRANCH_MARKETPLACE_HINT', 'The agent lists the branches that serve the address so the customer chooses.')
                  : t('WHATSAPP_BOT_BRANCH_AUTO_HINT', 'The agent picks the closest open branch that serves the address.')}
              </Hint>
            </Field>
            <ConnectionCard>
              <SectionLabel>{t('WHATSAPP_WEBVIEW_COLORS', 'WhatsApp webview colors')}</SectionLabel>
              <ColorPair>
                <ColorField
                  label={t('WHATSAPP_BOT_PRIMARY_COLOR', 'Primary color')}
                  value={draft.primaryColor}
                  fallback={DEFAULT_BOT_PRIMARY}
                  onChange={(value) => update('primaryColor', value)}
                />
                <ColorField
                  label={t('WHATSAPP_BOT_SECONDARY_COLOR', 'Secondary color')}
                  value={draft.secondaryColor}
                  fallback={DEFAULT_BOT_SECONDARY}
                  onChange={(value) => update('secondaryColor', value)}
                />
              </ColorPair>
              <Hint>{t('WHATSAPP_BOT_COLOR_HINT', 'Six characters, like #c4271b. Clear the field to use the default.')}</Hint>
              <ConnectionActions>
                <Button variant='primary' disabled={!canSave} onClick={save}>
                  {saving ? t('WHATSAPP_BOT_SAVING', 'Saving') : t('WHATSAPP_BOT_SAVE', 'Save')}
                </Button>
                {showSaved && <SavedNote>{t('WHATSAPP_BOT_SAVED', 'Saved')}</SavedNote>}
              </ConnectionActions>
            </ConnectionCard>
          </>
        )}
        {translationsProps && (
          <WhatsAppBotTranslations
            {...translationsProps}
            brandName={selectedBrand?.name || brandName || title}
            brandLogo={selectedBrand?.logo || null}
          />
        )}
        {connectionProps && <WhatsAppBotConnection {...connectionProps} />}
      </PanelBody>
    </Sheet>
    <ConfirmDialog
      open={confirmBrand}
      tone='primary'
      title={t('WHATSAPP_BOT_BRAND_CHANGE_TITLE', 'Are you sure you want to change the brand?')}
      confirmLabel={t('WHATSAPP_BOT_BRAND_CHANGE_CONFIRM', 'Confirm change')}
      cancelLabel={t('CANCEL', 'Cancel')}
      closeLabel={t('CLOSE', 'Close')}
      onConfirm={confirmBrandChange}
      onCancel={() => setConfirmBrand(false)}
    >
      {t('WHATSAPP_BOT_BRAND_CHANGE_MESSAGE', 'Active conversations will be reset and move to the new brand. Closed conversations stay as they are.')}
    </ConfirmDialog>
    <ConfirmDialog
      open={confirmDiscard}
      title={t('ORDER_PANEL_DISCARD_TITLE', 'Discard your changes?')}
      confirmLabel={t('DISCARD', 'Discard')}
      cancelLabel={t('KEEP_EDITING', 'Keep editing')}
      closeLabel={t('CLOSE', 'Close')}
      onConfirm={() => { setConfirmDiscard(false); onClose() }}
      onCancel={() => setConfirmDiscard(false)}
    >
      {t('DRIVERS_DISCARD_BODY', 'What you changed here is not saved yet.')}
    </ConfirmDialog>
    </>
  )
}
