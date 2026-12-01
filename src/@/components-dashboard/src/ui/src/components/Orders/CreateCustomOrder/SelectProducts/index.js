import React, { useState, useEffect, useRef } from 'react'
import { useLanguage, useUtils, useOrder } from '../../../../../../index'
import { Avatar, Button, ConfirmDialog, Dialog, EmptyState, IconButton, SearchField, Skeleton } from '../../../Shared/Product'
import { ExternalLink, Minus, Package, Plus, RefreshCw, Trash2 } from '../../../Shared/Icon'
import { ProductForm } from '../ProductForm'
import '../steps.css'

const SKELETON_ROWS = 3

// Redesign 5.5-B: search + product rows (name and price), the cart lines with 32/44px quantity steppers,
// and ProductForm in a Product dialog. Same product list, same server search, same cart handlers.
// only a successful unfiltered request can show availability for the order type.
// The draft order (customer, store, cart) lives in this tab's component state, so the catalog opens in a NEW tab and
// «Refresh» reloads the list here with `getProducts()`; navigating away in this tab would unmount the wizard and lose the draft.
export const SelectProducts = (props) => {
  const {
    productList,
    handeUpdateProductCart,
    cart,
    business,
    getProducts
  } = props

  const [, t] = useLanguage()
  const [{ optimizeImage, parsePrice }] = useUtils()
  const [, { removeProduct }] = useOrder()

  const [searchValue, setSearchValue] = useState('')
  const [openProduct, setOpenProduct] = useState(false)
  const [curProduct, setCurProduct] = useState(null)
  const [selectedProductCart, setSelectedProductCart] = useState(null)
  const [isCartProduct, setIsCartProduct] = useState(false)
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const searchRef = useRef(null)
  const restoreSearchFocus = useRef(false)

  const handleSelectProduct = (product) => {
    setIsCartProduct(false)
    setSelectedProductCart(null)
    setCurProduct(product)
    setOpenProduct(true)
  }

  const handleEditProduct = (product) => {
    setIsCartProduct(true)
    setCurProduct(null)
    setSelectedProductCart(product)
    setOpenProduct(true)
  }

  const closeModalProductForm = () => {
    setCurProduct(null)
    setOpenProduct(false)
  }

  const handleDeleteClick = (product) => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_PRODUCT', 'Are you sure that you want to delete the product?'),
      handleOnAccept: () => {
        removeProduct(product, cart)
        // the content stays while the dialog fades out
        setConfirm(current => ({ ...current, open: false }))
      }
    })
  }

  const loading = !!productList?.loading
  const loadFailed = !!productList?.error
  const query = searchValue.trim()
  const matchingProducts = (value) => {
    const term = value.toLocaleLowerCase()
    return (productList?.products ?? []).filter(product => (product?.name || '').toLocaleLowerCase().includes(term))
  }
  const visible = loading || loadFailed ? [] : matchingProducts(query)
  const formProduct = curProduct || selectedProductCart
  const loadedEmpty = !loading && !loadFailed && Array.isArray(productList?.products) && visible.length === 0
  const openCatalogLabel = t('CUSTOM_ORDER_OPEN_CATALOG', 'Open catalog')

  const changeSearch = (value) => {
    const nextQuery = value.trim()
    setSearchValue(value)
    if (nextQuery === query) return
    if (!nextQuery || loading || loadFailed || matchingProducts(nextQuery).length <= 3) getProducts(nextQuery)
  }

  const onChange = (product) => {
    handleSelectProduct(product)
    changeSearch('')
  }

  const retryProducts = (event) => {
    if (loading) return
    restoreSearchFocus.current = document.activeElement === event.currentTarget
    getProducts(query, { retry: true })
  }

  useEffect(() => {
    if (loading || !restoreSearchFocus.current) return
    restoreSearchFocus.current = false
    if (!loadFailed && document.activeElement === document.body) searchRef.current?.focus()
  }, [loading, loadFailed])

  return (
    <div className='odc-steps'>
      <h4 className='odc-steps-heading'>{t('WAHT_WANT_TO_BUY', 'What do you want us to buy?')}</h4>
      <SearchField
        label={t('SEARCH_PRODUCTS', 'Search products')}
        placeholder={t('SEARCH_PRODUCTS', 'Search products')}
        clearLabel={t('CLEAR', 'Clear')}
        value={searchValue}
        onChange={changeSearch}
        inputRef={searchRef}
      />
      <ul className='odc-steps-list' data-scroll='' aria-label={t('SELECT_PRODUCT', 'Select product')} aria-busy={loading || undefined}>
        {loading && Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <li key={index} className='odc-steps-skeleton-row'><Skeleton size='60%' /></li>
        ))}
        {visible.map(product => (
          <li key={product?.id}>
            <button type='button' className='odc-steps-row' onClick={() => onChange(product)}>
              <Avatar
                kind='business'
                name={product?.name}
                src={product?.images ? optimizeImage(product.images, 'h_50,c_limit') : undefined}
              />
              <span className='odc-steps-row-main'>
                <span className='odc-steps-row-name'>{product?.name}</span>
              </span>
              {typeof product?.price === 'number' && (
                <span className='odc-steps-row-price odc-figure'>{parsePrice(product.price)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {loadFailed && (
        <EmptyState
          size='inline'
          tone='error'
          title={t('CATALOG_PRODUCTS_LOAD_ERROR', "We couldn't load the products.")}
          aria-busy={loading || undefined}
          action={(
            <Button variant='secondary' size='sm' busy={loading} onClick={retryProducts}>
              {t('TRY_AGAIN', 'Try again')}
            </Button>
          )}
        />
      )}
      {loadedEmpty && (query
        ? (
          <EmptyState
            size='inline'
            title={t('STORES_MENU_NO_PRODUCTS_MATCH', 'No products match your search.')}
            action={<Button variant='secondary' size='sm' onClick={() => { changeSearch(''); searchRef.current?.focus() }}>{t('CLEAR_SEARCH', 'Clear search')}</Button>}
          />
          )
        : (
          <EmptyState
            size='inline'
            icon={Package}
            title={t('CUSTOM_ORDER_NO_PRODUCTS_FOR_TYPE', 'No products available for this order type.')}
            action={(
              <span className='odc-steps-empty-actions'>
                {/* Keep the draft open while the operator reviews availability in the catalog. */}
                <a
                  className='odc-btn'
                  data-variant='secondary'
                  data-size='sm'
                  href={business?.slug ? `/stores/products/${business.slug}` : '/stores/products'}
                  target='_blank'
                  rel='noopener noreferrer'
                  aria-label={`${openCatalogLabel} (${t('OPENS_IN_NEW_TAB', 'opens in a new tab')})`}
                >
                  {openCatalogLabel}
                  <ExternalLink className='odc-icon' aria-hidden='true' />
                </a>
                <Button variant='ghost' size='sm' icon={RefreshCw} onClick={() => getProducts()}>{t('REFRESH', 'Refresh')}</Button>
              </span>
            )}
          />
          ))}
      {cart?.products?.length > 0 && (
        <ul className='odc-steps-list' aria-label={t('ITEMS', 'Items')}>
          {cart.products.map((product, index) => (
            <li key={`${product.id}_${index}`} className='odc-steps-cart-line'>
              <Avatar
                kind='business'
                name={product?.name}
                src={product?.images ? optimizeImage(product.images, 'h_50,c_limit') : undefined}
              />
              <span className='odc-steps-row-main'>
                <span className='odc-steps-row-name'>{product?.name}</span>
                {typeof product?.total === 'number' && (
                  <span className='odc-steps-row-meta odc-figure'>{parsePrice(product.total)}</span>
                )}
              </span>
              <span className='odc-steps-stepper'>
                <IconButton
                  icon={Minus}
                  label={t('DECREMENT_QUANTITY', 'Decrease quantity')}
                  disabled={product?.quantity === 1}
                  onClick={() => handeUpdateProductCart(product, false)}
                />
                <span className='odc-steps-qty odc-num'>
                  <span className='odc-sr-only'>{t('QUANTITY', 'Quantity')}</span>
                  {product?.quantity}
                </span>
                <IconButton
                  icon={Plus}
                  label={t('INCREMENT_QUANTITY', 'Increase quantity')}
                  disabled={product?.maximum_per_order === product?.quantity}
                  onClick={() => handeUpdateProductCart(product, true)}
                />
              </span>
              <span className='odc-steps-line-actions'>
                <Button
                  variant='ghost'
                  aria-label={t('EDIT_PRODUCT', 'Edit product')}
                  onClick={() => handleEditProduct(product)}
                >
                  {t('EDIT', 'Edit')}
                </Button>
                <IconButton
                  icon={Trash2}
                  label={t('DELETE_PRODUCT', 'Delete product')}
                  onClick={() => handleDeleteClick(product)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {openProduct && (
        <Dialog
          open={openProduct}
          size='md'
          className='odc-steps-product-dialog'
          scrimDismissible={false}
          title={formProduct?.name || t('PRODUCT', 'Product')}
          closeLabel={t('CLOSE', 'Close')}
          onOpenChange={next => { if (!next) closeModalProductForm() }}
        >
          <ProductForm
            isCartProduct={isCartProduct}
            product={curProduct}
            productCart={selectedProductCart}
            businessSlug={business?.slug}
            businessId={business?.id}
            categoryId={curProduct?.category_id || selectedProductCart?.category_id}
            productId={curProduct?.id || selectedProductCart?.id}
            onSave={() => setOpenProduct(false)}
            productAddedToCartLength={cart?.products?.reduce((productsLength, Cproduct) => { return productsLength + (Cproduct?.id === curProduct?.id ? Cproduct?.quantity : 0) }, 0) || 0}
          />
        </Dialog>
      )}

      <ConfirmDialog
        open={confirm.open}
        title={t('PRODUCT', 'Product')}
        confirmLabel={t('DELETE_PRODUCT', 'Delete product')}
        cancelLabel={t('CANCEL', 'Cancel')}
        closeLabel={t('CLOSE', 'Close')}
        onConfirm={confirm.handleOnAccept}
        onCancel={() => setConfirm({ ...confirm, open: false })}
      >
        {confirm.content}
      </ConfirmDialog>
    </div>
  )
}
