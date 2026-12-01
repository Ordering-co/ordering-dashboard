import React, { useState, useEffect } from 'react'
import {
  useLanguage,
  PluginList as PluginListController,
  useApi
} from '../../../../../index'
import { ChevronRight, Ellipsis, Plus } from '../../Shared/Icon'
import {
  AlertDialog,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Menu,
  Pagination,
  SearchField,
  Switch,
  TextField
} from '../../Shared/Product'
import { useShowPluginPage } from '../../../hooks/usePluginPage'
import { PluginFrameDialog } from '../../Connect/PosMenu/PluginFrameDialog'
import './plugin-list.css'

const PAGE_SIZES = [10, 25, 50]

// «Showing _from_–_to_ of _total_» with the numbers as figures (decision 11)
const fillTemplate = (template, values, figure) => template.split(/(_[a-z]+_)/).map((part, index) => {
  const name = part.match(/^_([a-z]+)_$/)?.[1]
  return name && values[name] !== undefined ? <React.Fragment key={index}>{figure(values[name])}</React.Fragment> : part
})

const PluginsPagination = ({ page, pageSize, total, onPageChange, onPageSizeChange }) => {
  const [, t] = useLanguage()
  return (
    <Pagination
      page={page}
      pageSize={pageSize}
      total={total}
      pageSizeOptions={PAGE_SIZES}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      showPageInput
      label={t('PAGINATION', 'Pagination')}
      previousLabel={t('PREVIOUS_PAGE', 'Previous page')}
      nextLabel={t('NEXT_PAGE', 'Next page')}
      pageSizeLabel={t('ITEMS_PER_PAGE', 'Items per page')}
      pageLabel={t('PAGE', 'Page')}
      pageOfLabel={(count, figure) => fillTemplate(t('PAGE_OF_TOTAL', 'of _total_'), { total: count }, figure)}
      rangeLabel={(from, to, count, figure) => fillTemplate(t('SHOWING_RANGE', 'Showing _from_–_to_ of _total_'), { from, to, total: count }, figure)}
      pageStatusLabel={(current, count) => t('PAGE_STATUS', 'Page _page_ of _total_').replace('_page_', String(current)).replace('_total_', String(count))}
    />
  )
}

