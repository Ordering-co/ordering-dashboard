import React, { useRef, useState } from 'react'
import moment from 'moment'

import { useLanguage } from '../../../../../index'
import { getMcpDataNotice, getMcpDataNoticeLanguage } from '../../../../../components/McpTokens/notice'
import { Button, Checkbox, Dialog, InlineNotice, RadioGroup, TextField } from '../../Shared/Product'
import { McpCopyButton, useMcpErrorText } from './shared'
import {
  MCP_ENV_VAR,
  buildEnvExport,
  clampMcpExpirationDays,
  getMcpExpirationOptions
} from './utils'
import {
  CodeBlock,
  CopyRow,
  DataNotice,
  Field,
  FieldHelp,
  Form,
  FormActions,
  SecretView
} from './styles'

const NAME_MAX_LENGTH = 100

/**
 * Create form for an MCP key, then the one-time secret. The secret lives only
 * in this component's state: closing the modal unmounts it and drops it.
 */
export const McpTokenForm = (props) => {
  const {
    status,
    noticeOutdated,
    initialValues,
    actionState,
    handleCreateToken,
    onClose
  } = props

  const [languageState, t] = useLanguage()
  const errorText = useMcpErrorText()
  // The notice and scope text is fixed in code, not in translations; see components/McpTokens/notice.js
  const languageCode = languageState?.language?.code
  const notice = getMcpDataNotice(languageCode)

  const maxDays = status?.expires_in_days?.max || 365
  const defaultDays = Math.min(status?.expires_in_days?.default || 7, maxDays)
  const scopes = status?.scopes?.length ? status.scopes : ['read']
  const expirationOptions = getMcpExpirationOptions({ defaultDays, maxDays })

  const [name, setName] = useState(initialValues?.name || '')
  const [days, setDays] = useState(defaultDays)
  const [customDays, setCustomDays] = useState('')
  const [isCustom, setIsCustom] = useState(false)
  const [scope, setScope] = useState(scopes.includes(initialValues?.scope) ? initialValues.scope : (scopes.includes('read') ? 'read' : scopes[0]))
  const [accepted, setAccepted] = useState(false)
  const [created, setCreated] = useState(null)
  const nameRef = useRef(null)

  const expiresInDays = isCustom ? clampMcpExpirationDays(customDays, maxDays) : days
  const expirationError = isCustom && expiresInDays == null
    ? t('MCP_EXPIRATION_INVALID', 'Enter a whole number of days between 1 and _max_.').replace('_max_', maxDays)
    : null
  const trimmedName = name.trim()
  const canSubmit = !!trimmedName && trimmedName.length <= NAME_MAX_LENGTH && !!expiresInDays && !!scope && accepted && !noticeOutdated && !actionState?.loading

  const scopeCopy = notice.scopes

  const dayLabel = (value) => value === 365
    ? t('MCP_EXPIRATION_ONE_YEAR', '1 year')
    : t('MCP_EXPIRATION_DAYS', '_days_ days').replace('_days_', value)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!canSubmit) return
    const response = await handleCreateToken({ name: trimmedName, expiresInDays, scope, noticeLanguage: getMcpDataNoticeLanguage(languageCode) })
    if (!response?.error && response?.result?.token) {
      setCreated({ name: response.result.name, token: response.result.token, expiresAt: response.result.expires_at })
    }
  }

  const expirationValue = isCustom ? 'custom' : String(days)
  const expirationChoices = [
    ...expirationOptions.map(value => ({ value: String(value), label: dayLabel(value) })),
    { value: 'custom', label: t('MCP_EXPIRATION_CUSTOM', 'Custom') }
  ]
  const onExpirationChange = (value) => {
    if (value === 'custom') {
      setIsCustom(true)
      setCustomDays(customDays || String(days))
    } else {
      setIsCustom(false)
      setDays(Number(value))
    }
  }

  // One dialog for both views: the form and, once the key exists, the secret it shows a single time. Like the Modal
  // it replaces, a scrim click never closes it; the one-time secret does not close on Escape either.
  const renderDialog = (title, children) => (
    <Dialog
      open
      size='lg'
      title={title}
      closeLabel={t('CLOSE', 'Close')}
      initialFocus={created ? undefined : nameRef}
      dismissible={!created}
      scrimDismissible={false}
      onOpenChange={(open) => { if (!open) onClose() }}
    >
      {children}
    </Dialog>
  )

  if (created) {
    return renderDialog(t('MCP_KEY_CREATED', 'Your new MCP key'), (
      <SecretView data-testid='mcp-secret'>
        <InlineNotice tone='warning' role='alert'>
          <strong>{t('MCP_KEY_SHOWN_ONCE', 'Copy this key now. You will not see this key again.')}</strong>
        </InlineNotice>
        <CopyRow>
          <code data-testid='mcp-secret-value'>{created.token}</code>
          <McpCopyButton text={created.token} label={t('MCP_COPY_KEY', 'Copy the key')} />
        </CopyRow>
        <p>
          {t('MCP_KEY_PASSWORD', 'Treat this key like a password. Do not share it, do not commit it to a repository and do not paste it in a chat. If it leaks, revoke it on this page.')}
        </p>
        <p>
          {t('MCP_KEY_ENV_HELP', 'Save it in the _env_ environment variable, for example in your shell profile (~/.zshrc or ~/.bashrc), then open a new terminal:').replace('_env_', MCP_ENV_VAR)}
        </p>
        <CodeBlock>
          <pre>{buildEnvExport()}</pre>
        </CodeBlock>
        <FormActions>
          <Button variant='primary' onClick={onClose}>
            {t('MCP_KEY_SAVED', 'I saved my key')}
          </Button>
        </FormActions>
      </SecretView>
    ))
  }

  return renderDialog(t('MCP_CREATE_KEY_TITLE', 'Create an MCP key'), (
    <Form onSubmit={onSubmit} noValidate data-testid='mcp-create-form'>

      <TextField
        ref={nameRef}
        label={t('NAME', 'Name')}
        hint={t('MCP_KEY_NAME_HELP', 'A label to recognize the key in your list.')}
        value={name}
        maxLength={NAME_MAX_LENGTH}
        autoComplete='off'
        data-1p-ignore
        data-lpignore='true'
        placeholder={t('MCP_KEY_NAME_PLACEHOLDER', 'For example, Claude Code – laptop')}
        onChange={setName}
      />

      <Field>
        <RadioGroup
          label={t('MCP_EXPIRATION', 'Expiration')}
          orientation='horizontal'
          options={expirationChoices}
          value={expirationValue}
          onValueChange={onExpirationChange}
        />
        {isCustom && (
          <TextField
            aria-label={t('MCP_EXPIRATION_CUSTOM_DAYS', 'Days until the key expires')}
            inputMode='numeric'
            value={customDays}
            onChange={setCustomDays}
            error={expirationError}
          />
        )}
        {!expirationError && (
          <FieldHelp>
            {t('MCP_EXPIRATION_HELP', 'The key stops working on _date_. There is no key that never expires: when it expires, create a new one.')
              .replace('_date_', moment().add(expiresInDays, 'days').format('YYYY-MM-DD'))}
          </FieldHelp>
        )}
      </Field>

      <RadioGroup
        label={t('MCP_TOKEN_SCOPE', 'Scope')}
        options={scopes.map(value => ({
          value,
          label: scopeCopy[value]?.title || value,
          description: scopeCopy[value]?.description
        }))}
        value={scope}
        onValueChange={setScope}
      />

      <DataNotice data-testid='mcp-data-notice'>
        <h3>{notice.title}</h3>
        <p>{notice.intro}</p>
        <ul>
          {notice.points.map(point => (
            <li key={point.label}>
              <strong>{point.label}</strong>{' '}
              {point.text}
            </li>
          ))}
        </ul>
        <Checkbox checked={accepted} onCheckedChange={setAccepted}>
          {notice.accept}
        </Checkbox>
      </DataNotice>

      {noticeOutdated && (
        <InlineNotice tone='danger' role='alert'>
          {notice.outdated}
        </InlineNotice>
      )}

      {!!actionState?.error && (
        <InlineNotice tone='danger' role='alert'>
          {actionState.error.map(errorText).join(' ')}
        </InlineNotice>
      )}

      <FormActions>
        <Button variant='secondary' onClick={onClose}>
          {t('CANCEL', 'Cancel')}
        </Button>
        <Button type='submit' variant='primary' disabled={!canSubmit}>
          {actionState?.loading ? t('MCP_CREATING', 'Creating') : t('MCP_CREATE', 'Create')}
        </Button>
      </FormActions>
    </Form>
  ))
}
