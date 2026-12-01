// Keep the whole decimal input. Converting before checking the syntax would
// accept exponent notation and dropping characters would change the discount.
const isDecimal = value => /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Number.isFinite(Number(value))

const validateDecimal = (value, label, t) => {
  if (value == null || value === '') {
    return t('VALIDATION_ERROR_REQUIRED', 'The _attribute_ field is required.').replace('_attribute_', label)
  }
  if (!isDecimal(value)) {
    return t('VALIDATION_ERROR_NUMERIC', 'The _attribute_ must be a number.').replace('_attribute_', label)
  }
  return true
}

export const validatePromotionMinimum = (value, t) => {
  const label = t('MINIMUM_AMOUNT', 'Minimum amount')
  const decimal = validateDecimal(value, label, t)
  if (decimal !== true) return decimal
  if (!Number.isInteger(Number(value))) return t('VALIDATION_ERROR_INTEGER', 'Invalid integer')
  if (Number(value) < 1) {
    return t('VALIDATION_ERROR_MIN_NUMERIC', 'The _attribute_ may not be less than _min_.')
      .replace('_attribute_', label)
      .replace('_min_', 1)
  }
  return true
}

export const validatePromotionRate = (value, rateType, t) => {
  const decimal = validateDecimal(value, t('RATE', 'Rate'), t)
  if (decimal !== true) return decimal
  if (rateType === 1 && Number(value) > 100) {
    return t('VALIDATION_ERROR_MAX_NUMERIC', 'The _attribute_ may not be greater than _max_.')
      .replace('_attribute_', t('PERCENTAGE', 'Percentage'))
      .replace('_max_', 100)
  }
  return true
}
