/* eslint-disable import/first */
// redesign CA-B5 (decisions 3, 5, 6, 7; M-CA1, M-CA2, M-CA7, M-CA9, M-CA12, M-CA13; auditor #3, #5, #6, #15): the create form of a campaign:
// name, channel, audience with its rules and the reach, the message, the delivery, ONE button that says what it does, and the
// confirmation that cannot be skipped when the campaign is fixed and goes out now. The controller is a stateful stand-in that
// copies the handlers of K/CampaignDetail (stale closures included); `handleAddCampaign` is a spy: nothing is ever sent.
import React, { useEffect, useState } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = vi.hoisted(() => ({
  catalog: {}, // what the runtime catalog of the API says for a key, over the default text
  configs: {},
  configured: true, // what every channel editor reports through onConfigStateChange
  total: 12, // what the audience endpoint answers
  audienceError: null,
  mounts: {}, // how many times each channel editor was mounted
  editorProps: {}, // the props of the last render of each editor
  // The three channel editors, as one stub: two inputs that write through handleChangeData, the config gate and a «Save»
  // that must NOT be there (hideActions). Built with the React the factory hands in (a hoisted block cannot import).
  renderEditor: (React, channel, props) => {
    const { useEffect: effect } = React
    mockState.editorProps[channel] = props
    effect(() => {
      mockState.mounts[channel] = (mockState.mounts[channel] || 0) + 1
    }, [])
    effect(() => {
      if (typeof props.onConfigStateChange === 'function') props.onConfigStateChange(mockState.configured)
    }, [mockState.configured])
    return React.createElement(
      'div',
      { 'data-testid': `editor-${channel}` },
      React.createElement('input', {
        'aria-label': 'Editor title',
        defaultValue: props.contactState?.changes?.contact_data?.title || '',
        onChange: (event) => props.handleChangeData({ target: { name: 'title', value: event.target.value } })
      }),
      React.createElement('textarea', {
        'aria-label': 'Editor body',
        defaultValue: props.contactState?.changes?.contact_data?.body || '',
        onChange: (event) => props.handleChangeData({ target: { name: 'body', value: event.target.value } })
      }),
      props.hideActions ? null : React.createElement('button', { type: 'button' }, 'Editor save')
    )
  }
}))

vi.mock('../../../../../../index', async () => {
  const { getDateTimeFormats } = await import('../../../../../../utils/settingsCustomSections')
  return {
    useLanguage: () => [{ language: { code: 'en' } }, (key, text) => mockState.catalog[key] ?? text],
    useConfig: () => [{ configs: mockState.configs }],
    // the project's date format, day part only, as the real parseDate does
    useUtils: () => [{
      parseDate: (date, options = {}) => {
        const raw = mockState.configs.dates_general_format?.value
        const formats = getDateTimeFormats(typeof raw === 'string' && raw.trim() ? raw : 'DD/MM/YYYY HH:mm')
        return dayjs(String(date).slice(0, 10)).format(options.dateOnly ? formats.dateFormat : `${formats.dateFormat} ${formats.timeFormat}`)
      }
    }]
  }
})

vi.mock('../../CampaignEmail', async () => {
  const React = await import('react')
  return { CampaignEmail: (props) => mockState.renderEditor(React, 'email', props) }
})
vi.mock('../../CampaignSMS', async () => {
  const React = await import('react')
  return { CampaignSMS: (props) => mockState.renderEditor(React, 'sms', props) }
})
vi.mock('../../CampaignNotification', async () => {
  const React = await import('react')
  return { CampaignNotification: (props) => mockState.renderEditor(React, 'notification', props) }
})

import { CampaignCreateForm } from '../CampaignCreateForm'
import { CampaignSendConfirm } from '../CampaignSendConfirm'

// A day far from any real clock, so «tomorrow» never gets in the way; the project format is DD/MM/YYYY.
const FAR = '2099-03-20'
const FAR_TYPED = '20/03/2099'
const FAR_DIGITS = '20032099'

