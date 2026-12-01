import React, { useState, useRef, useEffect } from 'react'
import { Button, Menu, ConfirmDialog, Dialog, AlertDialog, SelectField } from '../../Shared/Product'
import { Image as CardImage, Ellipsis } from '../../Shared/Icon'
import {
  useLanguage,
  ExamineClick,
  DragAndDrop,
  useUtils,
  BannerImageDetails as BannerImageDetailsController
} from '../../../../../index'
import { BusinessLink } from './BusinessLink'
import { ProductLink } from './ProductLink'
import { bytesConverter } from '../../../utils'
import { ImageCrop } from '../../Shared'

import {
  Container,
  HeaderContainer,
  LeftHeader,
  RightHeader,
  BannerImage,
  UploadImageIconContainer,
  FormController
} from './styles'

const BannerImageDetailsUI = (props) => {
  const {
    aspectRatio,
    imageState,
    showAspectRatioBox,
    changesState,
    handleChangeItem,
    selectedLinkType,
    setSelectedLinkType,
    handleDeleteBannerItem,
    handleSaveImage,
    businessList
  } = props

  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()

  const linkOptions = [
    { value: 'product', label: t('PRODUCT_ID', 'Product') },
    { value: 'business', label: t('BUSINESS', 'Business') }
  ]

  const imageRef = useRef(null)
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [cropState, setCropState] = useState({ name: null, data: null, open: false })
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })

  const handleClickImage = () => {
    imageRef.current.click()
  }

  const handleFiles = (files) => {
    if (files.length === 1) {
      const type = files[0].type.split('/')[0]
      if (type !== 'image') {
        setAlertState({
          open: true,
          content: [t('ERROR_ONLY_IMAGES', 'Only images can be accepted')]
        })
        return
      }

      if (bytesConverter(files[0]?.size) > 2048) {
        setAlertState({
          open: true,
          content: [t('IMAGE_MAXIMUM_SIZE', 'The maximum image size is 2 megabytes')]
        })
        return
      }

      const reader = new window.FileReader()
      reader.readAsDataURL(files[0])
      reader.onload = () => {
        setCropState({ name: 'image', data: reader.result, open: true })
      }

      if (imageRef.current?.value) imageRef.current.value = null
    }
  }

  const handleChangePhoto = (croppedImg) => {
    handleChangeItem({ [cropState?.name]: croppedImg, type: 'image' })
    setCropState({ name: null, data: null, open: false })
  }

  const onDeleteImage = () => {
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_ITEM', 'Are you sure to delete this _item_?').replace('_item_', t('IMAGE', 'Image')),
      handleOnAccept: async () => {
        setConfirm({ ...confirm, open: false })
        await handleDeleteBannerItem(imageState.image?.id)
        props.onClose && props.onClose()
      }
    })
  }

  useEffect(() => {
    if (!imageState?.error || imageState.loading) return
    setAlertState({
      open: true,
      content: imageState?.error
    })
  }, [imageState.error])

  return (
    <Container>
      <HeaderContainer>
        <LeftHeader>
          <h1>{t('IMAGE_DETAIL', 'Image detail')}</h1>
        </LeftHeader>
        <RightHeader>
          <Menu
            label={t('MORE_ACTIONS', 'More actions')}
            icon={Ellipsis}
            items={[{ key: 'delete', label: t('DELETE', 'Delete'), tone: 'danger', onSelect: onDeleteImage }]}
          />
        </RightHeader>
      </HeaderContainer>
      <BannerImage
        isWebBanner={aspectRatio !== 1}
        onClick={e => handleClickImage()}
      >
        <ExamineClick
          onFiles={files => handleFiles(files)}
          accept='image/png, image/jpeg, image/jpg, image/webp'
          childRef={(e) => { imageRef.current = e }}
          disabled={changesState.loading}
        >
          <DragAndDrop
            onDrop={dataTransfer => handleFiles(dataTransfer.files)}
            accept='image/png, image/jpeg, image/jpg, image/webp'
            disabled={changesState.loading}
          >
            {
              changesState?.changes?.image
                ? (<img src={changesState?.changes?.image} alt='item image' loading='lazy' />)
                : imageState.image?.url && (<img src={optimizeImage(imageState.image?.url, 'h_130,c_limit')} alt='item image' loading='lazy' />)
            }
            <UploadImageIconContainer>
              <CardImage />
              <p>{t('DRAG_AND_DROP', 'Drag and drop')}</p>
            </UploadImageIconContainer>
          </DragAndDrop>
        </ExamineClick>
      </BannerImage>
      <FormController>
        <SelectField
          label={t('HOW_TO_LINK_IMAGE', 'How to link image')}
          placeholder={t('SELECT_OPTION', 'Select option')}
          value={selectedLinkType}
          options={linkOptions}
          onValueChange={setSelectedLinkType}
        />
      </FormController>
      {selectedLinkType === 'business' && (
        <BusinessLink {...props} />
      )}
      {selectedLinkType === 'product' && (
        <ProductLink {...props} />
      )}

      <Button
        variant='primary'
        disabled={businessList.loading || imageState.loading}
        onClick={handleSaveImage}
      >
        {props.image ? t('SAVE', 'Save') : t('ADD', 'Add')}
      </Button>

      <AlertDialog
        title={t('WEB_APPNAME', 'Ordering')}
        content={alertState.content}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={alertState.open}
        onClose={() => setAlertState({ open: false, content: [] })}
      />
      <ConfirmDialog
        title={t('WEB_APPNAME', 'Ordering')}
        confirmLabel={t('ACCEPT', 'Accept')}
        closeLabel={t('CLOSE', 'Close')}
        open={confirm.open}
        onCancel={() => setConfirm({ ...confirm, open: false })}
        onConfirm={confirm.handleOnAccept}
        cancelLabel={t('CANCEL', 'Cancel')}
      >
        {confirm.content}
      </ConfirmDialog>
      {cropState?.open && (
        <Dialog
          size='lg'
          scrimDismissible={false}
          closeLabel={t('CLOSE', 'Close')}
          title={t('IMAGE_CROP', 'Image crop')}
          open={cropState?.open}
          onOpenChange={open => { if (!open) setCropState({ ...cropState, open: false }) }}
        >
          <ImageCrop
            showAspectRatioBox={showAspectRatioBox}
            aspectRatio={aspectRatio}
            photo={cropState?.data}
            handleChangePhoto={handleChangePhoto}
          />
        </Dialog>
      )}
    </Container>
  )
}

export const BannerImageDetails = (props) => {
  const linkProps = {
    ...props,
    UIComponent: BannerImageDetailsUI,
    isSearchByName: true
  }
  return <BannerImageDetailsController {...linkProps} />
}
