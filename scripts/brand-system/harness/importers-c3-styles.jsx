import React from 'react'
import '../../../src/brand/candidates.css'

import {
  LogisticsContainer as DGLLogisticsContainer
} from '../../../src/@/components-dashboard/src/ui/src/components/Connect/DriversGroupsLogisticsService/styles'
import {
  BoxLayout as ADVBoxLayout,
  FaviconHint as ADVFaviconHint,
  FaviconPreviewHint as ADVFaviconPreviewHint,
  FormControl as ADVFormControl,
  ImgInfoWrapper as ADVImgInfoWrapper,
  Option as ADVOption,
  SelectWrapper as ADVSelectWrapper,
  UploadImageIcon as ADVUploadImageIcon
} from '../../../src/@/components-dashboard/src/ui/src/components/MyProducts/AdvancedSettings/styles'
import {
  InputFileContainer as BASInputFileContainer
} from '../../../src/@/components-dashboard/src/ui/src/components/MyProducts/BasicAppSettings/styles'
import {
  Header as CFOHeader,
  WrapperEditor as CFOWrapperEditor
} from '../../../src/@/components-dashboard/src/ui/src/components/MyProducts/ContentForm/styles'
import {
  Container as PBLContainer
} from '../../../src/@/components-dashboard/src/ui/src/components/MyProducts/ProductsBuilderList/styles'

// Connect/Importers/GloriaFoodImportModal, Connect/Importers/MenuImportModal and Connect/ImportersPanel styles were deleted as dead code; gfi-, mim-, ipl- rows (65 -> 31 role sizes, 8 -> 6 preservations) went with them.
// MyProducts/AdvancedSettings moved to Product pieces; its HideCheckWrapper and FontWeightItem styles were deleted (now Checkbox and RadioGroup), so the adv-hide-check-wrapper- and adv-font-weight-item- rows went with them.
export const ImportersC3StylesFixture = () => (
  <div data-testid='importers-c3-styles' style={{ padding: 24, display: 'grid', gap: 12 }}>

    {/* Connect/DriversGroupsLogisticsService */}
    <DGLLogisticsContainer data-testid='dgl-logistics-container-wrap'>
      <label data-testid='dgl-logistics-container-label'>Order status</label>
    </DGLLogisticsContainer>

    {/* MyProducts/AdvancedSettings */}
    <ADVBoxLayout data-testid='adv-box-layout-wrap'>
      <h1 data-testid='adv-box-layout-h1h2'>Homepage</h1>
      <h3 data-testid='adv-box-layout-h3'>Order block</h3>
    </ADVBoxLayout>
    <ADVFormControl data-testid='adv-form-control-wrap'>
      <label data-testid='adv-form-control-label'>Title Menu options</label>
    </ADVFormControl>
    <ADVSelectWrapper data-testid='adv-select-wrapper-wrap'>
      <div><div><div data-testid='adv-select-wrapper-divdivfirstchild'>Poppins</div></div></div>
    </ADVSelectWrapper>
    <ADVOption data-testid='adv-option-root'>Importers</ADVOption>
    <ADVUploadImageIcon data-testid='adv-upload-image-icon-wrap'>
      <span data-testid='adv-upload-image-icon-span'>Successful</span>
    </ADVUploadImageIcon>
    <ADVImgInfoWrapper data-testid='adv-img-info-wrapper-wrap'>
      <h4 data-testid='adv-img-info-wrapper-h4'>Build Apps</h4>
      <p data-testid='adv-img-info-wrapper-p'>Import completed</p>
    </ADVImgInfoWrapper>
    <ADVFaviconHint data-testid='adv-favicon-hint-root'>Importers</ADVFaviconHint>
    <ADVFaviconPreviewHint data-testid='adv-favicon-preview-hint-root'>Importers</ADVFaviconPreviewHint>

    {/* MyProducts/BasicAppSettings */}
    <BASInputFileContainer data-testid='bas-input-file-container-wrap'>
      <div className='file-details'><p data-testid='bas-input-file-container-filedetailsp'>File size: 2 KB</p></div>
      <span className='drop-title' data-testid='bas-input-file-container-droptitle'>Drop file here</span>
    </BASInputFileContainer>

    {/* MyProducts/ContentForm */}
    <CFOHeader data-testid='cfo-header-wrap'>
      <h1 data-testid='cfo-header-h1'>Acme Store</h1>
    </CFOHeader>
    <CFOWrapperEditor data-testid='cfo-wrapper-editor-wrap'>

    </CFOWrapperEditor>

    {/* MyProducts/ProductsBuilderList */}
    <PBLContainer data-testid='pbl-container-root'>Importers</PBLContainer>
  </div>
)
