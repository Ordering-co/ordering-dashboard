import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const useSearchFieldQuery = (search, onSearch, delay = 750, draftResetKey, draftResetValue = search) => {
  const [value, setValue] = useState(search || '')
  const inputRef = useRef(null)
  const timeoutRef = useRef(null)
  const onSearchRef = useRef(onSearch)

  useEffect(() => { onSearchRef.current = onSearch }, [onSearch])
  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  useEffect(() => {
    if (search && inputRef.current?.ownerDocument.activeElement === inputRef.current) return
    clearTimeout(timeoutRef.current)
    setValue(search || '')
  }, [search])

  // Popup visibility can reseed the field while the owner still has a query queued.
  useLayoutEffect(() => {
    if (draftResetKey !== undefined) setValue(draftResetValue || '')
  }, [draftResetKey])

  const onChange = (next) => {
    setValue(next)
    clearTimeout(timeoutRef.current)
    if (delay === 0) {
      onSearch?.(next)
      return
    }
    timeoutRef.current = setTimeout(() => onSearchRef.current?.(next), delay)
  }

  const onClear = () => {
    // SearchField calls onChange('') before onClear. Only a delayed change needs flushing.
    if (delay === 0) return
    clearTimeout(timeoutRef.current)
    onSearch?.('')
  }

  return { value, onChange, onClear, inputRef }
}
