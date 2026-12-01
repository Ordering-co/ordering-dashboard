import React, { useEffect, useRef, useState } from 'react'

import { Image, Trash2 } from '../Icon'
import { ImageCrop } from '../UI/ImageCrop'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { Skeleton } from './Feedback'
import { cx } from './classNames'
import { LegacyFieldFrame, describedByIds, requireFrame, useFrameIds } from './legacyField'
import './product.css'
import './legacy-fields.css'

/*
 * redesign W0-7 (T0-28b) · ImageField: the Product frame around the legacy ImageCrop.
 *
 * ImageCrop (Shared/UI) is unchanged: it still takes the data URL of the picked file, crops it and returns the
 * result through `handleChangePhoto(photo)` (a data URL, or the optimized Cloudinary URL when `useCloudinaryUrl`
 * and `themeId` are set), then calls `onClose`. The wrapper hands it exactly the props the legacy consumers hand
 * it (`photo`, `handleChangePhoto`, `aspectRatio`, `showAspectRatioBox`, `useCloudinaryUrl`, `themeId`, `onClose`)
 * and `onChange` receives what `handleChangePhoto` emits, untouched.
 *
 * Around it: a named group (label, hint, error, required marker), a preview of `value`, a «Change» button that
 * opens the file chooser and a «Remove» button (only with a `value` and an `onRemove`). The picked file is read
 * as a data URL, as every legacy consumer does, and cropped inside a Product Dialog.
 *
 * No text of its own. Required: `label`, `changeLabel`, `cropTitle`, `closeLabel`, and `removeLabel` when there
 * is an `onRemove`. `changeLabel` and `removeLabel` are the accessible names and carry the object («Change logo of
 * Burger Hub»); `changeText` and `removeText` are the optional shorter visible words (default: the label). When a
 * visible word differs, the accessible name must contain it (WCAG 2.5.3).
 *
 * `validateFile(file)` is the consumer's hook for what the legacy screens checked before cropping (type, size):
 * returning `false` stops the flow. Optional async `prepareFile(file)` transforms it before FileReader;
 * `prepareFileError` names a preparation failure in the existing error slot. `value` is controlled: the preview shows what the parent passes back.
 *
 * redesign stores 5.1a (G2-26): OPT-IN `droppable`. A file dropped anywhere on the field (preview, label, buttons,
 * hint) goes through the same flow as a picked one (validateFile, then the crop), and the browser never opens it instead; several
 * files at once are refused with `tooManyFilesText` (required with `droppable`) as the field's error until the next pick or drop.
 * A drop puts the focus on «Change» first, so closing the crop gives it back there (review F2: it went to the first control of
 * the page). A disabled field ignores drops. Without `droppable` the field is exactly as before.
 *
 * redesign stores 5.14 (S-11): OPT-IN `crop` (default `true`: exactly as before). With `crop={false}` a picked or dropped
 * file still goes through `validateFile`, but it is handed straight to `onChange(dataURL)`: no Dialog and no ImageCrop (the image is
 * kept as it is, for the screens whose `main` never cropped), so `cropTitle` and `closeLabel` are not needed.
 *
 * AB-S01: `aspectRatio` (width / height, a positive number) also shapes the preview box, not only the crop: it keeps that
 * proportion inside the old 4:3 footprint's height and twice its width. Without a usable ratio the box is the old 4:3 one.
 *
 * three OPT-IN additions, defaults unchanged. `previewRatio` shapes ONLY the preview box, through the same
 * `data-ratio` / `--odc-image-ratio` mechanism as `aspectRatio` above (it falls back to `aspectRatio` when absent); it never
 * reaches `ImageCrop`, so a consumer that wants free cropping with a shaped preview passes `previewRatio` alone. `previewFit`
 * ('contain' default, 'cover') is the preview `<img>`'s `object-fit`. The preview also marks itself `data-loading` /
 * `aria-busy='true'`, with a token shimmer (`Skeleton`, reduced-motion aware), while a non-empty `value` has not yet fired
 * `load` or `error`, or while a picked/dropped file is being read by `FileReader`; it resets whenever `value` changes.
 * `brokenText` (optional): the message shown in the frame's one error slot when the current `value` is broken, under `error`
 * and the drop error; a `FileReader` read error reuses it the same way. Fixed in legacy-fields.css: the preview was
 * `display: grid` with an implicit `auto` row, so a percentage `block-size` on the image could not resolve against it — the
 * row grew to the image's own content height (a square logo became as tall as it is wide) and `overflow: hidden` cut the rest.
 * The row (and column) are now `minmax(0, 1fr)`, a definite track `object-fit: contain` can actually fill, for every consumer.
 */

