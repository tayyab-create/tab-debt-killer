import { ref } from 'vue'
import { exportCSV, exportMarkdown } from '../utils/exportVault.js'

const STORAGE_KEY = 'tdk_vault'
const vaultItems = ref([])

// Vue reactive proxies cannot be serialized by chrome.storage (structured clone).
// Strip them to plain JS objects before every write.
function toPlain(reactiveArr) {
  return JSON.parse(JSON.stringify(reactiveArr))
}

export function useVault() {
  async function loadVault() {
    const data = await chrome.storage.local.get(STORAGE_KEY)
    const stored = data[STORAGE_KEY]
    vaultItems.value = Array.isArray(stored) ? stored : []
  }

  async function addToVault(item) {
    await loadVault()
    vaultItems.value.unshift(item)
    await chrome.storage.local.set({ [STORAGE_KEY]: toPlain(vaultItems.value) })
  }

  async function deleteFromVault(id) {
    vaultItems.value = vaultItems.value.filter(i => i.id !== id)
    await chrome.storage.local.set({ [STORAGE_KEY]: toPlain(vaultItems.value) })
  }

  async function clearVault() {
    vaultItems.value = []
    await chrome.storage.local.set({ [STORAGE_KEY]: [] })
  }

  return {
    vaultItems,
    load: loadVault,
    loadVault,
    addToVault,
    deleteFromVault,
    clearVault,
    exportCSV,
    exportMarkdown,
  }
}
