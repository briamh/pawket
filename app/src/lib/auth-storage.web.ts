// On the web preview the browser's own localStorage keeps the session.
export const authStorage = typeof window === 'undefined' ? undefined : window.localStorage