const noop = () => {}
const hasErrorText = error => error != null && error !== false && error !== ''
// AB-S01: the crop ratio (width / height) the preview box follows; anything else leaves the 4:3 box
const usableRatio = (ratio) => {
  if (ratio == null || ratio === '' || typeof ratio === 'boolean') return null
  const number = Number(ratio)
  return Number.isFinite(number) && number > 0 ? number : null
}

export const ImageField = React.forwardRef(function ProductImageField ({
  label,
  hint,
  error,
  required = false,
  requiredLabel,
  disabled = false,
  value,
  previewAlt = '',
  changeLabel,
  changeText,
  removeLabel,
  removeText,
  onChange,
  onRemove,
  accept = 'image/png, image/jpeg, image/jpg, image/webp',
  validateFile,
  prepareFile,
  prepareFileError,
  cropTitle,
  closeLabel,
  aspectRatio,
  showAspectRatioBox,
  previewRatio,
  previewFit = 'contain',
  brokenText,
  useCloudinaryUrl,
  themeId,
  resolveThemeId,
  className,
  droppable = false,
  tooManyFilesText,
  crop = true,
  ...props
}, ref) {
  requireFrame('ImageField', { label, required, requiredLabel })
  if (changeLabel == null) throw new Error('ImageField needs a changeLabel')
  if (crop && cropTitle == null) throw new Error('ImageField needs a cropTitle')
  if (crop && closeLabel == null) throw new Error('ImageField needs a closeLabel')
  if (onRemove && removeLabel == null) throw new Error('ImageField needs a removeLabel')
  if (droppable && tooManyFilesText == null) throw new Error('ImageField needs a tooManyFilesText')
  if (prepareFile && prepareFileError == null) throw new Error('ImageField needs a prepareFileError')

  const ids = useFrameIds()
  const fileRef = useRef(null)
  const changeRef = useRef(null)
  const readSequence = useRef(0)
  const [cropState, setCropState] = useState({ open: false, photo: null })
  const closeCrop = () => setCropState(current => ({ ...current, open: false }))

  const [dropError, setDropError] = useState(null)
  const [dragging, setDragging] = useState(false)
  // a picked/dropped file is "loading" while FileReader reads it, until the crop opens (or onChange, with crop={false})
  const [reading, setReading] = useState(false)

  const read = async (file) => {
    const sequence = ++readSequence.current
    setDropError(null)
    setReading(false)
    if (!file || validateFile?.(file) === false) return
    setReading(true)
    let prepared = file
    if (prepareFile) {
      try {
        prepared = await prepareFile(file)
        if (!(prepared instanceof window.Blob)) throw new Error('image.prepare_failed')
      } catch {
        if (sequence !== readSequence.current) return
        setReading(false)
        setDropError(prepareFileError)
        return
      }
    }
    if (sequence !== readSequence.current) return
    const reader = new window.FileReader()
    reader.onload = () => {
      if (sequence !== readSequence.current) return
      setReading(false)
      if (crop) setCropState({ open: true, photo: reader.result })
      else onChange?.(reader.result)
    }
    reader.onerror = () => {
      if (sequence !== readSequence.current) return
      setReading(false)
      if (brokenText != null) setDropError(brokenText)
    }
    reader.readAsDataURL(prepared)
  }

  const pick = (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // the same file can be picked again
    read(file)
  }

  const canDrop = droppable && !disabled
  const dropProps = canDrop
    ? {
        onDragOver: (event) => {
          event.preventDefault()
          setDragging(true)
        },
        onDragLeave: () => setDragging(false),
        onDrop: (event) => {
          event.preventDefault()
          setDragging(false)
          const files = event.dataTransfer?.files || []
          changeRef.current?.focus({ preventScroll: true })
          if (files.length > 1) {
            readSequence.current++
            setReading(false)
            setDropError(tooManyFilesText)
            return
          }
          read(files[0])
        }
      }
    : {}

  const hasValue = value != null && value !== ''
  // redesign bugs F row 35: remember which value failed to load; a new value is tried again, the stored one is never touched
  const [failedValue, setFailedValue] = useState(null)
  useEffect(() => { setFailedValue(null) }, [value])
  const broken = hasValue && failedValue === value
  // a shown value is "loading" until it fires `load` (or `error`, which makes it `broken` instead); reset on a new value
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { setLoaded(false) }, [value])
  const loading = reading || (hasValue && !broken && !loaded)
  // brokenText is the field error for a broken value, under `error` and the drop error (too many files / read failure)
  const shownError = hasErrorText(error) ? error : dropError ?? (broken && brokenText != null ? brokenText : null)
  const ratio = usableRatio(previewRatio) ?? usableRatio(aspectRatio)
  const describedBy = describedByIds(ids, { hint, error: shownError })

  return (
    <LegacyFieldFrame
      ref={ref}
      ids={ids}
      label={label}
      hint={hint}
      error={shownError}
      required={required}
      requiredLabel={requiredLabel}
      disabled={disabled}
      group
      describedBy={describedBy}
      className={cx('odc-image-field', className)}
      data-has-image={hasValue ? '' : undefined}
      data-dragging={dragging ? '' : undefined}
      {...dropProps}
      {...props}
    >
      <div className='odc-image-field-body'>
        <div
          className='odc-image-field-preview'
          data-ratio={ratio ? '' : undefined}
          data-loading={loading ? '' : undefined}
          aria-busy={loading ? 'true' : undefined}
          style={ratio ? { '--odc-image-ratio': ratio } : undefined}
        >
          {hasValue && !broken
            ? (
              <img
                className='odc-image-field-img'
                data-fit={previewFit === 'cover' ? 'cover' : undefined}
                src={value}
                alt={previewAlt}
                onLoad={() => setLoaded(true)}
                onError={() => setFailedValue(value)}
              />
              )
            : <Image className='odc-icon odc-image-field-empty' aria-hidden='true' data-broken={broken ? '' : undefined} />}
          {loading && <Skeleton shape='box' size='100%' block='100%' />}
        </div>
        <div className='odc-image-field-actions'>
          <Button
            ref={changeRef}
            icon={Image}
            disabled={disabled}
            aria-label={changeLabel}
            aria-describedby={describedBy}
            onClick={() => fileRef.current?.click()}
          >
            {changeText ?? changeLabel}
          </Button>
          {hasValue && onRemove && (
            <Button
              variant='ghost'
              icon={Trash2}
              disabled={disabled}
              aria-label={removeLabel}
              onClick={() => onRemove()}
            >
              {removeText ?? removeLabel}
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type='file'
          accept={accept}
          hidden
          tabIndex={-1}
          aria-hidden='true'
          disabled={disabled}
          onChange={pick}
        />
      </div>
      {crop && (
        <Dialog
          open={cropState.open}
          onOpenChange={closeCrop}
          title={cropTitle}
          closeLabel={closeLabel}
          size='lg'
          returnFocus={changeRef}
        >
          {cropState.photo && (
            <ImageCrop
              photo={cropState.photo}
              handleChangePhoto={onChange ?? noop}
              onClose={closeCrop}
              aspectRatio={aspectRatio}
              showAspectRatioBox={showAspectRatioBox}
              useCloudinaryUrl={useCloudinaryUrl}
              themeId={themeId}
              {...(resolveThemeId ? { resolveThemeId } : {})}
            />
          )}
        </Dialog>
      )}
    </LegacyFieldFrame>
  )
})
