import React, { useEffect, useRef, useState } from 'react'

import { AppMigration as AppMigrationController, useEvent, useLanguage, useUtils } from '../../../../../index'
import { getBuildDeadline } from '../../../../../utils/appMigration'
import { Button, ConfirmDialog, Checkbox, Dialog, InlineNotice } from '../../Shared/Product'
import { CircleCheck, Info, TriangleAlert } from '../../Shared/Icon'
import { MigrationReport } from './MigrationReport'
import './app-migration.css'

// A legacy app's move to the new app (api-core `builder/apps/{id}/migration`), after the website's (`MyProducts/WebsiteMigration`):
// a notice in the editor that opens a warning dialog (a box to tick first, it can't be left while it runs), then the report and
// the way into the Builder. The old URL of a moved or retired app shows only `AppMoved`.

/** The card every state shares: an icon, then its heading, text and actions. */
const MigrationCard = ({ tone, icon: Icon, children, ...props }) => (
  <section className='odc-root odc-appmig' data-tone={tone} {...props}>
    {Icon && <Icon className='odc-icon odc-appmig-icon' />}
    <div className='odc-appmig-body'>{children}</div>
  </section>
)

/** The text for a refused migration, by its first known code. */
export const getAppMigrationErrorText = (codes = [], t) => {
  const texts = {
    'app_migration.build_in_progress': t('APP_MIGRATION_ERROR_BUILD_IN_PROGRESS', 'A build is running. Try again when it ends.'),
    'app_migration.app_disabled': t('APP_MIGRATION_ERROR_DISABLED', 'This app is disabled, so it can’t be migrated.'),
    'app_migration.nothing_to_migrate': t('APP_MIGRATION_ERROR_NOTHING', 'This app has nothing to migrate.'),
    'app_migration.not_eligible': t('APP_MIGRATION_ERROR_NOT_ELIGIBLE', 'This app can’t be migrated right now.')
  }
  const code = Object.keys(texts).find(item => codes.includes(item))
  return code ? texts[code] : t('APP_MIGRATION_ERROR_FAILED', 'The app couldn’t be migrated. Nothing was changed. Try again.')
}

/**
 * The build deadline's day for a person: the project's date format and the user's language (`parseDate`). `2027-01-10` is a
 * calendar day, not an instant: it is read as that day at midnight of the reader (no UTC shift), so no time zone moves it.
 */
const useDeadlineDay = () => {
  const [{ parseDate }] = useUtils()
  return (day) => parseDate(`${day} 00:00:00`, { dateOnly: true, utc: false })
}

/** Opens the Builder: a product's page, or the list when it isn't known. */
const useOpenBuilder = (productId) => {
  const [events] = useEvent()
  return () => (productId
    ? events.emit('go_to_page', { page: 'builder_app', params: { productId } })
    : events.emit('go_to_page', { page: 'builder' }))
}

/** An app that moved: where it is now. Also the end of a 409 on the run. */
const MovedCard = ({ productId, ...props }) => {
  const [, t] = useLanguage()
  const openBuilder = useOpenBuilder(productId)
  return (
    <MigrationCard tone='done' icon={CircleCheck} aria-labelledby='app-moved-title' {...props}>
      <h2 id='app-moved-title'>{t('APP_MIGRATION_MOVED_TITLE', 'This app moved to the Builder')}</h2>
      <p>{t('APP_MIGRATION_MOVED_TEXT', 'It was migrated to the new app. It’s now managed in the Builder.')}</p>
      <div className='odc-appmig-actions'>
        <Button variant='primary' onClick={openBuilder}>
          {productId ? t('APP_MIGRATION_OPEN_IN_BUILDER', 'Open in Builder') : t('APP_MIGRATION_OPEN_THE_BUILDER', 'Open the Builder')}
        </Button>
      </div>
    </MigrationCard>
  )
}

/**
 * What the old URL of an app shows once it left My products, and nothing else: `kind: 'migrated'` (it moved, `productId` is its
 * product in the Builder) or `kind: 'retired'` (an empty app: apps are made in the Builder now).
 */
