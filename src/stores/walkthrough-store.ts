import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface WalkthroughStore {
  isOpen: boolean
  /** Section the reader is currently in, or null before the first run. */
  sectionId: string | null
  /** How many of the current section's messages have been revealed (1-based). */
  revealed: number
  /** Sections the reader has read all the way through. */
  completed: string[]

  open: () => void
  close: () => void
  /**
   * Move to a section. Defaults to revealing just the first message, which
   * is the paced behaviour of the guided tour; pass a count to open a
   * section already expanded.
   */
  enterSection: (sectionId: string, revealed?: number) => void
  setRevealed: (revealed: number) => void
  markCompleted: (sectionId: string) => void
  /** Forget all progress and start over from the first section. */
  reset: () => void
}

export const useWalkthroughStore = create<WalkthroughStore>()(
  persist(
    (set) => ({
      isOpen: false,
      sectionId: null,
      revealed: 1,
      completed: [],

      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      enterSection: (sectionId, revealed = 1) => set({ sectionId, revealed }),
      setRevealed: (revealed) => set({ revealed }),
      markCompleted: (sectionId) =>
        set((state) =>
          state.completed.includes(sectionId)
            ? state
            : { completed: [...state.completed, sectionId] }
        ),
      reset: () => set({ sectionId: null, revealed: 1, completed: [] }),
    }),
    {
      name: 'brandflow-walkthrough',
      // `isOpen` is deliberately not persisted: reopening the app should not
      // reopen the panel, but it should remember how far you got.
      partialize: (state) => ({
        sectionId: state.sectionId,
        revealed: state.revealed,
        completed: state.completed,
      }),
    }
  )
)