const stubMatchMedia = (phone = false) => {
  window.matchMedia = vi.fn((query) => ({
    matches: phone && query.includes('max-width: 767px'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }))
}

// ---- the controller, as K/CampaignDetail handles it in add mode (handlers copied, closures stale on purpose) -------------------------
const Harness = ({ addCampaign, api, onDirtyChange, onCancel, formLoading = false, children, categoryList, getAudienceOptions }) => {
  const [formState, setFormState] = useState({ loading: false, changes: { enabled: true, conditions: [], status: 'pending' }, error: null })
  const [contactState, setContactState] = useState({ loading: false, changes: {}, error: null })
  const [audienceState, setAudienceState] = useState({ loading: false, audience: 0, error: null })

  const handleChangeInput = (e) => setFormState({ ...formState, changes: { ...formState.changes, [e.target.name]: e.target.value } })
  const handleChangeItem = (key, value) => {
    const changes = { ...formState.changes, [key]: value }
    if (key === 'scheduled_at') changes.status = value ? 'scheduled' : 'pending'
    setFormState({ ...formState, changes })
  }
  // several keys in ONE write, as the controller does it (a choice that owns more than a key)
  const handleChangeItems = (patch) => setFormState(state => ({ ...state, changes: { ...state.changes, ...patch } }))
  const handleChangeType = (name, value) => {
    setContactState({ ...contactState, changes: { ...contactState.changes, [name]: value } })
    handleChangeItem(name, value)
  }
  const handleChangeContactData = (e) => {
    const contactData = { ...formState.changes.contact_data, [e.target.name]: e.target.value }
    setFormState({ ...formState, changes: { ...formState.changes, contact_data: contactData } })
  }
  const handleChangeData = (e) => {
    const contactData = { ...contactState.changes.contact_data, [e.target.name]: e.target.value }
    setContactState({ ...contactState, changes: { ...contactState.changes, contact_data: contactData } })
    handleChangeContactData(e)
  }
  const handleChangeContact = (name, value) => {
    const contactData = { ...formState.changes.contact_data, [name]: value }
    setFormState({ ...formState, changes: { ...formState.changes, contact_data: contactData } })
  }
  // the add-mode sync of the controller: the contact state follows the form state
  useEffect(() => {
    if (Object.keys(formState.changes).length > 0) {
      setContactState(current => ({
        ...current,
        changes: { contact_type: formState.changes.contact_type || '', contact_data: formState.changes.contact_data || {} }
      }))
    }
  }, [formState.changes])
  // the count of the controller: only when the rules or the business limit change and there is at least one rule (and a channel)
  useEffect(() => {
    const conditions = formState.changes.conditions
    if (!conditions?.length || !formState.changes.contact_type) return undefined
    setAudienceState(current => ({ ...current, loading: true }))
    const id = setTimeout(() => {
      setAudienceState({ loading: false, audience: [], error: mockState.audienceError, pagination: { total: mockState.total } })
    }, 0)
    return () => clearTimeout(id)
  }, [JSON.stringify(formState.changes.conditions), JSON.stringify(formState.changes.businesses), formState.changes.exclude_businesses])

  const handleAddCampaign = async (overrides) => {
    const body = JSON.parse(JSON.stringify({ ...formState.changes, ...(overrides || {}) })) // what travels: undefined keys are gone
    return addCampaign(overrides, body)
  }

  if (api) api.current = { formState, contactState, audienceState, setAudienceState }
  const shown = { ...formState, loading: formLoading || formState.loading }

  return (
    <CampaignCreateForm
      isAddMode
      formState={shown}
      contactState={contactState}
      audienceState={audienceState}
      categoryList={categoryList || { loading: false, categories: [], error: null }}
      handleChangeInput={handleChangeInput}
      handleChangeItem={handleChangeItem}
      handleChangeItems={handleChangeItems}
      getAudienceOptions={getAudienceOptions}
      handleChangeType={handleChangeType}
      handleChangeData={handleChangeData}
      handleChangeContact={handleChangeContact}
      handleChangeContactData={handleChangeContactData}
      handleAddCampaign={handleAddCampaign}
      onDirtyChange={onDirtyChange}
      onCancel={onCancel}
    >
      {children}
    </CampaignCreateForm>
  )
}

const setup = (props = {}) => {
  const addCampaign = vi.fn(async () => ({ ok: true, error: null }))
  const onDirtyChange = vi.fn()
  const onCancel = vi.fn()
  const api = { current: null }
  const user = userEvent.setup()
  const view = render(<Harness addCampaign={addCampaign} api={api} onDirtyChange={onDirtyChange} onCancel={onCancel} {...props} />)
  return { addCampaign, onDirtyChange, onCancel, api, user, ...view }
}

const pickChannel = (user, name = 'Push notification') => user.click(screen.getByRole('radio', { name }))
const pickAudience = (user, name) => user.click(screen.getByRole('radio', { name }))
const writeName = (user, name = 'Spring offer') => user.type(screen.getByRole('textbox', { name: 'Name' }), name)
const writeMessage = async (user, title = 'Hello', body = 'World') => {
  await user.type(screen.getByLabelText('Editor title'), title)
  await user.type(screen.getByLabelText('Editor body'), body)
}
const sendButton = (name) => screen.getByRole('button', { name })
const footer = () => document.querySelector('.odc-campaign-form-foot') // redesign CA-R2 (P1): the form's own footer class, not the table's

// a fixed campaign that is ready to go out now
const readyFixed = async (user) => {
  await writeName(user)
  await pickChannel(user)
  await writeMessage(user)
  await pickAudience(user, 'Fixed')
  await addCountRule(user)
}

const pickEndDate = async (user) => {
  await user.click(screen.getByRole('combobox', { name: /^End date/ }))
  const picker = await screen.findByRole('dialog', { name: 'Select a date' })
  await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
}

const readyDynamic = async (user, name) => {
  await writeName(user, name)
  await pickChannel(user)
  await writeMessage(user)
  await pickAudience(user, 'Dynamic')
  await addCountRule(user)
  await pickEndDate(user)
}

const confirmDialog = () => screen.findByRole('alertdialog', { name: /^Send / })
// redesign D-6 (owner, 2026-10-19): a dynamic campaign that is Active asks before it is created
const createDialog = () => screen.findByRole('alertdialog', { name: /^Create .* and start sending\?$/ })
const confirmCreate = async (user) => {
  const dialog = await createDialog()
  await user.click(within(dialog).getByRole('button', { name: 'Create and activate' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  stubMatchMedia(false)
  mockState.catalog = {}
  mockState.configs = { dates_general_format: { value: 'DD/MM/YYYY HH:mm' } }
  mockState.configured = true
  mockState.total = 12
  mockState.audienceError = null
  mockState.mounts = {}
  mockState.editorProps = {}
})

afterEach(() => {
  cleanup()
  delete window.matchMedia
  document.getElementById('app-modals')?.remove()
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the form · sections, in the order of decision 3', () => {
  it('has the sections Name, Channel, Audience and Message, each with its heading; Delivery comes only with an audience', async () => {
    const { user } = setup()
    const headings = () => screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)
    expect(headings()).toEqual(['Name', 'Channel', 'Audience', 'Message'])
    await pickAudience(user, 'Fixed')
    expect(headings()).toEqual(['Name', 'Channel', 'Audience', 'Message', 'Delivery'])
  })

  it('has no <form> element anywhere (the embedded settings list has its own saves, auditor #15)', () => {
    const { container } = setup()
    expect(container.querySelector('form')).toBeNull()
    expect(document.querySelector('form')).toBeNull()
  })

  it('writes the name through handleChangeInput as an event-like object', async () => {
    const { user, api } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Spring')
    expect(api.current.formState.changes.name).toBe('Spring')
  })

  it('offers the three channels main lets you create, with their names, and none chosen', () => {
    setup()
    const group = screen.getByRole('radiogroup', { name: 'Channel' })
    expect(within(group).getAllByRole('radio').map(radio => radio.textContent)).toEqual(['Email', 'SMS', 'Push notification'])
    for (const radio of within(group).getAllByRole('radio')) expect(radio).toHaveAttribute('aria-checked', 'false')
  })

  it('writes the channel through handleChangeType (the add-mode path of main)', async () => {
    const { user, api } = setup()
    await pickChannel(user, 'SMS')
    expect(api.current.formState.changes.contact_type).toBe('sms')
    expect(api.current.contactState.changes.contact_type).toBe('sms')
  })

  it('offers Fixed and Dynamic with the descriptions of main and no default (decision 3)', async () => {
    const { user, api } = setup()
    const group = screen.getByRole('radiogroup', { name: 'Audience' })
    expect(within(group).getByText('Only people who match rules right now')).toBeInTheDocument()
    expect(within(group).getByText('People who match rules now and in the future')).toBeInTheDocument()
    for (const radio of within(group).getAllByRole('radio')) expect(radio).toHaveAttribute('aria-checked', 'false')
    await pickAudience(user, 'Dynamic')
    expect(api.current.formState.changes.audience_type).toBe('dynamic')
  })

  it('says «Choose a channel first» in the Message section until a channel is chosen, with no editor', async () => {
    const { user } = setup()
    expect(screen.getByText('Choose a channel first')).toBeInTheDocument()
    expect(screen.queryByTestId('editor-notification')).not.toBeInTheDocument()
    await pickChannel(user)
    expect(screen.queryByText('Choose a channel first')).not.toBeInTheDocument()
    expect(screen.getByTestId('editor-notification')).toBeInTheDocument()
  })

  it('mounts the editor of the chosen channel ONCE, without its own buttons (hideActions), and tells it where to report its setup', async () => {
    const { user } = setup()
    await pickChannel(user, 'Email')
    expect(screen.getAllByTestId(/^editor-/)).toHaveLength(1)
    expect(mockState.mounts.email).toBe(1)
    expect(mockState.editorProps.email.hideActions).toBe(true)
    expect(typeof mockState.editorProps.email.onConfigStateChange).toBe('function')
    expect(screen.queryByRole('button', { name: 'Editor save' })).not.toBeInTheDocument()
    // the controller's props reach it
    expect(typeof mockState.editorProps.email.handleChangeData).toBe('function')
    expect(mockState.editorProps.email.isAddMode).toBe(true)
  })

  it('switching the channel replaces the editor: one at a time', async () => {
    const { user } = setup()
    await pickChannel(user, 'Email')
    await pickChannel(user, 'SMS')
    expect(screen.getAllByTestId(/^editor-/)).toHaveLength(1)
    expect(screen.getByTestId('editor-sms')).toBeInTheDocument()
    expect(mockState.mounts.sms).toBe(1)
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the config gate · decision 34, decision 4', () => {
  it('shows a warning with «Go to setup» and disables the button when the editor says the channel is not set up', async () => {
    mockState.configured = false
    const { user } = setup()
    await readyFixed(user)
    expect(screen.getByRole('status')).toHaveTextContent('Set up Push notification before you can send')
    expect(screen.getByRole('button', { name: 'Go to setup' })).toBeInTheDocument()
    expect(sendButton('Send now')).toBeDisabled()
    expect(footer()).toHaveTextContent('Set up Push notification before you can send')
  })

  it('«Go to setup» takes the focus to the Message section, where the editor shows its gate', async () => {
    mockState.configured = false
    const { user } = setup()
    await pickChannel(user)
    await user.click(screen.getByRole('button', { name: 'Go to setup' }))
    expect(screen.getByRole('heading', { name: 'Message' })).toHaveFocus()
    expect(screen.getAllByTestId(/^editor-/)).toHaveLength(1)
  })

  it('shows no warning while the channel is set up, nor before a channel is chosen', async () => {
    const { user } = setup()
    expect(screen.queryByRole('button', { name: 'Go to setup' })).not.toBeInTheDocument()
    await pickChannel(user)
    expect(screen.queryByRole('button', { name: 'Go to setup' })).not.toBeInTheDocument()
  })

  it('does not warn while the settings of the channel are still loading', async () => {
    mockState.configured = false
    const { user } = setup({ categoryList: { loading: true, categories: [], error: null } })
    await pickChannel(user)
    expect(screen.queryByRole('button', { name: 'Go to setup' })).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the one button · says what it does and why it waits (M-CA2, M-CA9)', () => {
  it('is «Create campaign», disabled, with the first thing that is missing as its reason, in a fresh form', () => {
    setup()
    const button = sendButton('Create campaign')
    expect(button).toBeDisabled()
    expect(footer()).toHaveTextContent('Add a name')
    const reason = document.getElementById(button.getAttribute('aria-describedby'))
    expect(reason).toHaveTextContent('Add a name')
  })

  it('M-CA2: a form with only a name sends nothing and cannot be sent', async () => {
    const { user, addCampaign } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Only a name')
    expect(sendButton('Create campaign')).toBeDisabled()
    await user.click(sendButton('Create campaign'))
    expect(addCampaign).not.toHaveBeenCalled()
  })

  it('names what is missing, one at a time, in the order of the form', async () => {
    const { user } = setup()
    expect(footer()).toHaveTextContent('Add a name')
    await writeName(user)
    expect(footer()).toHaveTextContent('Choose a channel')
    await pickChannel(user)
    expect(footer()).toHaveTextContent('Choose an audience')
    await pickAudience(user, 'Fixed')
    expect(footer()).toHaveTextContent('Add a title')
    await user.type(screen.getByLabelText('Editor title'), 'Hello')
    expect(footer()).toHaveTextContent('Write the message')
    await user.type(screen.getByLabelText('Editor body'), 'World')
    expect(footer()).toHaveTextContent('Add at least one rule')
    expect(sendButton('Send now')).toBeDisabled()
    await addCountRule(user)
    expect(sendButton('Send now')).toBeEnabled()
    expect(footer()).not.toHaveTextContent('Add at least one rule')
  })

  it('is «Send now» for fixed + ASAP, «Schedule campaign» for fixed + later, «Create campaign» for dynamic', async () => {
    const { user } = setup()
    await readyFixed(user)
    expect(sendButton('Send now')).toBeEnabled()
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    expect(sendButton('Schedule campaign')).toBeDisabled()
    await pickAudience(user, 'Dynamic')
    expect(sendButton('Create campaign')).toBeDisabled()
    expect(footer()).toHaveTextContent('Choose an end date')
    await pickEndDate(user)
    expect(sendButton('Create campaign')).toBeEnabled()
  })

  it('requires the name: the API refuses a campaign without one', async () => {
    const { user, addCampaign } = setup()
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    expect(sendButton('Send now')).toBeDisabled()
    expect(footer()).toHaveTextContent('Add a name')
    await user.click(sendButton('Send now'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(addCampaign).not.toHaveBeenCalled()
    await writeName(user)
    expect(sendButton('Send now')).toBeEnabled()
  })

  it('requires a rule: the API refuses a campaign without one', async () => {
    const { user, addCampaign } = setup()
    await writeName(user)
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Fixed')
    expect(sendButton('Send now')).toBeDisabled()
    expect(footer()).toHaveTextContent('Add at least one rule')
    await user.click(sendButton('Send now'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(addCampaign).not.toHaveBeenCalled()
  })

  it('requires an end date of a dynamic campaign, and not of a fixed one', async () => {
    const { user } = setup()
    await readyFixed(user)
    expect(sendButton('Send now')).toBeEnabled()
    await pickAudience(user, 'Dynamic')
    expect(sendButton('Create campaign')).toBeDisabled()
    expect(footer()).toHaveTextContent('Choose an end date')
  })

  it('is busy while the controller is saving, and ignores a click', async () => {
    const { user, addCampaign } = setup({ formLoading: true })
    await readyFixed(user)
    const button = sendButton('Send now')
    expect(button).toHaveAttribute('aria-busy', 'true')
    await user.click(button)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(addCampaign).not.toHaveBeenCalled()
  })

  it('«Cancel» asks the host to close, and sends nothing', async () => {
    const { user, onCancel, addCampaign } = setup()
    await user.click(within(footer()).getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(addCampaign).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('how the footer reaches RecordPanel · a render prop', () => {
  it('without a render prop the body and the footer are drawn one after the other', () => {
    const { container } = setup()
    expect(container.querySelector('.odc-campaign-form')).not.toBeNull()
    expect(footer()).not.toBeNull()
    expect(container.contains(footer())).toBe(true)
  })

  // redesign CA-R2 (P1): `.odc-campaign-foot` is the pagination foot of the table (campaigns-table.css); the form's footer must not carry it,
  // or it inherits the table's padding and its end alignment
  it('P1: the footer of the form does not carry the class of the table\'s pagination foot', () => {
    const { container } = setup()
    expect(footer()).toHaveClass('odc-campaign-form-foot')
    expect(footer()).not.toHaveClass('odc-campaign-foot')
    expect(container.querySelector('.odc-campaign-foot')).toBeNull()
    expect(footer().querySelector('.odc-campaign-form-foot-reason')).not.toBeNull()
    expect(within(footer()).getAllByRole('button').map(button => button.textContent)).toEqual(['Cancel', 'Create campaign'])
  })

  it('with a render prop (children as a function) hands over { body, footer, dirty } and draws nothing else', async () => {
    const seen = []
    const { user, container } = setup({
      children: ({ body, footer: foot, dirty }) => {
        seen.push(dirty)
        return (
          <div>
            <div data-testid='host-body'>{body}</div>
            <div data-testid='host-foot'>{foot}</div>
          </div>
        )
      }
    })
    const hostBody = screen.getByTestId('host-body')
    const hostFoot = screen.getByTestId('host-foot')
    expect(within(hostBody).getByRole('heading', { name: 'Message' })).toBeInTheDocument()
    expect(within(hostBody).queryByRole('button', { name: 'Create campaign' })).not.toBeInTheDocument()
    expect(within(hostFoot).getByRole('button', { name: 'Create campaign' })).toBeInTheDocument()
    expect(within(hostFoot).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(container.querySelectorAll('.odc-campaign-form-foot')).toHaveLength(1)
    expect(seen[0]).toBe(false)
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'a')
    expect(seen[seen.length - 1]).toBe(true)
  })

  it('keeps its dialogs with the body, so a host that only places the footer still gets the confirmation', async () => {
    const { user } = setup({
      children: ({ body, footer: foot }) => (
        <div>
          <div data-testid='host-body'>{body}</div>
          <div data-testid='host-foot'>{foot}</div>
        </div>
      )
    })
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    expect(await confirmDialog()).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('fixed + ASAP · the confirmation cannot be skipped (decision 25, C8, M-CA1)', () => {
  it('«Send now» does NOT call handleAddCampaign: it opens the confirmation', async () => {
    const { user, addCampaign } = setup()
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(dialog).toBeInTheDocument()
    expect(addCampaign).not.toHaveBeenCalled()
  })

  it('the focus starts on Cancel, by the contract of ConfirmDialog', async () => {
    const { user } = setup()
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus())
  })

  it('Cancel sends nothing, closes the dialog and leaves the form as typed', async () => {
    const { user, addCampaign } = setup()
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(addCampaign).not.toHaveBeenCalled()
    expect(sendButton('Send now')).toBeEnabled()
    expect(screen.getByLabelText('Editor title')).toHaveValue('Hello')
  })

  it('Escape and the close button send nothing either', async () => {
    const { user, addCampaign } = setup()
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await confirmDialog()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(addCampaign).not.toHaveBeenCalled()
  })

  it('the confirm button sends once, with the overrides of fixed + ASAP, and the body has no end date', async () => {
    const { user, addCampaign } = setup()
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(addCampaign).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: /^Send / }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    const [overrides, body] = addCampaign.mock.calls[0]
    expect(overrides).toEqual({ end_at: undefined, enabled: true, scheduled_at: undefined, status: 'pending' })
    expect(body).toMatchObject({ enabled: true, status: 'pending', audience_type: 'fixed', contact_type: 'notification' })
    expect(body).not.toHaveProperty('end_at')
    expect(body).not.toHaveProperty('scheduled_at')
    expect(body.contact_data).toEqual({ title: 'Hello', body: 'World' })
  })

  it('a second click on the confirm button cannot send twice', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockImplementation(() => new Promise(() => {})) // never answers
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    const confirm = within(dialog).getByRole('button', { name: /^Send / })
    await user.click(confirm)
    await user.click(confirm)
    expect(addCampaign).toHaveBeenCalledTimes(1)
  })

  it('names the campaign in the title', async () => {
    const { user } = setup()
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    expect(await screen.findByRole('alertdialog', { name: 'Send "Spring offer" now?' })).toBeInTheDocument()
  })

  it('with a fresh count the text and the button say how many customers, the figure in an odc-figure', async () => {
    mockState.total = 12
    const { user } = setup()
    await writeName(user)
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(screen.getByText(/Reaches/)).toHaveTextContent('Reaches 12 customers'))
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(dialog).toHaveTextContent('This sends a push notification to 12 customers who match the rules. It can\'t be undone.')
    expect(within(dialog).getByRole('button', { name: 'Send to 12 customers' })).toBeInTheDocument()
    expect(dialog.querySelector('.odc-figure')).not.toBeNull()
  })

  it('says «1 customer» for one', async () => {
    mockState.total = 1
    const { user } = setup()
    await writeName(user)
    await pickChannel(user, 'Email')
    await writeMessage(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(screen.getByText(/Reaches/)).toHaveTextContent('Reaches 1 customer'))
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(dialog).toHaveTextContent('This sends an email to 1 customer who matches the rules. It can\'t be undone.')
    expect(within(dialog).getByRole('button', { name: 'Send to 1 customer' })).toBeInTheDocument()
  })

  it('with rules but without a count (the count failed) the text has no figure: «every customer who matches the rules»', async () => {
    mockState.audienceError = ['Something failed']
    const { user } = setup()
    await readyFixed(user)
    await waitFor(() => expect(screen.getByText(/Couldn't count/)).toBeInTheDocument())
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(dialog).toHaveTextContent('This sends a push notification to every customer who matches the rules. It can\'t be undone.')
    expect(within(dialog).getByRole('button', { name: 'Send push notification' })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('CampaignSendConfirm · the dialog by itself', async () => {
  const dialogProps = (patch = {}) => ({ open: true, name: 'Spring offer', channel: 'notification', count: 12, busy: false, onConfirm: vi.fn(), onCancel: vi.fn(), ...patch })

  it.each([
    ['notification', 12, 'This sends a push notification to 12 customers who match the rules. It can\'t be undone.', 'Send to 12 customers'],
    ['email', 12, 'This sends an email to 12 customers who match the rules. It can\'t be undone.', 'Send to 12 customers'],
    ['sms', 12, 'This sends a text message to 12 customers who match the rules. It can\'t be undone.', 'Send to 12 customers'],
    ['notification', 1, 'This sends a push notification to 1 customer who matches the rules. It can\'t be undone.', 'Send to 1 customer'],
    ['email', 1, 'This sends an email to 1 customer who matches the rules. It can\'t be undone.', 'Send to 1 customer'],
    ['sms', 1, 'This sends a text message to 1 customer who matches the rules. It can\'t be undone.', 'Send to 1 customer'],
    ['notification', 0, 'This sends a push notification to 0 customers who match the rules. It can\'t be undone.', 'Send to 0 customers']
  ])('%s with %s: the consequence names the channel and the count', async (channel, count, text, confirm) => {
    render(<CampaignSendConfirm {...dialogProps({ channel, count })} />)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(text)
    expect(within(dialog).getByRole('button', { name: confirm })).toBeInTheDocument()
  })

  it.each([
    ['notification', 'This sends a push notification to every customer who matches the rules. It can\'t be undone.', 'Send push notification'],
    ['email', 'This sends an email to every customer who matches the rules. It can\'t be undone.', 'Send email'],
    ['sms', 'This sends a text message to every customer who matches the rules. It can\'t be undone.', 'Send text message']
  ])('%s without a count: no figure', async (channel, text, confirm) => {
    render(<CampaignSendConfirm {...dialogProps({ channel, count: null })} />)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(text)
    expect(within(dialog).getByRole('button', { name: confirm })).toBeInTheDocument()
    expect(dialog.querySelector('.odc-figure')).toBeNull()
  })

  it.each([[undefined], [NaN], [-1], ['12']])('treats %j as no count', async (count) => {
    render(<CampaignSendConfirm {...dialogProps({ count })} />)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('to every customer who matches the rules')
  })

  // redesign CA-R2 (M1): `hasRules` is opt-in; without the prop the dialog behaves as before (it assumes rules)
  it('M1: without the hasRules prop the text is the one with rules (the default pins today\'s behavior)', async () => {
    render(<CampaignSendConfirm {...dialogProps({ count: null })} />)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('to every customer who matches the rules')
  })

  it.each([
    ['notification', 'This campaign has no rules: it sends a push notification to all your customers. It can\'t be undone.', 'Send push notification'],
    ['email', 'This campaign has no rules: it sends an email to all your customers. It can\'t be undone.', 'Send email'],
    ['sms', 'This campaign has no rules: it sends a text message to all your customers. It can\'t be undone.', 'Send text message'],
    ['whatsapp', 'This campaign has no rules: it sends the campaign to all your customers. It can\'t be undone.', 'Send campaign']
  ])('M1: %s without rules says so and names no count and no rules to match', async (channel, text, confirm) => {
    // a number is given on purpose: with no rules the dialog never shows one
    render(<CampaignSendConfirm {...dialogProps({ channel, count: 12, hasRules: false })} />)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(text)
    expect(dialog).not.toHaveTextContent(/match(es)? the rules/)
    expect(within(dialog).getByRole('button', { name: confirm })).toBeInTheDocument()
    expect(dialog.querySelector('.odc-figure')).toBeNull()
  })

  it('M1: the words without rules come from the catalog of the project', async () => {
    mockState.catalog = { CAMPAIGNS_SEND_BODY_EMAIL_NO_RULES: 'Sin reglas: va a todos.' }
    render(<CampaignSendConfirm {...dialogProps({ channel: 'email', count: null, hasRules: false })} />)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Sin reglas: va a todos.')
  })

  it('does not break on a channel it does not know: it says «campaign»', async () => {
    render(<CampaignSendConfirm {...dialogProps({ channel: 'whatsapp', count: null })} />)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('This sends the campaign to every customer who matches the rules. It can\'t be undone.')
    expect(within(dialog).getByRole('button', { name: 'Send campaign' })).toBeInTheDocument()
  })

  it('names the campaign in the title, or says «this campaign» when it has no name', async () => {
    const { unmount } = render(<CampaignSendConfirm {...dialogProps({ name: 'Spring offer' })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Send "Spring offer" now?' })).toBeInTheDocument()
    unmount()
    render(<CampaignSendConfirm {...dialogProps({ name: '   ' })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Send this campaign now?' })).toBeInTheDocument()
  })

  it('starts on Cancel and reports cancel and confirm once each', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(<CampaignSendConfirm {...dialogProps({ onConfirm, onCancel })} />)
    const dialog = await screen.findByRole('alertdialog')
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus())
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Send to 12 customers' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('while it sends (busy) neither button answers', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(<CampaignSendConfirm {...dialogProps({ onConfirm, onCancel, busy: true })} />)
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await user.click(within(dialog).getByRole('button', { name: 'Send to 12 customers' }))
    expect(onCancel).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('is nothing while closed', async () => {
    render(<CampaignSendConfirm {...dialogProps({ open: false })} />)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('takes its words from the catalog of the project when it has them', async () => {
    mockState.catalog = { CAMPAIGNS_SEND_TITLE_UNNAMED: 'Enviar esta campaña ahora?' }
    render(<CampaignSendConfirm {...dialogProps({ name: '' })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Enviar esta campaña ahora?' })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the reach line · a count is shown only while it is fresh (auditor #3)', () => {
  const line = () => document.querySelector('.odc-campaign-reach')

  it('says nothing before the first count', async () => {
    const { user } = setup()
    expect(line()).toBeNull()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    expect(line()).toBeNull()
    expect(screen.queryByText(/Reaches|Count not available|Couldn't count/)).not.toBeInTheDocument()
  })

  it('does not paint the bogus error the controller leaves in add mode before any count was requested', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    act(() => api.current.setAudienceState({ loading: false, audience: 0, error: 'conditions is not iterable' }))
    expect(screen.queryByText(/Couldn't count/)).not.toBeInTheDocument()
  })

  it('shows a skeleton while it counts, then «Reaches N customers» with the figure in an odc-figure', async () => {
    const { user, api } = setup()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(line()).toHaveTextContent('Reaches 12 customers'))
    act(() => api.current.setAudienceState({ loading: true, audience: 0, error: null }))
    expect(line()).toHaveAttribute('aria-busy', 'true')
    expect(line().querySelector('.odc-skeleton')).not.toBeNull()
    expect(screen.queryByText(/Reaches/)).not.toBeInTheDocument()
  })

  it('«Reaches N customers» after the count, and «Count not available» once the channel changes (stale)', async () => {
    const { user } = setup()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(line()).toHaveTextContent('Reaches 12 customers'))
    expect(line().querySelector('.odc-figure')).toHaveTextContent('12')
    await pickChannel(user, 'SMS')
    expect(line()).toHaveTextContent('Count not available')
    expect(line()).not.toHaveTextContent('12')
  })

  it('a stale count is not a number anywhere: not in the line and not in the confirmation', async () => {
    const { user } = setup()
    await writeName(user)
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(line()).toHaveTextContent('Reaches 12 customers'))
    await pickChannel(user, 'SMS')
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(dialog).not.toHaveTextContent('12')
    expect(dialog).toHaveTextContent('This sends a text message to every customer who matches the rules.')
  })

  it('becomes fresh again when the rules change and are counted again', async () => {
    const { user } = setup()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(line()).toHaveTextContent('Reaches 12 customers'))
    await pickChannel(user, 'SMS')
    expect(line()).toHaveTextContent('Count not available')
    mockState.total = 5
    await user.click(screen.getByRole('button', { name: /^Orders/ }))
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    await user.clear(within(editor).getByRole('textbox', { name: 'Value' }))
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '4')
    await waitFor(() => expect(line()).toHaveTextContent('Reaches 5 customers'))
  })

  it('says «Couldn\'t count the audience» when the count failed', async () => {
    mockState.audienceError = ['Something failed']
    const { user } = setup()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await waitFor(() => expect(line()).toHaveTextContent('Couldn\'t count the audience'))
    expect(line()).not.toHaveTextContent('Reaches')
  })

  it('does not count an unfinished rule: the controller gets only the finished ones, so no request is made for a half rule', async () => {
    const { user, api } = setup()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Orders' }))
    expect(api.current.formState.changes.conditions).toEqual([])
    expect(api.current.audienceState.loading).toBe(false)
    expect(line()).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
// «Add filter» → Orders: the editor of the new chip opens by itself; the default operator is «At least»
const addCountRule = async (user, value = '3') => {
  await user.click(screen.getByRole('button', { name: 'Add filter' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Orders' }))
  const editor = await screen.findByRole('dialog', { name: 'Orders' })
  await user.type(within(editor).getByRole('textbox', { name: 'Value' }), value)
  await user.click(within(editor).getByRole('button', { name: 'Done' }))
}

// redesign D-6 (owner, 2026-10-19): fixed + later stays unconfirmed, as main; a dynamic campaign that is Active asks first
describe('fixed + later (no confirmation) and dynamic (asks only when Active)', () => {
  it('fixed + later sends the scheduled date with the chosen time, status «scheduled», and no end date', async () => {
    const { user, addCampaign } = setup()
    await readyFixed(user)
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time' }), '09:30')
    expect(sendButton('Schedule campaign')).toBeEnabled()
    await user.click(sendButton('Schedule campaign'))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    const [overrides, body] = addCampaign.mock.calls[0]
    expect(overrides).toEqual({ end_at: undefined, enabled: true, scheduled_at: `${FAR} 09:30:00`, status: 'scheduled' })
    expect(body).toMatchObject({ scheduled_at: `${FAR} 09:30:00`, status: 'scheduled', enabled: true })
    expect(body).not.toHaveProperty('end_at')
  })

  it('dynamic + Active asks first, writes nothing until confirmed, then sends enabled, the end date and no scheduled date', async () => {
    const { user, addCampaign } = setup()
    await readyDynamic(user)
    await user.click(sendButton('Create campaign'))
    const dialog = await createDialog()
    expect(addCampaign).not.toHaveBeenCalled()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()) // initial focus is on Cancel
    await user.click(within(dialog).getByRole('button', { name: 'Create and activate' }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    const [overrides, body] = addCampaign.mock.calls[0]
    expect(overrides).toEqual({ scheduled_at: undefined, status: 'pending', end_at: `${FAR} 09:00:00`, enabled: true })
    expect(body).toMatchObject({ enabled: true, status: 'pending', audience_type: 'dynamic', end_at: `${FAR} 09:00:00` })
    expect(body).not.toHaveProperty('scheduled_at')
  })

  it('the confirmation of a dynamic + Active campaign names it and says what happens', async () => {
    const { user } = setup()
    await readyDynamic(user, 'Win-back')
    await user.click(sendButton('Create campaign'))
    const dialog = await screen.findByRole('alertdialog', { name: 'Create "Win-back" and start sending?' })
    expect(dialog).toHaveTextContent('It starts sending to the customers who match its rules. Sent messages can\'t be undone.')
    expect(within(dialog).getByRole('button', { name: 'Create and activate' })).toBeInTheDocument()
  })

  it('Cancel (or Close) on the confirmation writes nothing and leaves the form and the Active switch as they were', async () => {
    const { user, addCampaign, api, onCancel } = setup()
    await readyDynamic(user, 'Spring')
    await user.click(sendButton('Create campaign'))
    await user.click(within(await createDialog()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await user.click(sendButton('Create campaign'))
    await user.click(within(await createDialog()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(addCampaign).not.toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Spring')
    expect(screen.getByLabelText('Editor title')).toHaveValue('Hello')
    expect(screen.getByRole('switch', { name: 'Active' })).toHaveAttribute('aria-checked', 'true')
    expect(api.current.formState.changes.enabled).toBe(true)
    expect(sendButton('Create campaign')).toBeEnabled()
  })

  it('a second click on «Create and activate» cannot create twice', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockImplementation(() => new Promise(() => {})) // never answers
    await readyDynamic(user)
    await user.click(sendButton('Create campaign'))
    const confirm = within(await createDialog()).getByRole('button', { name: 'Create and activate' })
    await user.click(confirm)
    await user.click(confirm)
    expect(addCampaign).toHaveBeenCalledTimes(1)
  })

  it('dynamic switched off sends enabled: false; with an end date it sends it in the format of the API', async () => {
    const { user, addCampaign } = setup()
    await writeName(user)
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Dynamic')
    await addCountRule(user)
    await user.click(screen.getByRole('switch', { name: 'Active' }))
    await user.click(screen.getByRole('combobox', { name: /^End date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time' }), '18:00')
    await user.click(sendButton('Create campaign'))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument() // redesign D-6: Active off sends nothing, so no dialog
    const [overrides] = addCampaign.mock.calls[0]
    expect(overrides).toEqual({ scheduled_at: undefined, status: 'pending', end_at: `${FAR} 18:00:00`, enabled: false })
  })

  it('a fixed campaign that was scheduled and then turned dynamic sends no scheduled date (M-CA13)', async () => {
    const { user, addCampaign, api } = setup()
    await readyFixed(user)
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    expect(api.current.formState.changes.scheduled_at).toBe(`${FAR} 09:00:00`)
    await pickAudience(user, 'Dynamic')
    await pickEndDate(user)
    await user.click(sendButton('Create campaign'))
    await confirmCreate(user)
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    const [, body] = addCampaign.mock.calls[0]
    expect(body).not.toHaveProperty('scheduled_at')
    expect(body.status).toBe('pending')
  })

  it('asks for the date of a scheduled fixed campaign by name', async () => {
    const { user } = setup()
    await readyFixed(user)
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    expect(sendButton('Schedule campaign')).toBeDisabled()
    expect(footer()).toHaveTextContent('Scheduled date is required')
  })
})

describe('the error of the POST · M-CA6', () => {
  it('opens an alert dialog with the error, keeps everything as typed, and does not close the form', async () => {
    const { user, addCampaign, onCancel } = setup()
    addCampaign.mockResolvedValue({ ok: false, error: ['Invalid audience'] })
    await readyDynamic(user, 'Spring')
    await user.click(sendButton('Create campaign'))
    await confirmCreate(user)
    const alert = await screen.findByRole('alertdialog', { name: 'Campaign' })
    expect(alert).toHaveTextContent('Invalid audience')
    await user.click(within(alert).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Spring')
    expect(screen.getByLabelText('Editor title')).toHaveValue('Hello')
    expect(sendButton('Create campaign')).toBeEnabled()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('after a failed confirmed send the confirmation is gone and the error is shown', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValue({ ok: false, error: 'Something failed' })
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    await user.click(within(dialog).getByRole('button', { name: /^Send / }))
    const alert = await screen.findByRole('alertdialog', { name: 'Campaign' })
    expect(alert).toHaveTextContent('Something failed')
    expect(screen.queryByRole('alertdialog', { name: /^Send / })).not.toBeInTheDocument()
  })

  it('says something even when the API sent nothing', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValue({ ok: false, error: null })
    await readyDynamic(user)
    await user.click(sendButton('Create campaign'))
    await confirmCreate(user)
    const alert = await screen.findByRole('alertdialog', { name: 'Campaign' })
    expect(alert).toHaveTextContent('The campaign could not be created.')
  })
})

describe('onDirtyChange · as soon as any field has a value', () => {
  it('starts false and turns true on the first typed value', async () => {
    const { user, onDirtyChange } = setup()
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)
    expect(onDirtyChange).not.toHaveBeenCalledWith(true)
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'a')
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
  })

  it('a message typed in the editor makes it dirty too, and so does a rule', async () => {
    const { user, onDirtyChange } = setup()
    await pickChannel(user)
    expect(onDirtyChange).not.toHaveBeenCalledWith(true)
    await user.type(screen.getByLabelText('Editor title'), 'a')
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
  })

  it('choosing a channel or an audience alone is not typing', async () => {
    const { user, onDirtyChange } = setup()
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    expect(onDirtyChange).not.toHaveBeenCalledWith(true)
  })
})

describe('the translations · the words come from t()', () => {
  it('reads the button and the reasons from the catalog of the project', async () => {
    mockState.catalog = { CAMPAIGNS_ACTION_CREATE: 'Crear campaña', CAMPAIGNS_MISSING_NAME: 'Agrega un nombre' }
    setup()
    expect(screen.getByRole('button', { name: 'Crear campaña' })).toBeDisabled()
    expect(footer()).toHaveTextContent('Agrega un nombre')
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('CampaignDelivery · inside the form', () => {
  it('fixed: ASAP is chosen by default and has no clock time in its label (M-CA7)', async () => {
    const { user } = setup()
    await pickAudience(user, 'Fixed')
    const asap = screen.getByRole('radio', { name: 'As soon as possible' })
    expect(asap).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Schedule for later' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByRole('combobox', { name: 'Time' })).not.toBeInTheDocument()
  })

  // redesign (row 39, campaign P-4, D-52): 09:00 is proposed; main sent 00:00 without showing it
  it('Schedule shows the date and the time, with 09:00 as the default time', async () => {
    const { user } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    expect(screen.getByRole('combobox', { name: /^Date/ })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Time' })).toHaveValue('09:00')
  })

  it('the time is chosen in steps of 30 minutes, 24 hours by default', async () => {
    const { user } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    const options = within(screen.getByRole('combobox', { name: 'Time' })).getAllByRole('option')
    expect(options).toHaveLength(48)
    expect(options[0]).toHaveTextContent('00:00')
    expect(options[1]).toHaveTextContent('00:30')
    expect(options[47]).toHaveTextContent('23:30')
  })

  it('the time is in 12 hours when the project says hh:mm', async () => {
    mockState.configs = { dates_general_format: { value: 'DD/MM/YYYY hh:mm a' }, general_hour_format: { value: 'hh:mm a' } }
    const { user } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    const select = screen.getByRole('combobox', { name: 'Time' })
    const options = within(select).getAllByRole('option')
    expect(options[0]).toHaveTextContent('12:00 AM')
    expect(options[19]).toHaveTextContent('9:30 AM')
    expect(options[19]).toHaveAttribute('value', '09:30')
    expect(options[47]).toHaveTextContent('11:30 PM')
    await user.selectOptions(select, '09:30')
    expect(select).toHaveValue('09:30')
  })

  it('the scheduled value is the day and the chosen time, as the API takes it, and the status becomes «scheduled»', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time' }), '13:30')
    expect(api.current.formState.changes.scheduled_at).toBeUndefined() // no day yet: the time waits in the form
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    expect(api.current.formState.changes.scheduled_at).toBe(`${FAR} 13:30:00`)
    expect(api.current.formState.changes.status).toBe('scheduled')
    // changing the time after the day rewrites the value
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time' }), '08:00')
    expect(api.current.formState.changes.scheduled_at).toBe(`${FAR} 08:00:00`)
    // the day is shown in the project format, never ISO
    expect(screen.getByRole('combobox', { name: /^Date/ })).toHaveTextContent(FAR_TYPED)
    expect(screen.getByRole('combobox', { name: /^Date/ }).textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/)
  })

  it('back to ASAP clears the scheduled date and goes back to «pending»', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    expect(api.current.formState.changes.status).toBe('scheduled')
    await user.click(screen.getByRole('radio', { name: 'As soon as possible' }))
    expect(api.current.formState.changes.scheduled_at).toBeNull()
    expect(api.current.formState.changes.status).toBe('pending')
  })

  it('the first day to schedule is tomorrow: today is refused', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), dayjs().format('DDMMYYYY'))
    expect(await within(picker).findByRole('alert')).toHaveTextContent('That date is not available.')
    expect(api.current.formState.changes.scheduled_at).toBeUndefined()
  })

  it('tomorrow is accepted', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), dayjs().add(1, 'day').format('DDMMYYYY'))
    expect(api.current.formState.changes.scheduled_at).toBe(`${dayjs().add(1, 'day').format('YYYY-MM-DD')} 09:00:00`)
  })

  it('M-CA12: the choice «Schedule» survives a change of channel (it lives in the form, not in the section)', async () => {
    const { user } = setup()
    await pickChannel(user, 'Email')
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await pickChannel(user, 'SMS')
    expect(screen.getByRole('radio', { name: 'Schedule for later' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('combobox', { name: 'Time' })).toBeInTheDocument()
  })

  it('M-CA12: it survives a trip through the dynamic audience and back', async () => {
    const { user } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time' }), '10:00')
    await pickAudience(user, 'Dynamic')
    await pickAudience(user, 'Fixed')
    expect(screen.getByRole('radio', { name: 'Schedule for later' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('combobox', { name: 'Time' })).toHaveValue('10:00')
  })

  it('dynamic: «Active» is on by default, there is an end date, and no ASAP / Schedule choice', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Dynamic')
    expect(screen.getByRole('switch', { name: 'Active' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('radio', { name: 'As soon as possible' })).not.toBeInTheDocument()
    const end = screen.getByRole('combobox', { name: /^End date/ })
    expect(end).toBeInTheDocument()
    expect(screen.getByText('The campaign stops sending on this date.')).toBeInTheDocument()
    expect(screen.queryByText(/Optional/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Active' }))
    expect(api.current.formState.changes.enabled).toBe(false)
    expect(screen.getByRole('switch', { name: 'Active' })).toHaveAttribute('aria-checked', 'false')
  })

  it('dynamic: the end date may be today, and a «Clear» on the picker removes it', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Dynamic')
    await user.click(screen.getByRole('combobox', { name: /^End date/ }))
    let picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${dayjs().format('DDMMYYYY')}{Enter}`)
    expect(api.current.formState.changes.end_at).toBe(`${dayjs().format('YYYY-MM-DD')} 09:00:00`)
    await user.click(screen.getByRole('combobox', { name: /^End date/ }))
    picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.click(within(picker).getByRole('button', { name: 'Clear' }))
    expect(api.current.formState.changes.end_at).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the rules in the form · the controller gets only the finished ones', () => {
  it('an unfinished rule blocks the button with its name; finishing it sends the rule', async () => {
    const { user, api, addCampaign } = setup()
    await writeName(user)
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Orders' }))
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    expect(sendButton('Send now')).toBeDisabled()
    expect(footer()).toHaveTextContent('Finish the rule "Orders"')
    expect(api.current.formState.changes.conditions).toEqual([])
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '3')
    expect(api.current.formState.changes.conditions).toEqual([{ type: 'orders_count', condition: '>=', value: 3 }])
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    expect(sendButton('Send now')).toBeEnabled()
    await user.click(sendButton('Send now'))
    const dialog = await confirmDialog()
    expect(addCampaign).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: /^Send / }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    expect(addCampaign.mock.calls[0][1].conditions).toEqual([{ type: 'orders_count', condition: '>=', value: 3 }])
  })

  it('a rule counts as a value: the form becomes dirty', async () => {
    const { user, onDirtyChange } = setup()
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Orders' }))
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
// An audience that reaches nobody: a fixed one cannot be sent (there is nobody to send it to), a dynamic one can (people match later)
describe('reach 0 · fixed is blocked with a reason, dynamic is allowed', () => {
  const reach = () => document.querySelector('.odc-campaign-reach')

  it('fixed: «Reaches 0 customers», the button waits with «No customers match these rules», and nothing is sent', async () => {
    mockState.total = 0
    const { user, addCampaign } = setup()
    await readyFixed(user)
    await waitFor(() => expect(reach()).toHaveTextContent('Reaches 0 customers'))
    expect(sendButton('Send now')).toBeDisabled()
    expect(footer()).toHaveTextContent('No customers match these rules')
    expect(screen.getByRole('status', { name: '' })).toBeDefined()
    expect(screen.getByText('No customers match these rules. Change a filter to reach someone.')).toBeInTheDocument()
    await user.click(sendButton('Send now'))
    expect(addCampaign).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('fixed + later and the other buttons wait the same way: there is no way to force it', async () => {
    mockState.total = 0
    const { user } = setup()
    await readyFixed(user)
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await waitFor(() => expect(reach()).toHaveTextContent('Reaches 0 customers'))
    expect(sendButton('Schedule campaign')).toBeDisabled()
    expect(footer()).toHaveTextContent('Scheduled date is required')
  })

  it('it becomes sendable again as soon as the rules reach someone', async () => {
    mockState.total = 0
    const { user } = setup()
    await readyFixed(user)
    await waitFor(() => expect(sendButton('Send now')).toBeDisabled())
    mockState.total = 4
    await user.click(screen.getByRole('button', { name: /^Orders/ }))
    const editor = await screen.findByRole('dialog', { name: 'Orders' })
    await user.clear(within(editor).getByRole('textbox', { name: 'Value' }))
    await user.type(within(editor).getByRole('textbox', { name: 'Value' }), '1')
    await waitFor(() => expect(reach()).toHaveTextContent('Reaches 4 customers'))
    expect(sendButton('Send now')).toBeEnabled()
  })

  it('dynamic: an audience that is empty now is allowed (customers who match later receive it), and it says so', async () => {
    mockState.total = 0
    const { user } = setup()
    await readyDynamic(user)
    await waitFor(() => expect(reach()).toHaveTextContent('Reaches 0 customers'))
    expect(sendButton('Create campaign')).toBeEnabled()
    expect(screen.getByText('No customers match yet. Customers who match later will receive it.')).toBeInTheDocument()
  })

  it('a count that is not fresh (the channel changed) does not block: the API has the last word', async () => {
    mockState.total = 0
    const { user } = setup()
    await readyFixed(user)
    await waitFor(() => expect(sendButton('Send now')).toBeDisabled())
    await pickChannel(user, 'SMS')
    expect(reach()).toHaveTextContent('Count not available')
    expect(sendButton('Send now')).toBeEnabled()
  })

  it('«audience_empty» from the API goes to the audience section, as the API wrote it, with no dialog and no way to force', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce({ ok: false, error: ['No customers match this audience.'], error_codes: ['marketing_campaign.audience_empty'] })
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    const audience = screen.getByRole('heading', { name: 'Audience' }).closest('section')
    expect(await within(audience).findByText('No customers match this audience.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(addCampaign).toHaveBeenCalledTimes(1)
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
// More than 10,000: the API asks again with `force`. There is NO cap: confirming sends to ALL of them, and the dialog says so.
describe('«audience_too_long» · one confirmation with the real number, then the same request with force', () => {
  const tooLong = { ok: false, error: ['This audience is too long.'], error_codes: ['marketing_campaign.audience_too_long'] }
  const forceDialog = (name) => screen.findByRole('alertdialog', { name })

  it('Send now: the confirmation is REPLACED by the dialog of the large audience (never both), and «Send anyway» resends with force: true', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyFixed(user)
    await waitFor(() => expect(document.querySelector('.odc-campaign-reach')).toHaveTextContent('Reaches 12,480 customers'))
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send to 12,480 customers/ }))

    const dialog = await forceDialog('Send to 12,480 customers?')
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1)
    expect(dialog).toHaveTextContent('This audience has more than 10,000 customers. The campaign will be sent to all 12,480 of them.')
    expect(dialog).toHaveTextContent('It goes out now and can\'t be undone.')
    expect(dialog.textContent).not.toMatch(/only 10,000|10,000 of/i)
    expect(dialog.querySelector('.odc-figure')).toHaveTextContent('12,480')
    expect(within(dialog).getAllByRole('button').map(button => button.textContent)).toEqual(expect.arrayContaining(['Cancel', 'Send anyway']))
    expect(addCampaign.mock.calls[0][0]).not.toHaveProperty('force')

    addCampaign.mockResolvedValueOnce({ ok: true, error: null })
    await user.click(within(dialog).getByRole('button', { name: 'Send anyway' }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(2))
    expect(addCampaign.mock.calls[1][0]).toMatchObject({ force: true, status: 'pending', enabled: true })
    expect(addCampaign.mock.calls[1][1].force).toBe(true)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('Cancel (or Escape) sends nothing more and leaves the form as typed', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    const dialog = await forceDialog(/^Send to/)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(addCampaign).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Editor title')).toHaveValue('Hello')
    expect(sendButton('Send now')).toBeEnabled()
  })

  it('when the number is not known the text says «all of them», never a made-up figure', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyFixed(user)
    await waitFor(() => expect(document.querySelector('.odc-campaign-reach')).toHaveTextContent('Reaches 12,480 customers'))
    await pickChannel(user, 'SMS') // the count is stale now
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    const dialog = await forceDialog('Send to a large audience?')
    expect(dialog).toHaveTextContent('The campaign will be sent to all of them.')
    expect(dialog.textContent).not.toMatch(/12,480/)
  })

  it('Schedule campaign (no confirmation of its own): the dialog says it goes out at the scheduled time; «Send anyway» keeps the schedule', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyFixed(user)
    await user.click(screen.getByRole('radio', { name: 'Schedule for later' }))
    await user.click(screen.getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    await user.click(sendButton('Schedule campaign'))
    const dialog = await forceDialog(/^Send to/)
    expect(dialog).toHaveTextContent('It goes out at the scheduled time and can\'t be undone.')
    addCampaign.mockResolvedValueOnce({ ok: true, error: null })
    await user.click(within(dialog).getByRole('button', { name: 'Send anyway' }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(2))
    expect(addCampaign.mock.calls[1][0]).toMatchObject({ force: true, status: 'scheduled', scheduled_at: `${FAR} 09:00:00` })
  })

  it('Create and activate (dynamic): the confirmation closes when it is answered and the dialog of the large audience takes its place', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyDynamic(user)
    await user.click(sendButton('Create campaign'))
    await confirmCreate(user)
    const dialog = await forceDialog(/^Send to/)
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1)
    expect(dialog).toHaveTextContent('It starts sending to them now, and to everyone who matches later.')
    addCampaign.mockResolvedValueOnce({ ok: true, error: null })
    await user.click(within(dialog).getByRole('button', { name: 'Send anyway' }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(2))
    expect(addCampaign.mock.calls[1][0]).toMatchObject({ force: true, enabled: true })
  })

  it('Create campaign with «Active» off asks no question first, and a large audience still gets the dialog', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyDynamic(user)
    await user.click(screen.getByRole('switch', { name: 'Active' }))
    await user.click(sendButton('Create campaign'))
    expect(await forceDialog(/^Send to/)).toBeInTheDocument()
    expect(addCampaign.mock.calls[0][0]).toMatchObject({ enabled: false })
  })

  it('a second refusal after «Send anyway» is shown, not looped on', async () => {
    mockState.total = 12480
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(tooLong)
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    const dialog = await forceDialog(/^Send to/)
    addCampaign.mockResolvedValueOnce({ ok: false, error: ['We could not save it.'], error_codes: ['marketing_campaign.register_failed'] })
    await user.click(within(dialog).getByRole('button', { name: 'Send anyway' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Campaign' })
    expect(alert).toHaveTextContent('We could not save it.')
    expect(addCampaign).toHaveBeenCalledTimes(2)
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
// The codes pick the UI; the text is the API's
describe('error_codes · each refusal goes where it belongs, with the API\'s own text', () => {
  const refuse = (error, codes) => ({ ok: false, error, error_codes: codes })

  it('name.required: next to the Name field, no dialog; it goes away when the name changes', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(refuse(['The name field is required.'], ['name.required']))
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    expect(await screen.findByText('The name field is required.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Name' }), '!')
    expect(screen.queryByText('The name field is required.')).not.toBeInTheDocument()
  })

  it('conditions.N.*: the chip of the rule N of the list that was sent is marked, and the message names it', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(refuse(['The selected conditions.0.condition is invalid.'], ['conditions.0.condition.in']))
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    expect(await screen.findByText('Orders: The selected conditions.0.condition is invalid.')).toBeInTheDocument()
    expect(document.querySelector('[data-rule-type="orders_count"][data-invalid]')).not.toBeNull()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('the code of an operator the API refuses for an id rule is matched by its prefix, not whole', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(refuse(['The operator is not valid for this type.'], ['conditions.0.condition.app\\rules\\marketingaudienceidoperator']))
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    expect(await screen.findByText('Orders: The operator is not valid for this type.')).toBeInTheDocument()
  })

  it('a refusal of the businesses goes to the Businesses row', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(refuse(['The selected businesses.0 is invalid.'], ['businesses.0.exists']))
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    const row = (await screen.findByText('The selected businesses.0 is invalid.')).closest('.odc-campaign-biz')
    expect(row).not.toBeNull()
  })

  it('a refusal of the delivery goes under Delivery', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(refuse(['The end at field is required when audience type is dynamic.'], ['end_at.required_if']))
    await readyDynamic(user)
    await user.click(sendButton('Create campaign'))
    await confirmCreate(user)
    const delivery = screen.getByRole('heading', { name: 'Delivery' }).closest('section')
    expect(await within(delivery).findByText('The end at field is required when audience type is dynamic.')).toBeInTheDocument()
  })

  it('a code that belongs to no field (a canceled campaign, a failed save) stays in the dialog, as the API wrote it', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce(refuse(['The campaign could not be saved.'], ['marketing_campaign.register_failed']))
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    const alert = await screen.findByRole('alertdialog', { name: 'Campaign' })
    expect(alert).toHaveTextContent('The campaign could not be saved.')
  })

  it('without error_codes (an older answer) everything is the dialog, as before', async () => {
    const { user, addCampaign } = setup()
    addCampaign.mockResolvedValueOnce({ ok: false, error: ['Invalid audience'] })
    await readyFixed(user)
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    expect(await screen.findByRole('alertdialog', { name: 'Campaign' })).toHaveTextContent('Invalid audience')
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the limit to businesses · closed by default, «All / Only these / All except these»', () => {
  const stub = () => vi.fn(async (kind, { search = '', pageSize = 20 } = {}) => {
    if (kind !== 'business') return { ok: true, items: [], total: 0, error: null }
    const all = [{ id: 12, name: 'Downtown' }, { id: 15, name: 'Airport' }, { id: 18, name: 'Harbor View' }]
    const items = all.filter(item => item.name.toLowerCase().includes(search.toLowerCase())).slice(0, pageSize)
    return { ok: true, items, total: pageSize === 1 ? 14 : items.length, error: null }
  })
  const bizRow = () => document.querySelector('.odc-campaign-biz')

  it('is a row «Businesses · All 14 businesses · Limit to businesses», with nothing else open', async () => {
    setup({ getAudienceOptions: stub() })
    await waitFor(() => expect(bizRow()).toHaveTextContent('All 14 businesses'))
    expect(bizRow()).toHaveTextContent('Businesses')
    expect(screen.getByRole('button', { name: 'Limit to businesses' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Only these' })).not.toBeInTheDocument()
  })

  it('without a way to count them it still says «All businesses»', () => {
    setup()
    expect(bizRow()).toHaveTextContent('All businesses')
  })

  it('«Only these»: the picked businesses travel as an array of ids, with exclude_businesses false, and the row says so', async () => {
    const getAudienceOptions = stub()
    const { user, addCampaign, api } = setup({ getAudienceOptions })
    await readyFixed(user)
    await user.click(screen.getByRole('button', { name: 'Limit to businesses' }))
    await user.click(screen.getByRole('button', { name: 'Only these' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Downtown' }))
    await user.click(screen.getByRole('checkbox', { name: 'Airport' }))
    expect(api.current.formState.changes.businesses).toEqual([12, 15])
    expect(api.current.formState.changes.exclude_businesses).toBe(false)
    expect(bizRow()).toHaveTextContent('The campaign\'s orders and revenue count only orders at these businesses.')
    await user.click(within(bizRow()).getByRole('button', { name: 'Done' }))
    expect(bizRow()).toHaveTextContent('Only Downtown and Airport')

    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    expect(addCampaign.mock.calls[0][0]).toMatchObject({ businesses: [12, 15], exclude_businesses: false })
    expect(addCampaign.mock.calls[0][1]).toMatchObject({ businesses: [12, 15], exclude_businesses: false })
  })

  it('«All except these» sends exclude_businesses true, and the sentence under the count says it', async () => {
    const { user, api } = setup({ getAudienceOptions: stub() })
    await pickChannel(user)
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await user.click(screen.getByRole('button', { name: 'Limit to businesses' }))
    await user.click(screen.getByRole('button', { name: 'All except these' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Harbor View' }))
    expect(api.current.formState.changes).toMatchObject({ businesses: [18], exclude_businesses: true })
    expect(document.querySelector('.odc-campaign-summary')).toHaveTextContent('Customers who ordered at least 3 times, at every business except Harbor View.')
  })

  it('«Only these» with nothing chosen is still every business: nothing is limited and nothing travels', async () => {
    const { user, addCampaign, api } = setup({ getAudienceOptions: stub() })
    await readyFixed(user)
    await user.click(screen.getByRole('button', { name: 'Limit to businesses' }))
    await user.click(screen.getByRole('button', { name: 'Only these' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Downtown' }))
    await user.click(screen.getByRole('button', { name: 'Remove Downtown' }))
    expect(api.current.formState.changes.businesses).toEqual([])
    await user.click(sendButton('Send now'))
    await user.click(within(await confirmDialog()).getByRole('button', { name: /^Send / }))
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    expect(addCampaign.mock.calls[0][1]).not.toHaveProperty('businesses')
    expect(addCampaign.mock.calls[0][1]).not.toHaveProperty('exclude_businesses')
  })

  it('going back to «All businesses» clears the limit', async () => {
    const { user, api } = setup({ getAudienceOptions: stub() })
    await user.click(screen.getByRole('button', { name: 'Limit to businesses' }))
    await user.click(screen.getByRole('button', { name: 'Only these' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Downtown' }))
    await user.click(screen.getByRole('button', { name: 'All businesses' }))
    expect(api.current.formState.changes).toMatchObject({ businesses: [], exclude_businesses: false })
  })

  it('searches by name through the API (the list is not filtered here)', async () => {
    const getAudienceOptions = stub()
    const { user } = setup({ getAudienceOptions })
    await user.click(screen.getByRole('button', { name: 'Limit to businesses' }))
    await user.click(screen.getByRole('button', { name: 'Only these' }))
    await screen.findByRole('checkbox', { name: 'Downtown' })
    await user.type(screen.getByRole('searchbox', { name: 'Search businesses' }), 'harb')
    await waitFor(() => expect(getAudienceOptions).toHaveBeenCalledWith('business', expect.objectContaining({ search: 'harb', page: 1 })))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Downtown' })).not.toBeInTheDocument())
    expect(screen.getByRole('checkbox', { name: 'Harbor View' })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------
describe('the audience type and its rules · dates are days for a fixed audience and a number of days for a dynamic one', () => {
  it('switching the audience takes the dates of the rules away (the operator stays) and the controller stops getting them', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign-up date' }))
    const editor = await screen.findByRole('dialog', { name: 'Sign-up date' })
    await user.click(within(editor).getByRole('combobox', { name: /^Date/ }))
    const picker = await screen.findByRole('dialog', { name: 'Select a date' })
    await user.type(within(picker).getByRole('textbox'), `${FAR_DIGITS}{Enter}`)
    expect(api.current.formState.changes.conditions).toEqual([{ type: 'user_created_at', date_condition: '>=', date: `${FAR} 00:00:00` }])
    await user.keyboard('{Escape}')

    await pickAudience(user, 'Dynamic')
    expect(api.current.formState.changes.audience_type).toBe('dynamic')
    expect(api.current.formState.changes.conditions).toEqual([])
    await user.click(screen.getByRole('button', { name: /^Sign-up date/ }))
    const again = await screen.findByRole('dialog', { name: 'Sign-up date' })
    expect(within(again).getByRole('combobox', { name: /When/ })).toHaveTextContent('In the last')
    expect(again).toHaveTextContent('Enter a number of days')
    await user.type(within(again).getByRole('textbox', { name: 'Number of days' }), '30')
    expect(api.current.formState.changes.conditions).toEqual([{ type: 'user_created_at', date_condition: '>=', days: 30 }])
  })

  it('a rule with no date (an orders count) is not touched by the switch', async () => {
    const { user, api } = setup()
    await pickAudience(user, 'Fixed')
    await addCountRule(user)
    await pickAudience(user, 'Dynamic')
    expect(api.current.formState.changes.conditions).toEqual([{ type: 'orders_count', condition: '>=', value: 3 }])
  })
})

describe('what travels · no null key, only the finished rules, as clean copies', () => {
  it('a dynamic campaign sends days and no date; the rows of the form keep what they were', async () => {
    const { user, addCampaign } = setup()
    await writeName(user)
    await pickChannel(user)
    await writeMessage(user)
    await pickAudience(user, 'Dynamic')
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Last order date' }))
    const editor = await screen.findByRole('dialog', { name: 'Last order date' })
    await user.type(within(editor).getByRole('textbox', { name: 'Number of days' }), '60')
    await user.click(within(editor).getByRole('button', { name: 'Done' }))
    await pickEndDate(user)
    await user.click(sendButton('Create campaign'))
    await confirmCreate(user)
    await waitFor(() => expect(addCampaign).toHaveBeenCalledTimes(1))
    expect(addCampaign.mock.calls[0][1].conditions).toEqual([{ type: 'user_last_order_at', date_condition: '<', days: 60 }])
  })
})