const PluginListUI = (props) => {
  const {
    pluginListState,
    isAddMode,
    setIsAddMode,
    setNewUrl,
    handleAddNewPlugin,
    actionState,
    handleDeletePlugin,
    handleUpdatePlugin,
    handleInstallSysPlugin,
    hideHeader // the host (a Sheet) already titles the panel
  } = props
  const [, t] = useLanguage()
  const [searchValue, setSearchValue] = useState(null)

  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [confirm, setConfirm] = useState({ open: false, pluginId: null })
  const [pluginSelected, setPluginSelected] = useState({
    open: false,
    url: null
  })

  // Change page
  const [currentPage, setCurrentPage] = useState({ plugins: 1, sysPlugins: 1 })
  const [pluginsPerPage, setPluginsPerPage] = useState({ plugins: 10, sysPlugins: 10 })

  // Get current plugins
  const [currentPlugins, setCurrentPlugins] = useState({ plugins: [], sysPlugins: [] })
  const [totalItems, setTotalItems] = useState({ plugins: 0, sysPlugins: 0 })

  const showPluginPage = useShowPluginPage(setPluginSelected)
  const closePluginModal = () => setPluginSelected(prev => ({ ...prev, open: false }))

  // The three-dots button has no text of its own: its name carries the row it belongs to.
  const rowActionsLabel = (name) => t('STORES_ROW_ACTIONS', 'Actions for _name_').replace('_name_', name ?? '')

  const handleChangePage = (page, type) => {
    setCurrentPage({ ...currentPage, [type]: page })
  }

  const handleChangePageSize = (pageSize, type) => {
    const expectedPage = Math.ceil(((currentPage[type] - 1) * pluginsPerPage[type] + 1) / pageSize)
    setCurrentPage({ ...currentPage, [type]: expectedPage })
    setPluginsPerPage({ ...pluginsPerPage, [type]: pageSize })
  }

  const onClickDeletePlugin = (pluginId) => {
    setConfirm({ open: true, pluginId })
  }

  const handleAcceptDelete = () => {
    const { pluginId } = confirm
    setConfirm({ open: false, pluginId: null })
    handleDeletePlugin(pluginId, () => window.location.reload())
  }

  const handleOpenPluginDetails = async (plugin) => {
    if (!plugin?.links?.general_settings) return
    await showPluginPage(plugin, 'general_settings')
  }

  useEffect(() => {
    if (pluginListState.loading) return
    let plugins = []
    const sysPlugins = [...pluginListState.sysPlugins]
    if (searchValue) {
      plugins = pluginListState.plugins.filter(plugin => plugin.name?.toLowerCase().includes(searchValue?.toLowerCase()))
    } else {
      plugins = [...pluginListState.plugins]
    }
    const indexOfLastPost = currentPage.plugins * pluginsPerPage.plugins
    const indexOfFirstPost = indexOfLastPost - pluginsPerPage.plugins
    const _currentPlugins = plugins.slice(indexOfFirstPost, indexOfLastPost)

    const indexOfLastPostSys = currentPage.sysPlugins * pluginsPerPage.sysPlugins
    const indexOfFirstPostSys = indexOfLastPostSys - pluginsPerPage.sysPlugins
    const _currentSysPlugins = sysPlugins.slice(indexOfFirstPostSys, indexOfLastPostSys)

    setTotalItems({ plugins: plugins.length, sysPlugins: sysPlugins.length })
    setCurrentPlugins({ plugins: _currentPlugins, sysPlugins: _currentSysPlugins })
  }, [pluginListState, currentPage, pluginsPerPage, searchValue])

  useEffect(() => {
    if (!actionState?.error) return
    setAlertState({
      open: true,
      content: actionState?.error
    })
  }, [actionState?.error])

  const columns = [
    {
      id: 'name',
      header: t('PLUGINS', 'Plugins'),
      rowHeader: true,
      wrap: true,
      cell: plugin => <span dir='auto'>{plugin?.name} ({plugin?.hooks.length} {t('HOOKS', 'Hooks')})</span>
    },
    {
      id: 'enabled',
      header: t('ENABLE', 'Enable'),
      className: 'odc-pl-shrink',
      cell: plugin => (
        <Switch
          defaultChecked={plugin?.enabled}
          label={`${t('ENABLE', 'Enable')}: ${plugin?.name ?? ''}`}
          onCheckedChange={enabled => handleUpdatePlugin(plugin.id, { enabled })}
        />
      )
    },
    {
      id: 'actions',
      header: null,
      srHeader: t('ACTIONS', 'Actions'),
      align: 'end',
      className: 'odc-pl-shrink',
      // The menu items live in a portal: their clicks still bubble (React) to the row and would open the plugin page.
      cell: plugin => (
        <span className='odc-pl-actions'>
          <span data-odc-no-open='' onClick={event => event.stopPropagation()}>
            <Menu
              icon={Ellipsis}
              label={rowActionsLabel(plugin?.name)}
              items={[
                { key: 'update', label: t('UPDATE', 'Update'), onSelect: () => handleUpdatePlugin(plugin.id, { root: plugin.root }) },
                { key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: () => onClickDeletePlugin(plugin.id) }
              ]}
            />
          </span>
          {Boolean(plugin?.links?.general_settings) && <ChevronRight className='odc-icon odc-icon-flip' />}
        </span>
      )
    }
  ]

  const sysColumns = [
    {
      id: 'name',
      header: t('PLUGINS', 'Plugins'),
      rowHeader: true,
      wrap: true,
      cell: plugin => <span dir='auto'>{plugin?.name}</span>
    },
    {
      id: 'actions',
      header: t('ACTIONS', 'Actions'),
      align: 'end',
      className: 'odc-pl-shrink',
      cell: plugin => plugin?.installed
        ? <span>{t('SYSTEM_PLUGIN_INSTALLED', 'Installed')}</span>
        : (
          <Button onClick={() => handleInstallSysPlugin(plugin.id, () => window.location.reload())}>
            {t('INSTALL', 'Install')}
          </Button>
          )
    }
  ]

  return (
    <>
      <div className='odc-root odc-pl'>
        <section className='odc-pl-section'>
          <div className='odc-pl-head' data-embedded={hideHeader ? '' : undefined}>
            {!hideHeader && <h1>{t('PLUGINS', 'Plugins')}</h1>}
            <Button onClick={() => setIsAddMode(true)}>
              {t('ADD_PLUGIN', 'Add plugin')}
            </Button>
          </div>
          <SearchField
            className='odc-pl-search'
            value={searchValue ?? ''}
            onChange={val => setSearchValue(val)}
            label={t('SEARCH', 'Search')}
            placeholder={t('SEARCH', 'Search')}
            clearLabel={t('CLEAR_SEARCH', 'Clear search')}
          />
          <DataTable
            label={t('PLUGINS', 'Plugins')}
            columns={columns}
            rows={currentPlugins.plugins}
            getRowId={plugin => plugin.id}
            onOpenRow={handleOpenPluginDetails}
            getRowAttributes={plugin => plugin?.links?.general_settings ? {} : { 'data-odc-static': '' }}
            loading={pluginListState.loading}
            loadingLabel={t('LOADING', 'Loading')}
            skeletonRows={pluginsPerPage.plugins}
            empty={searchValue ? <EmptyState role='status' title={t('NO_RESULTS_FOUND', 'No results found')} /> : null}
          />
          {isAddMode && (
            <div className='odc-pl-add'>
              <TextField
                aria-label={t('URL', 'Url')}
                placeholder={t('URL', 'Url')}
                onChange={value => setNewUrl(value)}
              />
              <Button
                variant='primary'
                icon={Plus}
                onClick={() => handleAddNewPlugin(() => window.location.reload())}
              >
                {t('ADD_NEW_PLUGIN', 'Add a new plugin')}
              </Button>
            </div>
          )}
          {!pluginListState.loading && (
            <div className='odc-pl-foot'>
              <Button variant='link' onClick={() => setIsAddMode(true)}>
                {t('ADD_NEW_PLUGIN ', 'Add new plugin')}
              </Button>
              {currentPlugins.plugins?.length > 0 && (
                <PluginsPagination
                  page={currentPage.plugins}
                  pageSize={pluginsPerPage.plugins}
                  total={totalItems.plugins}
                  onPageChange={page => handleChangePage(page, 'plugins')}
                  onPageSizeChange={size => handleChangePageSize(size, 'plugins')}
                />
              )}
            </div>
          )}
        </section>

        {!pluginListState.loading && pluginListState.sysPlugins?.length > 0 && (
          <section className='odc-pl-section'>
            <div className='odc-pl-head'>
              <h2>{t('SYSTEM_PLUGINS', 'System Plugins')}</h2>
            </div>
            <DataTable
              label={t('SYSTEM_PLUGINS', 'System Plugins')}
              columns={sysColumns}
              rows={currentPlugins.sysPlugins}
              getRowId={plugin => plugin.id}
            />
            {currentPlugins.sysPlugins?.length > 0 && (
              <div className='odc-pl-foot' data-end=''>
                <PluginsPagination
                  page={currentPage.sysPlugins}
                  pageSize={pluginsPerPage.sysPlugins}
                  total={totalItems.sysPlugins}
                  onPageChange={page => handleChangePage(page, 'sysPlugins')}
                  onPageSizeChange={size => handleChangePageSize(size, 'sysPlugins')}
                />
              </div>
            )}
          </section>
        )}
      </div>
      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <ConfirmDialog
        open={confirm.open}
        title={t('QUESTION_DELETE_PLUGIN', 'Are you sure to delete this plugin?')}
        confirmLabel={t('DELETE', 'Delete')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={handleAcceptDelete}
        onCancel={() => setConfirm({ open: false, pluginId: null })}
      />
      <PluginFrameDialog frame={pluginSelected} businessId={null} onClose={closePluginModal} />
    </>
  )
}

export const PluginList = (props) => {
  const [ordering] = useApi()
  const pluginListProps = {
    ...props,
    UIComponent: PluginListUI,
    projectCode: ordering.project
  }
  return <PluginListController {...pluginListProps} />
}
