import { ref } from 'vue'

const STORAGE_KEY = 'tdk_settings'

const DEFAULT_SETTINGS = {
  confirmBeforeClose: true,
  showFavicons: true,
  saveSnapshot: false,
}

const settings = ref({ ...DEFAULT_SETTINGS })

// Load once on first import
;(async () => {
  const data = await chrome.storage.local.get(STORAGE_KEY)
  if (data[STORAGE_KEY]) {
    settings.value = { ...DEFAULT_SETTINGS, ...data[STORAGE_KEY] }
  }
})()

export function useSettings() {
  async function saveSettings() {
    await chrome.storage.local.set({ [STORAGE_KEY]: settings.value })
  }

  return { settings, saveSettings }
}
