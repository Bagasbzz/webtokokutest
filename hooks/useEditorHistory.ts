import { useState, useCallback, useRef } from 'react'

export interface HistoryState<T> {
  past: T[]
  present: T
  future: T[]
}

interface InternalState<T> extends HistoryState<T> {
  /** Last state recorded as an undo point. `present` can run ahead of it while typing. */
  anchor: T
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Undo/redo history for the editor.
 *
 * `setPresent` updates the UI immediately (every keystroke) without creating an
 * undo point; `commit` (debounced by the caller) records the change. Previously
 * `commit` compared against `present`, which `setPresent` had already updated,
 * so form edits never created an undo point and Undo stayed disabled.
 */
export function useEditorHistory<T>(initialPresent: T, limit = 50) {
  const stateRef = useRef<InternalState<T>>({
    past: [],
    present: initialPresent,
    future: [],
    anchor: initialPresent,
  })
  const [, setVersion] = useState(0)

  const update = useCallback((next: InternalState<T>) => {
    stateRef.current = next
    setVersion((v) => v + 1)
  }, [])

  const current = stateRef.current
  const hasPendingEdit = !same(current.present, current.anchor)
  const canUndo = current.past.length > 0 || hasPendingEdit
  const canRedo = current.future.length > 0

  const undo = useCallback(() => {
    const s = stateRef.current
    if (!same(s.present, s.anchor)) {
      // Uncommitted typing: go back to the last undo point.
      update({ past: s.past, present: s.anchor, future: [s.present, ...s.future], anchor: s.anchor })
      return
    }
    if (s.past.length === 0) return
    const previous = s.past[s.past.length - 1]
    update({
      past: s.past.slice(0, -1),
      present: previous,
      future: [s.present, ...s.future],
      anchor: previous,
    })
  }, [update])

  const redo = useCallback(() => {
    const s = stateRef.current
    if (s.future.length === 0) return
    const next = s.future[0]
    update({
      past: [...s.past, s.anchor].slice(-limit),
      present: next,
      future: s.future.slice(1),
      anchor: next,
    })
  }, [update, limit])

  // Record an undo point (for toggles, uploads, or after typing settles).
  const commit = useCallback((newPresent: T) => {
    const s = stateRef.current
    if (same(newPresent, s.anchor)) {
      if (!same(newPresent, s.present)) update({ ...s, present: newPresent })
      return
    }
    update({
      past: [...s.past, s.anchor].slice(-limit),
      present: newPresent,
      future: [],
      anchor: newPresent,
    })
  }, [update, limit])

  // Reset history (useful when loading a draft or initial data)
  const reset = useCallback((newPresent: T) => {
    update({ past: [], present: newPresent, future: [], anchor: newPresent })
  }, [update])

  const setPresent = useCallback((newPresent: T | ((current: T) => T)) => {
    const s = stateRef.current
    const value = typeof newPresent === 'function'
      ? (newPresent as (current: T) => T)(s.present)
      : newPresent
    update({ ...s, present: value, future: [] })
  }, [update])

  return {
    state: current.present,
    setPresent,
    undo,
    redo,
    commit,
    reset,
    canUndo,
    canRedo,
  }
}
