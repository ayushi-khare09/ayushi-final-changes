/** Fired on window after anything that can change a plan or its progress, so open pages can refresh. */
export const DATA_CHANGED_EVENT = 'projectmentor:data-changed'

export function notifyDataChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DATA_CHANGED_EVENT))
}
