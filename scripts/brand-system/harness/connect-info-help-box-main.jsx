// mounts the REAL InfoHelpBox (Product Dialog) and the REAL importer rows of Connect/Importers (their tiles read
// --od-x-importer-*), nothing else. `?case=youtube|mp4|plain` picks the help data; every call to onClose is recorded in
// window.__ihbClosed, so the spec can read what the box reported. The SDK (useLanguage, useApi) is the harness language seam.
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { InfoHelpBox } from '../../../src/@/components-dashboard/src/ui/src/components/Connect/InfoHelpBox'
import { ImporterRows } from '../../../src/@/components-dashboard/src/ui/src/components/Connect/Importers/ImporterStorePanel'
import '../../../src/brand/ordering.tokens.generated.css'
import '../../../src/brand/candidates.css'

const query = new URLSearchParams(window.location.search)
document.documentElement.setAttribute('data-ordering-brand', '')
document.documentElement.setAttribute('data-od-theme', query.get('mode') || 'light')

const CASES = {
  youtube: { name: 'Importers', description: 'Bring a menu in from another platform.', video: 'https://www.youtube.com/watch?v=abc123&t=1', more_info: 'https://docs.example.test/importers', support_url: 'https://support.example.test/importers' },
  mp4: { name: 'Importers', description: 'Bring a menu in from another platform.', video: '/scripts/brand-system/harness/help-video.mp4', more_info: 'https://docs.example.test/importers' },
  plain: { name: 'Importers', description: 'Bring a menu in from another platform.', more_info: 'https://docs.example.test/importers', support_url: 'https://support.example.test/importers' }
}

window.__ihbClosed = []

const Fixture = () => {
  const [open, setOpen] = useState(true)
  return (
    // the rows normally inherit the font from the RecordPanel that hosts them; here this wrapper stands for it
    <main data-testid='connect-info-help-box' style={{ padding: 24, fontFamily: 'var(--od-font-sans)' }}>
      <ImporterRows business={{ id: 1, name: 'Fixture store' }} onOpen={() => {}} />
      <InfoHelpBox
        open={open}
        data={CASES[query.get('case')] ?? CASES.plain}
        handleOnClose={(next) => { window.__ihbClosed.push(next); setOpen(next.open) }}
      />
    </main>
  )
}

createRoot(document.getElementById('root')).render(<Fixture />)
