import React, { useEffect, useState, useMemo, useRef } from 'react'
import PropTypes from 'prop-types'
import { useSession } from '../../contexts/SessionContext'
import { useOrder } from '../../contexts/OrderContext'
import { useApi } from '../../contexts/ApiContext'
import { useToast, ToastType } from '../../contexts/ToastContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useCustomer } from '../../contexts/CustomerContext'
import { buildCustomOrderCustomer, getCustomOrderRegisterUrl } from './buildCustomOrderCustomer'

const emptyProductList = { loading: false, products: null, error: false }

/**
 * Component to manage custom order details behavior without UI component
 */
export const CustomOrderDetails = (props) => {
  props = { ...defaultProps, ...props }
  const {
    UIComponent,
    businessPropsToFetch,
    onClose,
    handleOpenOrderDetail
  } = props

  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [orderState, { updateProduct, handleDisableToast, clearOrderOptions }] = useOrder()
  const [customerState, { deleteUserCustomer }] = useCustomer()
  const [, { showToast }] = useToast()
  const [, t] = useLanguage()

  const [selectedUser, setSelectedUser] = useState(null)
  const [selectedBusiness, setSelectedBusiness] = useState(null)
  const [phone, setPhone] = useState('')
  const [customersPhones, setCustomersPhones] = useState({ users: [], loading: false, error: null })
  const [businessList, setBusinessList] = useState({ loading: false, businesses: [], error: null })
  const [productList, setProductList] = useState(emptyProductList)
  const productRequest = useRef(0)
  const [extraFields, setExtraFields] = useState({})
  const [actionState, setActionState] = useState({ loading: false, error: null })

  // Order options and carts only count once they belong to the selected customer
  const hasCustomerOptions = !!selectedUser?.id && orderState?.optionsUserId === selectedUser.id

  const cart = useMemo(() => {
    if (!hasCustomerOptions || !orderState?.carts || !selectedBusiness?.id) return null
    return orderState?.carts[`businessId:${selectedBusiness?.id}`]
  }, [orderState?.carts, selectedBusiness?.id, hasCustomerOptions])

  const handleSelectUser = (user) => {
    if (user?.id !== selectedUser?.id) {
      // Drop everything loaded for the previous customer before loading the new one
      clearOrderOptions()
      setSelectedBusiness(null)
      setBusinessList({ loading: false, businesses: [], error: null })
      setProductList(emptyProductList)
      setExtraFields({})
    }
    setSelectedUser(user)
  }

  const clearCustomerData = () => {
    clearOrderOptions()
    deleteUserCustomer(true)
  }

  const customerAddress = useMemo(() => {
    let address = null
    if (selectedUser?.addresses) {
      address = selectedUser.addresses.find(address => address?.default)
    }
    return address
  }, [selectedUser])

  /**
   * Get users from API
   */
  const getUsers = async () => {
    setCustomersPhones({ ...customersPhones, loading: true })
    const conditions = {
      conector: 'AND',
      conditions: [{
        attribute: 'enabled',
        value: encodeURI(true)
      },
      {
        conector: 'OR',
        conditions: [{
          attribute: 'cellphone',
          value: {
            condition: 'ilike',
            value: encodeURI(`%${phone}%`)
          }
        },
        {
          attribute: 'phone',
          value: {
            condition: 'ilike',
            value: encodeURI(`%${phone}%`)
          }
        }]
      }]
    }
    try {
      const { content: { result } } = await ordering
        .setAccessToken(token)
        .users()
        .where(conditions)
        .get()
      setCustomersPhones({ ...customersPhones, users: result, loading: false })
    } catch (e) {
      setCustomersPhones({ ...customersPhones, loading: false, error: e.message })
    }
  }

  /**
   * Method to get business list from API
   */
  const getBusinessList = async (location) => {
    try {
      setBusinessList({
        ...businessList,
        loading: true
      })

      const parameters = {
        location: `${location.lat},${location.lng}`,
        type: orderState.options?.type || 1
      }

      const conditions = {
        conector: 'AND',
        conditions: [{
          attribute: 'enabled',
          value: encodeURI(true)
        }]
      }

      const fetchEndpoint = ordering.businesses().select(businessPropsToFetch).where(conditions).parameters(parameters)
      const { content: { error, result } } = await fetchEndpoint.get()
      if (!error) {
        const availableBusinesses = result.filter(business => business?.open)
        setBusinessList({
          ...businessList,
          loading: false,
          businesses: availableBusinesses
        })
      } else {
        setBusinessList({
          ...businessList,
          loading: false,
          error: result
        })
      }
    } catch (error) {
      setBusinessList({
        ...businessList,
        loading: false,
        error: [error?.message]
      })
    }
  }

  /**
   * Method to get products list from API
   */
  const getProducts = async (searchValue = '', { retry = false, reset = false } = {}) => {
    if (!selectedBusiness?.id || !hasCustomerOptions || orderState?.loading) return
    const request = ++productRequest.current
    setProductList(current => ({
      products: reset ? null : current.products,
      loading: true,
      error: retry && current.error
    }))

    const parameters = { type: orderState.options?.type || 1 }

    const fail = () => {
      if (request === productRequest.current) {
        setProductList(current => ({ ...current, loading: false, error: true }))
      }
    }

    try {
      const where = {
        conditions: searchValue
          ? [{ attribute: 'name', value: { condition: 'ilike', value: encodeURI(`%${searchValue}%`) } }]
          : [],
        conector: 'OR'
      }
      const { content: { error, result } } = await ordering.businesses(selectedBusiness.id).products().parameters(parameters).where(where).get()
      if (request !== productRequest.current) return
      if (error || !Array.isArray(result)) {
        fail()
        return
      }
      setProductList(current => {
        // Keep the locally searchable results and supplement them with the server's matches.
        const cached = current.products ?? []
        const products = searchValue
          ? [...cached, ...result.filter(product => !cached.some(existing => existing.id === product.id))]
          : result
        return { loading: false, products, error: false }
      })
    } catch {
      fail()
    }
  }

  /**
   * Method to update product cart
   */
  const handeUpdateProductCart = async (product, increament) => {
    showToast(ToastType.Info, t('LOADING', 'Loading'))
    let successful = true
    const cartProduct = {
      ...product,
      quantity: increament ? product.quantity + 1 : product.quantity - 1
    }
    successful = await updateProduct(cartProduct, { business_id: selectedBusiness?.id })

    if (successful) {
      showToast(ToastType.Success, t('PRODUCT_UPDATE', 'Product updated'))
    }
  }

  const handlePlaceOrderByTotal = async () => {
    const customer = buildCustomOrderCustomer(selectedUser, customerAddress)

    const changes = {
      paymethod: 'cash',
      business_id: selectedBusiness?.id,
      delivery_type: orderState.options?.type || 1,
      customer: JSON.stringify(customer),
      ...extraFields
    }

    try {
      showToast(ToastType.Info, t('LOADING', 'Loading'))
      setActionState({ ...actionState, loading: true })
      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(changes)
      }
      const response = await fetch(getCustomOrderRegisterUrl(ordering.root), requestOptions)
      const content = await response.json()
      if (!content.error) {
        showToast(ToastType.Success, t('CUSTOM_ORDER_CREATED', 'Custom order created'))
        setActionState({ ...actionState, loading: false, error: null })
        onClose && onClose()
        handleOpenOrderDetail && handleOpenOrderDetail(content.result)
      } else {
        setActionState({ ...actionState, loading: false, error: content.result })
      }
    } catch (err) {
      setActionState({ ...actionState, loading: false, error: [err.message] })
    }
  }

  useEffect(() => {
    if (!customerAddress?.location || orderState?.loading || !hasCustomerOptions) return
    getBusinessList(customerAddress.location)
  }, [customerAddress?.location, orderState])

  useEffect(() => {
    if (phone && phone.length >= 7) {
      getUsers()
    }
    if ((phone && phone.length < 7) || !phone) {
      setCustomersPhones({ ...customersPhones, users: [] })
    }
  }, [phone])

  useEffect(() => {
    if (orderState?.loading) return
    if (selectedBusiness?.id && hasCustomerOptions) {
      getProducts('', { reset: true })
    } else {
      setProductList(emptyProductList)
    }
    return () => { productRequest.current++ }
  }, [selectedBusiness, orderState?.options?.type, orderState?.options?.address?.location, orderState?.loading, hasCustomerOptions])

  useEffect(() => {
    if (selectedUser) {
      handleDisableToast(false)
    } else {
      handleDisableToast(true)
    }
  }, [selectedUser])

  useEffect(() => {
    // The form starts without a customer, so no customer data from a previous session may remain
    customerState?.user && clearCustomerData()
    return () => {
      handleDisableToast(true)
      clearCustomerData()
    }
  }, [])

  return (
    <>
      {UIComponent && (
        <UIComponent
          {...props}
          selectedUser={selectedUser}
          setSelectedUser={handleSelectUser}
          selectedBusiness={selectedBusiness}
          setSelectedBusiness={setSelectedBusiness}
          phone={phone}
          onChangeNumber={val => setPhone(val)}
          customersPhones={customersPhones}
          setCustomersPhones={setCustomersPhones}
          businessList={businessList}
          getBusinessList={getBusinessList}
          productList={productList}
          getProducts={getProducts}
          handeUpdateProductCart={handeUpdateProductCart}
          cart={cart}
          handlePlaceOrderByTotal={handlePlaceOrderByTotal}
          setExtraFields={setExtraFields}
          extraFields={extraFields}
          actionState={actionState}
          customerAddress={customerAddress}
        />
      )}
    </>
  )
}

CustomOrderDetails.propTypes = {
  /**
   * UI Component, this must be containt all graphic elements and use parent props
   */
  UIComponent: PropTypes.elementType
}

const defaultProps = {
  businessPropsToFetch: ['id', 'name', 'location', 'logo', 'slug', 'zones', 'open', 'timezone', 'schedule', 'slug']
}
