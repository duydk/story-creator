import { useCallback, useReducer } from 'react'
import { historyReducer } from '@shared/editor/history'

export function useUndoRedo(initial = '') {
  const [state, dispatch] = useReducer(historyReducer, {
    past: [],
    present: initial,
    future: []
  })

  const set = useCallback((value: string) => {
    dispatch({ type: 'set', value })
  }, [])

  const reset = useCallback((value: string) => {
    dispatch({ type: 'reset', value })
  }, [])

  const undo = useCallback(() => {
    dispatch({ type: 'undo' })
  }, [])

  const redo = useCallback(() => {
    dispatch({ type: 'redo' })
  }, [])

  return {
    value: state.present,
    set,
    reset,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0
  }
}