export const AppMoved = ({ kind, productId }) => {
  const [, t] = useLanguage()
  const openBuilder = useOpenBuilder(kind === 'migrated' ? productId : null)
  if (kind === 'migrated') return <MovedCard productId={productId} />
  return (
    <MigrationCard icon={Info} aria-labelledby='app-retired-title'>
      <h2 id='app-retired-title'>{t('APP_MIGRATION_RETIRED_TITLE', 'This app is now created in the Builder')}</h2>
      <p>{t('APP_MIGRATION_RETIRED_TEXT', 'New apps are made in the Builder, with more design options.')}</p>
      <div className='odc-appmig-actions'>
        <Button variant='primary' onClick={openBuilder}>{t('APP_MIGRATION_OPEN_THE_BUILDER', 'Open the Builder')}</Button>
      </div>
    </MigrationCard>
  )
}

/**
 * What a legacy app can do about the new app: migrate (asking first, since it can't be undone), see its report and open it in the
 * Builder once it moved, or wait for its build to end. Nothing while it isn't eligible, and nothing at all while it loads.
 * The dialogs stay mounted in every state, so one that closes (the run ended) plays its exit instead of vanishing.
 */
const AppMigrationUI = (props) => {
  const { migrationState, handleMigrate, clearErrors } = props
  const { migration, migrating, result, errorCodes } = migrationState
  const [, t] = useLanguage()
  const openBuilder = useOpenBuilder(migration?.product_id)
  const formatDay = useDeadlineDay()
  const [confirming, setConfirming] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [reporting, setReporting] = useState(false)
  // What the warning dialog lists is the preview it was opened on, also while it closes over the final report
  const preview = useRef(null)

  const status = migration?.status
  if (status === 'eligible') preview.current = migration

  useEffect(() => {
    if (confirming) setAccepted(false)
  }, [confirming])

  if (!migration) return null

  const hasError = errorCodes.length > 0
  const error = hasError && <p className='odc-appmig-error' role='alert'>{getAppMigrationErrorText(errorCodes, t)}</p>

  const migrate = async () => {
    const ok = await handleMigrate()
    if (!ok) return
    setConfirming(false)
    setReporting(true)
  }

  // The last day the app can be built from My products, when its base has one
  const deadline = getBuildDeadline(migration)
  const closed = deadline && !deadline.open

  let card = null
  if (status === 'migrated') {
    // A report only exists right after the run; a 409 or a preview of a moved app has none
    card = !result
      ? <MovedCard productId={migration.product_id} />
      : (
        <MigrationCard tone='done' icon={CircleCheck} aria-labelledby='app-migrated-title'>
          <h2 id='app-migrated-title'>{t('APP_MIGRATION_DONE_TITLE', 'Your app was migrated')}</h2>
          <p>{t('APP_MIGRATION_DONE_TEXT', 'It’s now in the Builder. Review it there, then build it and publish it to your users.')}</p>
          <div className='odc-appmig-actions'>
            <Button variant='primary' onClick={openBuilder}>{t('APP_MIGRATION_OPEN_IN_BUILDER', 'Open in Builder')}</Button>
            <Button variant='secondary' onClick={() => setReporting(true)}>{t('APP_MIGRATION_SEE_REPORT', 'See what was moved')}</Button>
          </div>
        </MigrationCard>
        )
  } else if (status === 'not_eligible') {
    if ((migration.reasons || []).includes('app_migration.build_in_progress')) {
      card = (
        <MigrationCard icon={TriangleAlert} tone='warning' aria-labelledby='app-migration-title'>
          <h2 id='app-migration-title'>{t('APP_MIGRATION_BUILDING_TITLE', 'A build is running')}</h2>
          <p>{t('APP_MIGRATION_BUILDING_TEXT', 'You can migrate this app to the new app when the build ends. Try again then.')}</p>
        </MigrationCard>
      )
    } else if (closed) {
      // It can't be migrated now, and it can't be built either: only that is told, with no button
      card = (
        <MigrationCard icon={TriangleAlert} tone='warning' aria-labelledby='app-migration-title'>
          <h2 id='app-migration-title'>{t('APP_MIGRATION_CLOSED_TITLE', 'This app can no longer be built')}</h2>
          <p>{t('APP_MIGRATION_CLOSED_TEXT_ONLY', 'This app could be built from My products until _date_.').replace('_date_', formatDay(deadline.buildUntil))}</p>
          {error}
        </MigrationCard>
      )
    } else if (hasError) {
      // Nothing to offer; only a refusal the person just got is told
      card = <MigrationCard icon={TriangleAlert} tone='warning'>{error}</MigrationCard>
    }
  } else if (status === 'eligible') {
    card = (
      <MigrationCard icon={closed ? TriangleAlert : Info} tone={closed ? 'warning' : undefined} aria-labelledby='app-migration-title'>
        {closed
          ? (
            <>
              <h2 id='app-migration-title'>{t('APP_MIGRATION_CLOSED_TITLE', 'This app can no longer be built')}</h2>
              <p>{t('APP_MIGRATION_CLOSED_TEXT', 'This app could be built from My products until _date_. Migrate it to the new app to keep publishing updates.').replace('_date_', formatDay(deadline.buildUntil))}</p>
            </>
            )
          : (
            <>
              <h2 id='app-migration-title'>{t('APP_MIGRATION_TITLE', 'A new version of this app is ready')}</h2>
              <p>{t('APP_MIGRATION_TEXT', 'The new app is a redesign of this one. Migrate to move what we can and leave this app behind. You choose when.')}</p>
              {deadline && (
                <p>{t('APP_MIGRATION_BUILD_UNTIL', 'You can keep building this app until _date_. After that day it can only be migrated.').replace('_date_', formatDay(deadline.buildUntil))}</p>
              )}
            </>
            )}
        <div className='odc-appmig-actions'>
          <Button variant='primary' onClick={() => { clearErrors(); setConfirming(true) }}>
            {t('APP_MIGRATION_ACTION', 'Migrate to the new app')}
          </Button>
        </div>
      </MigrationCard>
    )
  }

  return (
    <>
      {card}
      <ConfirmDialog
        open={confirming && status === 'eligible'}
        tone='primary'
        size='lg'
        className='odc-appmig-dialog'
        title={t('APP_MIGRATION_CONFIRM_TITLE', 'Migrate to the new app?')}
        confirmLabel={t('APP_MIGRATION_CONFIRM_ACTION', 'Migrate')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        busy={migrating}
        confirmDisabled={!accepted}
        onCancel={() => setConfirming(false)}
        onConfirm={migrate}
      >
        <InlineNotice tone='danger' live={false} className='odc-appmig-notice'>
          {t('APP_MIGRATION_CONFIRM_DANGER', 'This can’t be undone. After you migrate, this app leaves My products and you can’t go back to it or build it again.')}
        </InlineNotice>
        <p>{t('APP_MIGRATION_CONFIRM_REDESIGN', 'The new app is a redesign: it has many changes to its screens to make it better, but it is not the same as the previous one. Review it in the Builder before you build it and publish it to your users.')}</p>
        <MigrationReport migration={preview.current} />
        <p>{t('APP_MIGRATION_CONFIRM_INSTALLED', 'Apps already installed keep working. To give your users the new app, build it in the Builder and publish it to the stores.')}</p>
        <Checkbox checked={accepted} disabled={migrating} onCheckedChange={value => setAccepted(value === true)}>
          {t('APP_MIGRATION_CONFIRM_CHECK', 'I understand this can’t be undone and that the new app is different from this one')}
        </Checkbox>
        {error}
      </ConfirmDialog>
      {result && (
        <Dialog
          open={reporting}
          size='lg'
          className='odc-appmig-dialog'
          title={t('APP_MIGRATION_DONE_TITLE', 'Your app was migrated')}
          closeLabel={t('CLOSE', 'Close')}
          onOpenChange={setReporting}
          footer={(
            <>
              <Button onClick={() => setReporting(false)}>{t('CLOSE', 'Close')}</Button>
              <Button variant='primary' onClick={openBuilder}>{t('APP_MIGRATION_OPEN_IN_BUILDER', 'Open in Builder')}</Button>
            </>
          )}
        >
          <p>{t('APP_MIGRATION_DONE_REVIEW', 'The new app is a redesign. Review it in the Builder before you build it and publish it to your users.')}</p>
          <MigrationReport migration={result} final />
        </Dialog>
      )}
    </>
  )
}

export const AppMigration = (props) => {
  const migrationProps = {
    ...props,
    UIComponent: AppMigrationUI
  }
  return <AppMigrationController {...migrationProps} />
}
