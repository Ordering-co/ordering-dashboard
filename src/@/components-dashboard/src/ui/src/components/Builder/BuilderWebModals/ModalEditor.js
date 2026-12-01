import React, { useState } from 'react'

import { ArrowLeft, Info, LockKeyhole, TriangleAlert } from '../../Shared/Icon'
import {
  Button,
  Checkbox,
  InlineNotice,
  NumberField,
  RadioGroup,
  SegmentedControl,
  SelectField,
  Switch,
  TextArea,
  TextField
} from '../../Shared/Product'
import { ImageControl } from '../ThemeSchemaEditor/controls'
import { ModalPreview } from './ModalPreview'
import {
  appNeedsSetup,
  devicesLabel,
  errorText,
  frequencyLabel,
  modalName,
  targetLabel,
  templateHelp,
  templateLabel,
  textHelp,
  triggerLabel
} from './labels'
import { MODAL_TEMPLATES, offered, rulesOf } from './modalsModel'

// the editor of one modal: template and variant, content, when it appears, where and to whom, measurement, with the live
// preview beside it. It writes through `onChange(key, value)` (the controller's `setValue` under `site.modals.<slot>`); an empty text
// goes back to its default (null), as the schema editor's text control does.

const Card = ({ title, description, children }) => (
  <section className='odc-te-card'>
    <header className='odc-te-card-head'>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </header>
    <div className='odc-bm-body'>{children}</div>
  </section>
)

const Counter = ({ value, max }) => (max === undefined ? null : <small aria-hidden='true' className='odc-tc-counter odc-figure'>{`${String(value || '').length}/${max}`}</small>)

