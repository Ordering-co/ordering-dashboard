// Repository links refer to public sources; deployed versions require separate verification.
// Setup prompts mirror the public READMEs; no release metadata is inferred.
const repository = (id, name, platform, options = {}) => {
  const url = `https://github.com/Ordering-co/${id}`
  return Object.freeze({
    id,
    name,
    platform,
    url,
    readmeUrl: `${url}/blob/main/README.md`,
    setupUrl: options.setupPath ? `${url}/blob/main/${options.setupPath}` : null,
    forkUrl: `${url}/fork`,
    cloneCommand: `git clone ${options.submodules ? '--recurse-submodules ' : ''}${url}.git`,
    ...options
  })
}

export const PUBLIC_SOURCE_PRODUCTS = Object.freeze([
  repository('ordering-dashboard', 'Dashboard', 'web', { setupPath: 'setup.md', setupPrompt: 'Set up https://github.com/Ordering-co/ordering-dashboard.git locally. Read setup.md, reuse this checkout if it exists, help me confirm my Ordering project, then open the Dashboard and guide me through one simple visible edit.' }),
  repository('ordering-website-customer', 'Ordering Website', 'web', { setupPath: 'setup.md', submodules: true, setupPrompt: 'Get https://github.com/Ordering-co/ordering-website-customer.git, reusing any existing checkout. Read setup.md and follow it to connect my confirmed Ordering project, start the website, and show one simple visible edit. Preserve my changes.' }),
  repository('ordering-app-customer', 'Customer App', 'mobile', { setupPath: 'setup.md', submodules: true, setupPrompt: 'Get https://github.com/Ordering-co/ordering-app-customer.git, reusing any existing checkout. Read setup.md. Follow its instructions to configure my Ordering project, open the app locally, and verify my first visible edit through Fast Refresh.' }),
  repository('ordering-app-business', 'Business App', 'mobile', { setupPath: 'docs/onboarding.md', submodules: true, setupPrompt: 'Open https://github.com/Ordering-co/ordering-app-business.git and read docs/onboarding.md. Help me run Business App locally for my Ordering project, confirm the selected project on screen, and make one visible change.' }),
  repository('ordering-app-driver', 'Driver App', 'mobile', { setupPath: 'docs/onboarding.md', submodules: true, setupPrompt: 'Open https://github.com/Ordering-co/ordering-app-driver.git and read docs/onboarding.md. Help me run Driver App locally for my Ordering project, confirm the selected project on screen, and make one visible change.' })
])

export const PUBLIC_SOURCE_TOOLS = Object.freeze([
  repository('ordering-dev-quickstart', 'Dev Quick Start', 'tool', { setupPath: 'SETUP.md' }),
  repository('ordering-mcp-plugin', 'MCP plugin and skill', 'tool')
])

export const QUICKSTART_SETUP_PROMPT = 'Connect me to Ordering.co: get or safely update https://github.com/Ordering-co/ordering-dev-quickstart in ~/ordering-dev-quickstart, preserving my existing changes. Read SETUP.md and follow it step by step.'
