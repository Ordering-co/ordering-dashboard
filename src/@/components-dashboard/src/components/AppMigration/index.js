import React, { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useApi } from '../../contexts/ApiContext'
import { useSession } from '../../contexts/SessionContext'
import { getBuilderAppMigration, runBuilderAppMigration } from '../Builder/builderApi'
import { APP_ALREADY_MIGRATED_CODE } from '../../utils/appMigration'

const FAILED_CODE = 'app_migration.failed'
// A refusal that changes what the app is: the preview is read again
const STALE_CODES = ['app_migration.not_eligible', 'app_migration.build_in_progress']

/**
 * A legacy Builder app's move to the base that replaces it (api-core
 * `builder/apps/{id}/migration`): the preview (`migration`: its `status`,
 * `moved`, `not_moved`, `version`, `warnings`) and the run, in one step.
 * `migration` stays null when the API has none (404) or fails: the legacy
 * editor stays as it is. After the run, `result` is the final report and
 * `migration` says `migrated` with the product's id; a 409
 * (`app_migration.already_migrated`) also ends as `migrated`, with no report.
 */
export const AppMigration = (props) => {
  const { UIComponent, appId, onChange, onMigrated } = props

  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [migrationState, setMigrationState] = useState({ loading: !!appId, migration: null, migrating: false, result: null, errorCodes: [] })
  // The latest app asked for: the answer of a previous one is dropped
  const currentApp = useRef(appId)
  currentApp.current = appId

  const getMigration = async () => {
    setMigrationState(prev => ({ ...prev, loading: true }))
    try {
      const { error, result } = await getBuilderAppMigration(ordering, token, appId)
      if (currentApp.current !== appId) return
      setMigrationState(prev => ({ ...prev, loading: false, migration: error ? null : result || null }))
    } catch (err) {
      setMigrationState(prev => ({ ...prev, loading: false, migration: null }))
    }
  }

  /** Migrates the app; true when it now lives in the Builder (also when it already did). */
  const handleMigrate = async () => {
    setMigrationState(prev => ({ ...prev, migrating: true, errorCodes: [] }))
    try {
      const { error, status, result, errorCodes, productId } = await runBuilderAppMigration(ordering, token, appId)
      if (error) {
        if (status === 409 && errorCodes.includes(APP_ALREADY_MIGRATED_CODE)) {
          // It moved meanwhile: the same end, with no report to show
          const migration = { status: 'migrated', product_id: productId ?? null }
          setMigrationState(prev => ({ ...prev, migrating: false, migration, result: null }))
          onMigrated && onMigrated(migration)
          return true
        }
        setMigrationState(prev => ({ ...prev, migrating: false, errorCodes: errorCodes.length ? errorCodes : [FAILED_CODE] }))
        if (errorCodes.some(code => STALE_CODES.includes(code))) getMigration()
        return false
      }
      setMigrationState(prev => ({ ...prev, migrating: false, migration: result || null, result: result || null }))
      onMigrated && onMigrated(result)
      return true
    } catch (err) {
      setMigrationState(prev => ({ ...prev, migrating: false, errorCodes: [FAILED_CODE] }))
      return false
    }
  }

  const clearErrors = () => setMigrationState(prev => ({ ...prev, errorCodes: [] }))

  useEffect(() => {
    if (!appId) return
    setMigrationState({ loading: true, migration: null, migrating: false, result: null, errorCodes: [] })
    getMigration()
  }, [appId])

  useEffect(() => {
    onChange && onChange({ loading: migrationState.loading, migration: migrationState.migration })
  }, [migrationState.loading, migrationState.migration])

  return (
    <>
      {UIComponent && (
        <UIComponent
          {...props}
          migrationState={migrationState}
          handleMigrate={handleMigrate}
          clearErrors={clearErrors}
        />
      )}
    </>
  )
}

AppMigration.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType,
  /**
   * The legacy app (`builder/apps/{id}`) to read and migrate
   */
  appId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  /**
   * Called with `{ loading, migration }` whenever they change
   */
  onChange: PropTypes.func,
  /**
   * Called with the report once the app is migrated
   */
  onMigrated: PropTypes.func
}
