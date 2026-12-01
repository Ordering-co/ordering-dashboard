import React from 'react'
import { Sheet } from '../../../src/@/components-dashboard/src/ui/src/components/Shared/Product/Sheet'

// Used by consumer fixtures until those consumers import Sheet themselves.
export const SideBar = ({ open, title = 'Details', onClose, sidebarId, children }) => (
  <Sheet open={open} title={title} closeLabel='Close' onOpenChange={value => { if (!value) onClose?.() }}>
    <div id={sidebarId}>{children}</div>
  </Sheet>
)
