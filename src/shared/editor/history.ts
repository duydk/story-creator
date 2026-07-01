const MAX_HISTORY = 100

export interface HistoryState {
  past: string[]
  present: string
  future: string[]
}

export type HistoryAction =
  | { type: 'set'; value: string }
  | { type: 'reset'; value: string }
  | { type: 'undo' }
  | { type: 'redo' }

export function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'reset':
      return { past: [], present: action.value, future: [] }
    case 'set':
      if (action.value === state.present) return state
      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present: action.value,
        future: []
      }
    case 'undo': {
      if (state.past.length === 0) return state
      const previous = state.past[state.past.length - 1]
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future]
      }
    }
    case 'redo': {
      if (state.future.length === 0) return state
      const next = state.future[0]
      return {
        past: [...state.past, state.present],
        present: next,
        future: state.future.slice(1)
      }
    }
    default:
      return state
  }
}
