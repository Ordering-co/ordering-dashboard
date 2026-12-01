import { safeInternalReturnPath } from '../../../../../utils/internalReturnPath'

// The draft of the Add group form: what the person typed survives leaving the form (the link to create a store, a reload) and is
// gone once the group is saved or the form is discarded. Driver-originated drafts belong to their return destination,
// within the same project, user and browser tab.
const draftKey = (project, userId, path) => {
  const key = `od:draft:${project}:${userId}:drivers-group-add`
  return path ? `${key}:${encodeURIComponent(path)}` : key
}
const returnKey = (project, userId) => `${draftKey(project, userId)}:return`

const readReturnPaths = (store, key) => {
  const saved = store?.getItem(key)
  try {
    const paths = saved?.startsWith('[') ? JSON.parse(saved) : [saved]
    return Array.isArray(paths) ? paths.map(safeInternalReturnPath).filter(Boolean) : []
  } catch {
    return []
  }
}

const saveReturnPaths = (store, key, paths) => {
  if (paths.length === 0) store?.removeItem(key)
  else store?.setItem(key, paths.length === 1 ? paths[0] : JSON.stringify(paths))
}

const storage = () => {
  try {
    return window.sessionStorage
  } catch (err) {
    return null
  }
}

/** The saved changes of this project's form, or `undefined` (nothing saved, not an object, or unreadable). */
export const readDraft = (project, userId, path) => {
  if (!project || userId == null) return undefined
  try {
    const draft = JSON.parse(storage()?.getItem(draftKey(project, userId, path)))
    return draft && typeof draft === 'object' && !Array.isArray(draft) && Object.keys(draft).length > 0 ? draft : undefined
  } catch (err) {
    return undefined
  }
}

export const writeDraft = (project, userId, changes, path) => {
  if (!project || userId == null) return
  try {
    storage()?.setItem(draftKey(project, userId, path), JSON.stringify(changes))
  } catch (err) {
    // no draft is kept: the form works as it did
  }
}

/** Restore the destination only if this tab still has the add form's draft. */
export const readDraftReturn = (project, userId) => {
  if (!project || userId == null) return null
  try {
    return readReturnPaths(storage(), returnKey(project, userId))
      .find(path => readDraft(project, userId, path)) ?? null
  } catch {
    return null
  }
}

export const writeDraftReturn = (project, userId, path) => {
  const target = safeInternalReturnPath(path)
  if (!project || userId == null || !target) return
  try {
    const store = storage()
    const key = returnKey(project, userId)
    const otherDrafts = readReturnPaths(store, key).filter(other => other !== target && readDraft(project, userId, other))
    saveReturnPaths(store, key, [target, ...otherDrafts])
  } catch {
    // The destination still works in memory when storage is unavailable.
  }
}

export const clearDraft = (project, userId, path) => {
  if (!project || userId == null) return
  try {
    const targetKey = returnKey(project, userId)
    const store = storage()
    store?.removeItem(draftKey(project, userId, path))
    if (path != null) saveReturnPaths(store, targetKey, readReturnPaths(store, targetKey).filter(other => other !== path))
  } catch (err) {
    // nothing to clear
  }
}
