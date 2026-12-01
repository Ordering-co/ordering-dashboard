import React from 'react'

import { useLanguage } from '../../../../../index'
import { InlineNotice } from '../../Shared/Product'
import { APP_MIGRATION_BLOCK_WARNINGS, getKnownWarnings, getMissingItems, getReportItems } from '../../../../../utils/appMigration'

/** What a person reads for each reason an item was left behind. */
export const getNotMovedReason = (reason, t) => {
  const texts = {
    no_equivalent: t('APP_MIGRATION_REASON_NO_EQUIVALENT', 'The new app has no equivalent.'),
    invalid_value: t('APP_MIGRATION_REASON_INVALID_VALUE', 'Its value isn’t valid for the new app.'),
    file_missing: t('APP_MIGRATION_REASON_FILE_MISSING', 'Its file is missing.'),
    not_set_by_decision: t('APP_MIGRATION_REASON_NOT_SET', 'Left out on purpose: you can set it again in the new app.')
  }
  return texts[reason] || t('APP_MIGRATION_REASON_OTHER', 'It doesn’t apply to the new app.')
}

/**
 * The warnings of a report, worded for a person (the ones this knows, once each). The ones that have a block of their own
 * (`app_migration.required_missing`: the list of what is missing) are not worded here.
 */
export const getWarningTexts = (warnings, t) => {
  const texts = {
    'app_migration.logotype_derived': t('APP_MIGRATION_WARNING_LOGOTYPE_DERIVED', 'We adapted your old logo for the app’s theme. Upload a sharper one in the Builder.'),
    'app_migration.splash_logo_derived': t('APP_MIGRATION_WARNING_SPLASH_DERIVED', 'We adapted your old logo for the launch screen. Upload a sharper one in the Builder.'),
    'app_migration.splash_logo_default': t('APP_MIGRATION_WARNING_SPLASH_DEFAULT', 'The launch screen still has the default logo. Upload yours before you build.'),
    'app_migration.image_converted': t('APP_MIGRATION_WARNING_IMAGE_CONVERTED', 'We cropped some of your images to fit the new app. Check how they look and upload new ones if the framing is off.')
  }
  return getKnownWarnings(warnings).filter(code => !APP_MIGRATION_BLOCK_WARNINGS.includes(code)).map(code => ({ code, text: texts[code] }))
}

const platformName = (platform) => (platform === 'android' ? 'Android' : platform === 'ios' ? 'iOS' : '')

const itemKey = (item, index) => `${item.kind}:${item.code}:${item.platform || ''}:${index}`

const ItemName = ({ item }) => {
  const platform = platformName(item.platform)
  return (
    <span className='odc-appmig-name'>
      {item.name || item.code}
      {platform && <span className='odc-appmig-platform'>{platform}</span>}
    </span>
  )
}

/**
 * The report of a migration, preview or final: the warnings, what moves
 * (an item adapted from the old image, or cropped to fit, says so) and what
 * does not (with its reason), what must be uploaded before the first build
 * (information, not an error), and the version change. Nothing is drawn for an
 * empty list.
 */
export const MigrationReport = ({ migration, showWarnings = true, final = false }) => {
  const [, t] = useLanguage()
  const moved = getReportItems(migration?.moved)
  const notMoved = getReportItems(migration?.not_moved)
  const missing = getMissingItems(migration)
  const warnings = showWarnings ? getWarningTexts(migration?.warnings, t) : []
  const version = migration?.version

  return (
    <div className='odc-appmig-report'>
      {warnings.map(({ code, text }) => (
        <InlineNotice key={code} tone='warning' live={false} className='odc-appmig-notice'>{text}</InlineNotice>
      ))}
      {moved.length > 0 && (
        <section className='odc-appmig-group' aria-labelledby='appmig-moved'>
          <h3 id='appmig-moved'>{final ? t('APP_MIGRATION_MOVED_DONE', 'What we moved') : t('APP_MIGRATION_MOVED', 'What we move')}</h3>
          <ul>
            {moved.map((item, index) => (
              <li key={itemKey(item, index)}>
                <ItemName item={item} />
                {item.note === 'converted' && (
                  <span className='odc-appmig-detail'>{t('APP_MIGRATION_NOTE_CONVERTED', 'Cropped to fit the new app.')}</span>
                )}
                {item.note === 'derived' && (
                  <span className='odc-appmig-detail'>{t('APP_MIGRATION_NOTE_DERIVED', 'Adapted from your old image. You can upload a sharper one.')}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {notMoved.length > 0 && (
        <section className='odc-appmig-group' aria-labelledby='appmig-not-moved'>
          <h3 id='appmig-not-moved'>{final ? t('APP_MIGRATION_NOT_MOVED_DONE', 'What was not moved') : t('APP_MIGRATION_NOT_MOVED', 'What is not moved')}</h3>
          <ul>
            {notMoved.map((item, index) => (
              <li key={itemKey(item, index)}>
                <ItemName item={item} />
                <span className='odc-appmig-detail'>{getNotMovedReason(item.reason, t)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {missing.length > 0 && (
        <section className='odc-appmig-group' aria-labelledby='appmig-missing'>
          <h3 id='appmig-missing'>{t('APP_MIGRATION_MISSING_TITLE', 'To upload before your first build')}</h3>
          <p>{t('APP_MIGRATION_MISSING_TEXT', 'The app moves anyway, but it can’t be activated or built until you set these in the Builder.')}</p>
          <ul>
            {missing.map((item, index) => (
              <li key={itemKey(item, index)}>
                <ItemName item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {version?.from && version?.to && (
        <p className='odc-appmig-version'>
          {t('APP_MIGRATION_VERSION', 'Version: _from_ → _to_').replace('_from_', version.from).replace('_to_', version.to)}
        </p>
      )}
    </div>
  )
}
