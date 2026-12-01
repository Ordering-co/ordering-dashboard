import React, { useState } from 'react'

import { Plus, Trash2 } from '../../Shared/Icon'
import { Button, IconButton, SelectField, TextArea, TextField } from '../../Shared/Product'
import { HtmlControl } from '../ThemeSchemaEditor/controls'
import { FORM_TYPES, SECTION_TEXTS, isHttpUrl } from './pageModel'

/** An image is a link (the API takes http(s) URLs): the field, and under it what it shows once it reads as one and loads. */
export const ImageUrlField = ({ t, label, value, onChange, error, hint, onRemove }) => {
  const [broken, setBroken] = useState(null)
  const url = String(value ?? '').trim()
  return (
    <div className='odc-bp-image'>
      <div className='odc-bp-image-row'>
        <TextField
          type='url'
          label={label}
          value={value}
          placeholder='https://'
          hint={hint}
          error={error ? t('BUILDER_THEME_IMAGE_LINK_INVALID', 'Enter a link that starts with https://') : undefined}
          autoComplete='off'
          onChange={onChange}
        />
        {onRemove && <IconButton icon={Trash2} label={t('BUILDER_PAGES_REMOVE_IMAGE', 'Remove image')} onClick={onRemove} />}
      </div>
      {isHttpUrl(url) && broken !== url && <img src={url} alt='' className='odc-bp-thumb' onError={() => setBroken(url)} />}
    </div>
  )
}

/**
 * What one section of a page takes, by its type: the texts of the language being edited (`texts`; `fallback` is the default
 * language's, shown as the placeholder of any other) and its settings, the same in every language (`setSettings`).
 */
export const SectionFields = ({ t, section, texts, fallback, isDefault, setText, setSettings, errors }) => {
  const { type, settings } = section
  const hold = (field) => (isDefault ? undefined : fallback?.[field] || undefined)
  const fields = SECTION_TEXTS[type]
  const items = Array.isArray(texts?.items) ? texts.items : []
  const images = Array.isArray(settings.images) ? settings.images : []
  const setItem = (index, patch) => setText('items', items.map((item, i) => i === index ? { ...item, ...patch } : item))

  return (
    <>
      {fields.includes('title') && (
        <TextField label={t('BUILDER_PAGES_FIELD_TITLE', 'Title')} value={texts?.title || ''} placeholder={hold('title')} onChange={(value) => setText('title', value)} />
      )}
      {fields.includes('body') && (
        <TextArea label={t('BUILDER_PAGES_FIELD_BODY', 'Text')} rows={5} value={texts?.body || ''} placeholder={hold('body')} onChange={(value) => setText('body', value)} />
      )}
      {fields.includes('label') && (
        <TextField
          label={t('BUILDER_PAGES_FIELD_BUTTON', 'Button text')}
          hint={t('BUILDER_PAGES_FIELD_BUTTON_HINT', 'Leave it empty to use the website’s own text.')}
          value={texts?.label || ''}
          placeholder={hold('label')}
          onChange={(value) => setText('label', value)}
        />
      )}
      {type === 'rich_text' && (
        <ImageUrlField t={t} label={t('BUILDER_PAGES_FIELD_IMAGE', 'Image link')} value={settings.image || ''} error={errors.image} onChange={(value) => setSettings({ image: value })} />
      )}
      {type === 'form' && (
        <SelectField
          label={t('BUILDER_PAGES_FIELD_FORM_TYPE', 'Form')}
          required
          requiredLabel={t('REQUIRED', 'Required')}
          value={settings.form_type || 'contact'}
          options={FORM_TYPES.map(value => ({
            value,
            label: { contact: t('BUILDER_PAGES_FORM_CONTACT', 'Contact'), catering: t('BUILDER_PAGES_FORM_CATERING', 'Catering'), event: t('BUILDER_PAGES_FORM_EVENT', 'Event') }[value]
          }))}
          onValueChange={(value) => setSettings({ form_type: value })}
        />
      )}
      {type === 'gallery' && (
        <fieldset className='odc-bp-group'>
          <legend>{t('BUILDER_PAGES_FIELD_IMAGES', 'Images')}</legend>
          {images.map((url, index) => (
            <ImageUrlField
              key={index}
              t={t}
              label={t('BUILDER_PAGES_FIELD_IMAGE_N', 'Image _n_ link').replace('_n_', index + 1)}
              value={url}
              error={errors.images && url.trim() && !isHttpUrl(url)}
              onChange={(value) => setSettings({ images: images.map((item, i) => i === index ? value : item) })}
              onRemove={() => setSettings({ images: images.filter((_, i) => i !== index) })}
            />
          ))}
          <div><Button icon={Plus} onClick={() => setSettings({ images: [...images, ''] })}>{t('BUILDER_PAGES_ADD_IMAGE', 'Add image')}</Button></div>
        </fieldset>
      )}
      {type === 'faq' && (
        <fieldset className='odc-bp-group'>
          <legend>{t('BUILDER_PAGES_FIELD_FAQ', 'Questions and answers')}</legend>
          {items.map((item, index) => (
            <div key={index} className='odc-bp-pair'>
              <TextField label={t('BUILDER_PAGES_FIELD_QUESTION_N', 'Question _n_').replace('_n_', index + 1)} value={item.question || ''} onChange={(value) => setItem(index, { question: value })} />
              <TextArea label={t('BUILDER_PAGES_FIELD_ANSWER_N', 'Answer _n_').replace('_n_', index + 1)} value={item.answer || ''} onChange={(value) => setItem(index, { answer: value })} />
              <div className='odc-bp-pair-end'>
                <Button variant='ghost' icon={Trash2} onClick={() => setText('items', items.filter((_, i) => i !== index))}>
                  {t('BUILDER_PAGES_REMOVE_QUESTION_N', 'Remove question _n_').replace('_n_', index + 1)}
                </Button>
              </div>
            </div>
          ))}
          <div><Button icon={Plus} onClick={() => setText('items', [...items, { question: '', answer: '' }])}>{t('BUILDER_PAGES_ADD_QUESTION', 'Add question')}</Button></div>
        </fieldset>
      )}
      {type === 'html' && (
        <HtmlControl label={t('BUILDER_PAGES_FIELD_HTML', 'HTML')} value={texts?.html || ''} onChange={(value) => setText('html', value || '')} />
      )}
    </>
  )
}