export const ModalEditor = ({
  slot, values, schema, format, errors, apiErrors, hasApp, hasEdits, saving, canSave, uploadImage, editorAction, t,
  onChange, onBack, onSave, onDiscard
}) => {
  const [device, setDevice] = useState('mobile')
  const set = (key) => (value) => onChange(key, value === '' ? null : value)
  const rules = (key) => rulesOf(schema, slot, key)
  const problem = (key) => errorText(errors[key] || (apiErrors[key] ? { code: 'api' } : null), t)
  const templates = offered(schema, slot, 'template', MODAL_TEMPLATES)
  const appBlocked = !hasApp && values.template !== 'app'
  const imageCtx = { t, schema, format, uploadImage, editorAction }
  const uploading = typeof editorAction === 'string' && editorAction.startsWith(`upload:site.modals.${slot}.`)
  const name = modalName(values, t)

  const text = (key, label, extra = {}) => (
    <TextField
      label={label}
      value={values[key] ?? ''}
      maxLength={rules(key).maxLength}
      error={problem(key)}
      onChange={set(key)}
      {...extra}
    />
  )

  // The App template's button always goes to the stores (the website draws it only so): no other destination, no link
  const isApp = values.template === 'app'
  const destinations = offered(schema, slot, 'cta_target', ['promotions', 'url'])
  const chooseTemplate = (next) => {
    onChange('template', next)
    if (next === 'app') onChange('cta_target', 'app_store')
    else if (values.cta_target === 'app_store') onChange('cta_target', null)
  }
  const triggers = offered(schema, slot, 'trigger', ['on_enter', 'delay', 'scroll', 'exit_intent'])
  const frequencies = offered(schema, slot, 'frequency', ['visitor', 'session', 'days_7'])
  const deviceChoices = offered(schema, slot, 'devices', ['all', 'mobile', 'desktop'])

  return (
    <div className='odc-bm-page'>
      <div className='odc-bm-head'>
        <div className='odc-bm-head-title'>
          <Button variant='ghost' icon={ArrowLeft} onClick={onBack}>{t('BUILDER_MODALS_BACK', 'Modals')}</Button>
          <h2>{name}</h2>
        </div>
        <div className='odc-bm-actions'>
          <Switch checked={!!values.enabled} onCheckedChange={(next) => onChange('enabled', next)}>
            {values.enabled ? t('BUILDER_MODALS_SWITCH_ON', 'Active') : t('BUILDER_MODALS_SWITCH_OFF', 'Draft')}
          </Switch>
          <Button disabled={!hasEdits || saving} onClick={onDiscard}>{t('DISCARD', 'Discard')}</Button>
          <Button variant='primary' disabled={!hasEdits || saving || uploading || !canSave} onClick={onSave}>
            {saving ? t('BUILDER_THEME_SAVING', 'Saving…') : t('SAVE', 'Save')}
          </Button>
        </div>
      </div>
      {!canSave && (
        <p role='alert' className='odc-bs-line' data-tone='danger'>{t('BUILDER_MODALS_FIX_TO_SAVE', 'Fix the marked fields to save.')}</p>
      )}
      {values.template === 'app' && !hasApp && (
        <InlineNotice tone='warning' icon={TriangleAlert}>
          {t('BUILDER_MODALS_APP_NOT_SHOWN', 'This modal doesn’t show on the website until the app has an ID. Set up the app in Settings › Your app.')}
        </InlineNotice>
      )}

      <div className='odc-bm-grid'>
        <div className='odc-bm-form'>
          <Card title={t('BUILDER_MODALS_CARD_TEMPLATE', 'Template')}>
            {text('name', t('BUILDER_MODALS_NAME', 'Name'), { hint: t('BUILDER_MODALS_NAME_HELP', 'Only you see it, in the list.') })}
            <Counter value={values.name} max={rules('name').maxLength} />
            <RadioGroup
              label={t('BUILDER_MODALS_TYPE', 'Type')}
              variant='cards'
              orientation='horizontal'
              value={values.template}
              onValueChange={chooseTemplate}
              options={templates.map(template => ({
                value: template,
                label: templateLabel(template, t),
                description: template === 'app' && !hasApp ? `${templateHelp(template, t)} ${appNeedsSetup(t)}` : templateHelp(template, t),
                disabled: template === 'app' && appBlocked
              }))}
            />
            <div className='odc-bm-seg'>
              <span className='odc-bm-seg-label'>{t('BUILDER_MODALS_VARIANT', 'Variant')}</span>
              <SegmentedControl
                label={t('BUILDER_MODALS_VARIANT', 'Variant')}
                value={values.variant}
                onValueChange={(next) => onChange('variant', next)}
                options={offered(schema, slot, 'variant', ['a', 'b']).map(variant => ({ value: variant, label: variant.toUpperCase() }))}
              />
            </div>
          </Card>

          <Card title={t('BUILDER_MODALS_CARD_CONTENT', 'Content')} description={t('BUILDER_MODALS_CONTENT_HELP', 'Plain text, shown as you write it in every language of the website.')}>
            <div className='odc-bm-field'>
              <span className='odc-bm-field-label'>{t('BUILDER_MODALS_IMAGE', 'Image')}</span>
              <ImageControl
                ctx={imageCtx}
                path={`site.modals.${slot}.image`}
                label={t('BUILDER_MODALS_IMAGE', 'Image')}
                value={values.image}
                onChange={(next) => onChange('image', next)}
              />
              {problem('image') && <span role='alert' className='odc-tc-error'>{problem('image')}</span>}
            </div>
            {text('eyebrow', t('BUILDER_MODALS_EYEBROW', 'Label'), { hint: t('BUILDER_MODALS_EYEBROW_HELP', 'A short tag, like “Catering”.') })}
            <Counter value={values.eyebrow} max={rules('eyebrow').maxLength} />
            {text('title', t('BUILDER_MODALS_TITLE', 'Headline'))}
            <Counter value={values.title} max={rules('title').maxLength} />
            <TextArea
              label={t('BUILDER_MODALS_TEXT', 'Text')}
              hint={textHelp(values, t)}
              value={values.text ?? ''}
              rows={4}
              maxLength={rules('text').maxLength}
              error={problem('text')}
              onChange={set('text')}
            />
            <Counter value={values.text} max={rules('text').maxLength} />
            <div className='odc-bm-cols'>
              <div>
                {text('cta_label', t('BUILDER_MODALS_CTA_LABEL', 'Button text'))}
                <Counter value={values.cta_label} max={rules('cta_label').maxLength} />
              </div>
              {isApp
                ? (
                  <div className='odc-bm-field'>
                    <span className='odc-bm-field-label'>{t('BUILDER_MODALS_CTA_TARGET', 'Button goes to')}</span>
                    <span className='odc-bm-note'>{targetLabel('app_store', t)}</span>
                  </div>
                  )
                : (
                  <SelectField
                    label={t('BUILDER_MODALS_CTA_TARGET', 'Button goes to')}
                    value={values.cta_target}
                    options={destinations.map(target => ({ value: target, label: targetLabel(target, t) }))}
                    onValueChange={(next) => onChange('cta_target', next)}
                  />
                  )}
            </div>
            {!isApp && values.cta_target === 'url' && text('cta_url', t('BUILDER_MODALS_CTA_URL', 'Link'), { placeholder: 'https://', hint: t('BUILDER_MODALS_CTA_URL_HELP', 'A page of the website (/catering) or a full link (https://…).') })}
            {values.template === 'offer' && text('code', t('BUILDER_MODALS_CODE', 'Code'), { className: 'odc-bm-mono', hint: t('BUILDER_MODALS_CODE_HELP', 'Shows with a “Copy code” button. Empty, there is no code, only the button.') })}
          </Card>

          <Card title={t('BUILDER_MODALS_CARD_WHEN', 'When it appears')}>
            <SelectField
              label={t('BUILDER_MODALS_TRIGGER', 'It appears')}
              value={values.trigger}
              options={triggers.map(trigger => ({ value: trigger, label: triggerLabel(trigger, t) }))}
              onValueChange={(next) => onChange('trigger', next)}
            />
            {values.trigger === 'delay' && (
              <NumberField
                label={t('BUILDER_MODALS_DELAY', 'Seconds on the page')}
                value={values.delay_seconds}
                min={rules('delay_seconds').min}
                max={rules('delay_seconds').max}
                error={problem('delay_seconds')}
                onChange={(next) => onChange('delay_seconds', next)}
              />
            )}
            {values.trigger === 'scroll' && (
              <NumberField
                label={t('BUILDER_MODALS_SCROLL', 'Percent of the page scrolled')}
                value={values.scroll_percent}
                min={rules('scroll_percent').min}
                max={rules('scroll_percent').max}
                error={problem('scroll_percent')}
                onChange={(next) => onChange('scroll_percent', next)}
              />
            )}
          </Card>

          <Card title={t('BUILDER_MODALS_CARD_WHERE', 'Where and to whom')}>
            <fieldset className='odc-bm-set'>
              <legend>{t('BUILDER_MODALS_PAGES', 'Pages')}</legend>
              <div className='odc-bm-chips'>
                <Checkbox checked={!!values.page_home} onCheckedChange={(next) => onChange('page_home', next)}>{t('BUILDER_MODALS_PAGE_HOME', 'Home')}</Checkbox>
                <Checkbox checked={!!values.page_store} onCheckedChange={(next) => onChange('page_store', next)}>{t('BUILDER_MODALS_PAGE_STORE', 'Store and menu')}</Checkbox>
                <Checkbox checked={!!values.page_other} onCheckedChange={(next) => onChange('page_other', next)}>{t('BUILDER_MODALS_PAGE_OTHER', 'Other pages')}</Checkbox>
                <span className='odc-bm-locked'>
                  <LockKeyhole className='odc-icon' aria-hidden='true' />
                  {t('BUILDER_MODALS_PAGE_CHECKOUT', 'Checkout and payment')}
                  <small>{t('BUILDER_MODALS_PAGE_CHECKOUT_LOCK', 'Never shown')}</small>
                </span>
              </div>
            </fieldset>
            <div className='odc-bm-seg'>
              <span className='odc-bm-seg-label'>{t('BUILDER_MODALS_DEVICES', 'Devices')}</span>
              <SegmentedControl
                label={t('BUILDER_MODALS_DEVICES', 'Devices')}
                value={values.devices}
                onValueChange={(next) => onChange('devices', next)}
                options={deviceChoices.map(devices => ({ value: devices, label: devicesLabel(devices, t) }))}
              />
            </div>
            {values.template === 'app' && (
              <Switch checked={!!values.only_without_app} onCheckedChange={(next) => onChange('only_without_app', next)}>
                {t('BUILDER_MODALS_ONLY_WITHOUT_APP', 'Only if they don’t have the app')}
              </Switch>
            )}
            <SelectField
              label={t('BUILDER_MODALS_FREQUENCY', 'How often')}
              hint={t('BUILDER_MODALS_FREQUENCY_HELP', 'If they close it or use the button, it doesn’t come back within this time.')}
              value={values.frequency}
              options={frequencies.map(frequency => ({ value: frequency, label: frequencyLabel(frequency, t) }))}
              onValueChange={(next) => onChange('frequency', next)}
            />
            <div className='odc-bm-cols'>
              <TextField type='date' label={t('BUILDER_MODALS_STARTS', 'From')} value={values.starts_on ?? ''} error={problem('starts_on')} onChange={set('starts_on')} />
              <TextField type='date' label={t('BUILDER_MODALS_ENDS', 'Until (included)')} value={values.ends_on ?? ''} error={problem('ends_on')} onChange={set('ends_on')} />
            </div>
          </Card>

          <Card title={t('BUILDER_MODALS_CARD_MEASURE', 'Measurement')} description={t('BUILDER_MODALS_MEASURE_HELP', 'The website sends modal_view, modal_click and modal_close to its tracking: Google Analytics 4, Google Tag Manager or Meta Pixel.')}>
            <dl className='odc-bm-metrics'>
              <div><dt>{t('BUILDER_MODALS_VIEWS', 'Views')}</dt><dd><span className='odc-bm-pending'>{t('BUILDER_MODALS_PENDING', 'Pending backend')}</span></dd></div>
              <div><dt>{t('BUILDER_MODALS_CLICKS', 'Clicks')}</dt><dd><span className='odc-bm-pending'>{t('BUILDER_MODALS_PENDING', 'Pending backend')}</span></dd></div>
            </dl>
            <p className='odc-bm-note'>{t('BUILDER_MODALS_PENDING_HELP', 'The Builder can’t read these numbers yet. See them in your tracking tool.')}</p>
          </Card>

          <InlineNotice tone='info' icon={Info} live={false}>
            {t('BUILDER_MODALS_RULES', 'It never shows at checkout, in payment or on the order confirmation, over the cookie notice or while another dialog is open. Only one modal shows at a time. It closes with Escape, the close button or a click outside.')}
          </InlineNotice>
        </div>

        <aside className='odc-bm-preview' aria-label={t('BUILDER_MODALS_PREVIEW', 'Preview')}>
          <div className='odc-bm-preview-head'>
            <strong>{t('BUILDER_MODALS_PREVIEW', 'Preview')}</strong>
            <SegmentedControl
              label={t('BUILDER_MODALS_PREVIEW_DEVICE', 'Preview device')}
              value={device}
              onValueChange={setDevice}
              options={[
                { value: 'mobile', label: t('BUILDER_MODALS_PREVIEW_MOBILE', 'Phone') },
                { value: 'desktop', label: t('BUILDER_MODALS_PREVIEW_DESKTOP', 'Computer') }
              ]}
            />
          </div>
          <ModalPreview values={values} device={device} t={t} />
          <p className='odc-bm-note'>{t('BUILDER_MODALS_PREVIEW_HELP', 'An approximation: on the website, fonts and colors come from your theme.')}</p>
        </aside>
      </div>
    </div>
  )
}
