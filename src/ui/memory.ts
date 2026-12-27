// Browsers can block localStorage, e.g. when opened in a restrictive school profile.
// Keep that tab functional until it is closed.
function storage() {
  const cache = new Map<string, string>()
  try {
    const key = 'mk-storage-probe'
    localStorage.setItem(key, '1')
    localStorage.removeItem(key)
    return localStorage
  } catch {
    return {
      getItem: (k: string) => cache.get(k) ?? null,
      setItem: (k: string, v: string) => void cache.set(k, v),
      removeItem: (k: string) => void cache.delete(k),
    }
  }
}
export const memory = storage()
export const portable = import.meta.env.MODE === 'portable'
