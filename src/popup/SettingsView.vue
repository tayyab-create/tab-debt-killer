<template>
  <div class="settings-view">
    <div class="header">
      <div>
        <div class="header-title">Settings</div>
      </div>
    </div>

    <div class="view">
      <!-- Toggles -->
      <div class="section-label">Behaviour</div>

      <label class="toggle-row">
        <div class="toggle-info">
          <span class="toggle-title">Confirm before closing</span>
          <span class="toggle-desc">Show a confirmation dialog before closing tabs</span>
        </div>
        <div class="toggle-switch" :class="{ on: settings.confirmBeforeClose }" @click="toggle('confirmBeforeClose')">
          <div class="toggle-knob"></div>
        </div>
      </label>

      <label class="toggle-row">
        <div class="toggle-info">
          <span class="toggle-title">Show favicons</span>
          <span class="toggle-desc">Display site icons next to tab titles</span>
        </div>
        <div class="toggle-switch" :class="{ on: settings.showFavicons }" @click="toggle('showFavicons')">
          <div class="toggle-knob"></div>
        </div>
      </label>

      <label class="toggle-row">
        <div class="toggle-info">
          <span class="toggle-title">Save full page snapshot</span>
          <span class="toggle-desc">Store a text snapshot of the page when archiving</span>
        </div>
        <div class="toggle-switch" :class="{ on: settings.saveSnapshot }" @click="toggle('saveSnapshot')">
          <div class="toggle-knob"></div>
        </div>
      </label>

      <!-- Storage -->
      <div class="section-label">Storage</div>
      <div class="storage-row">
        <div class="storage-bar-wrap">
          <div class="storage-bar" :style="{ width: storagePercent + '%' }"></div>
        </div>
        <div class="storage-label">{{ storageUsedKB }} KB used of 5 120 KB</div>
      </div>

      <!-- Export -->
      <div class="section-label">Export vault</div>
      <div class="export-row">
        <button class="btn btn-secondary" @click="exportCSV">CSV</button>
        <button class="btn btn-secondary" @click="exportMD">MD</button>
      </div>

      <!-- Danger zone -->
      <div class="section-label danger-label">Danger zone</div>
      <div class="export-row">
        <button class="btn btn-danger" @click="confirmClear">Clear vault</button>
      </div>
    </div>

    <!-- Confirm dialog -->
    <div v-if="dialog" class="dialog-overlay" @click.self="dialog = null">
      <div class="dialog">
        <p>{{ dialog.message }}</p>
        <div class="dialog-actions">
          <button class="btn btn-secondary" @click="dialog = null">Cancel</button>
          <button class="btn btn-danger" @click="dialog.onConfirm()">Confirm</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useSettings } from '../composables/useSettings.js'
import { useVault } from '../composables/useVault.js'

const { settings, saveSettings } = useSettings()
const { vaultItems, loadVault, clearVault, exportCSV: doExportCSV, exportMarkdown: doExportMD } = useVault()

const storageUsedKB = ref(0)
const storagePercent = ref(0)
const dialog = ref(null)

onMounted(async () => {
  await loadVault()
  await refreshStorage()
})

async function refreshStorage() {
  chrome.storage.local.getBytesInUse(null, bytes => {
    storageUsedKB.value = Math.round(bytes / 1024)
    storagePercent.value = Math.min(100, (bytes / (5 * 1024 * 1024)) * 100)
  })
}

function toggle(key) {
  settings.value[key] = !settings.value[key]
  saveSettings()
}

function exportCSV() { doExportCSV(vaultItems.value) }
function exportMD() { doExportMD(vaultItems.value) }

function confirmClear() {
  dialog.value = {
    message: 'Clear all vault items? This cannot be undone.',
    onConfirm: async () => {
      dialog.value = null
      await clearVault()
      await refreshStorage()
    },
  }
}
</script>

<style scoped>
.settings-view { display: flex; flex-direction: column; flex: 1; overflow: hidden; }

.section-label {
  padding: 8px 14px 4px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}
.danger-label { color: var(--danger); }

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  gap: 12px;
}
.toggle-row:hover { background: var(--bg-subtle); }

.toggle-info { flex: 1; min-width: 0; }
.toggle-title { display: block; font-size: 12px; font-weight: 500; }
.toggle-desc { display: block; font-size: 11px; color: var(--text-muted); margin-top: 1px; }

.toggle-switch {
  width: 32px; height: 18px;
  background: var(--border);
  border-radius: 9px;
  position: relative;
  transition: background 0.2s;
  flex-shrink: 0;
}
.toggle-switch.on { background: var(--accent); }
.toggle-knob {
  position: absolute;
  top: 2px; left: 2px;
  width: 14px; height: 14px;
  background: #fff;
  border-radius: 50%;
  transition: left 0.2s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.toggle-switch.on .toggle-knob { left: 16px; }

.storage-row { padding: 8px 14px 10px; }
.storage-bar-wrap {
  height: 6px;
  background: var(--border);
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 5px;
}
.storage-bar {
  height: 100%;
  background: var(--accent);
  border-radius: 3px;
  transition: width 0.3s;
}
.storage-label { font-size: 11px; color: var(--text-muted); }

.export-row {
  display: flex;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border);
}

/* Dialog */
.dialog-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.35);
  display: flex; align-items: center; justify-content: center;
  z-index: 200;
}
.dialog {
  background: var(--bg);
  border-radius: var(--radius);
  padding: 18px 20px;
  max-width: 280px;
  width: 100%;
  box-shadow: 0 4px 16px rgba(0,0,0,0.2);
}
.dialog p { font-size: 13px; margin-bottom: 14px; line-height: 1.5; }
.dialog-actions { display: flex; gap: 8px; justify-content: flex-end; }
</style>
