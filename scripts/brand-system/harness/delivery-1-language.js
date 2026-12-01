import React from 'react'

export { useLanguage } from './language.js'

const showFixtureProps = ({ UIComponent, ...props }) => React.createElement(UIComponent, props)
export { showFixtureProps as DriverGroupSetting, showFixtureProps as DriversAdvancedLogs }
export const useUtils = () => [{ parseDate: value => value }]
// DriverGroupSetting reads the session to gate its «Create driver group» link; the fixture is an admin.
export const useSession = () => [{ user: { id: 1, level: 0 }, auth: true, token: 'fixture' }]
