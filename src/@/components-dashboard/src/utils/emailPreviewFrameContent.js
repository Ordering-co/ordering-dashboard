// redesign content values, not design tokens. This is the <head> of the document painted inside the email preview iframe
// (CartRecovery/RecoveryRules/EmailPreviewFrame): it styles the project's email body inside the frame, not the Dashboard, and the
// frame's document has no --od-* variables. Per docs/REDESIGN_PLAYBOOK.md §5 («Guarda de literales») it lives here, outside the UI
// tree the literal guard scans. Kept byte for byte as main built it (test: __tests__/emailPreviewFrameContent.test.js).
export const EMAIL_PREVIEW_FRAME_HEAD = [
  '<meta charset="utf-8">',
  '<meta http-equiv="Content-Security-Policy" content="script-src \'none\'; object-src \'none\'">',
  '<base target="_blank">', // a link opens a new tab, never inside the frame
  '<style>body{margin:0;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>'
].join('')
