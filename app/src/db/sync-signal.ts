// Lets data code ask for a sync without importing the sync engine (avoids a cycle).
let handler: (() => void) | null = null

export function setSyncHandler(fn: (() => void) | null) {
  handler = fn
}

export function requestSync() {
  handler?.()
}
