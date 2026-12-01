import React from 'react'
import { useLanguage } from '../../../../../index'
import { CircleCheck } from '../../Shared/Icon'
import { Button } from '../../Shared/Product'
import { BusinessProductsCategoyDetails } from '../BusinessProductsCategoyDetails'
import { BusinessProductAddForm } from '../BusinessProductAddForm'

import { FirstStoreContainer, WizardSheet } from './styles'

// the steps after /stores/add, the only add. It already asks for the opening hours and the payment methods, so the
// tutorial is the first category, the first product and the end.
export const WizardBusiness = (props) => {
  const {
    isTutorialMode,
    business,
    openTutorialSidebarState,
    setOpenTutorialSidebarState,
    handleSucessUpdateBusiness
  } = props

  const [, t] = useLanguage()
  const closeTutorial = (open) => { if (!open) setOpenTutorialSidebarState(null) }

  return (
    <>
      {isTutorialMode && (
        <>
          {openTutorialSidebarState === 'new_category' && (
            <WizardSheet
              id='business_new_category_form'
              open
              onOpenChange={closeTutorial}
              title={t('NEW_STORE', 'New store')}
              closeLabel={t('CLOSE', 'Close')}
            >
              <BusinessProductsCategoyDetails
                isTutorialMode
                category={null}
                businessState={{
                  loading: false,
                  business
                }}
                handleTutorialSkip={() => setOpenTutorialSidebarState('tutorial_end')}
                handleUpdateBusinessState={val => {
                  handleSucessUpdateBusiness(val)
                  setOpenTutorialSidebarState('new_product')
                }}
              />
            </WizardSheet>
          )}
          {openTutorialSidebarState === 'new_product' && (
            <WizardSheet
              id='business_new_product_form'
              open
              onOpenChange={closeTutorial}
              title={t('NEW_STORE', 'New store')}
              closeLabel={t('CLOSE', 'Close')}
            >
              <BusinessProductAddForm
                isTutorialMode
                business={business}
                setIsAddProduct={() => setOpenTutorialSidebarState('tutorial_end')}
                categorySelected={business?.categories?.[0]}
                handleTutorialSkip={() => setOpenTutorialSidebarState('tutorial_end')}
              />
            </WizardSheet>
          )}
          {openTutorialSidebarState === 'tutorial_end' && (
            <WizardSheet
              open
              onOpenChange={closeTutorial}
              title={t('NEW_STORE', 'New store')}
              closeLabel={t('CLOSE', 'Close')}
            >
              <FirstStoreContainer>
                <CircleCheck className='odc-icon odc-state-icon' aria-hidden='true' />
                <h1>{t('CONGRATULATIONS', 'Congratulations!')}</h1>
                <p>{t('FIRST_STORE_IS_REDAY', 'Your first store is ready.')}</p>
                <Button variant='primary' size='lg' onClick={() => setOpenTutorialSidebarState(null)}>
                  {t('GO_TO_STORE_LIST', 'Go to store list')}
                </Button>
              </FirstStoreContainer>
            </WizardSheet>
          )}
        </>
      )}
    </>
  )
}
