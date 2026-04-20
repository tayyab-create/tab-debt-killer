<template>
  <div class="tabs-view">
    <!-- Header -->
    <div class="header">
      <div>
        <div class="header-title">Open Tabs</div>
        <div class="header-subtitle">{{ tabs.length }} tab{{ tabs.length !== 1 ? 's' : '' }} in this window</div>
      </div>
      <button class="btn btn-primary" :disabled="summarising || tabs.length === 0" @click="startSummarise">
        <span v-if="summarising" class="spinner"></span>
        {{ summarising ? 'Summarising…' : 'Summarise my tabs' }}
      </button>
    </div>

    <!-- AI status banners -->
    <div v-if="aiStatus === 'unavailable'" class="banner-warn">
      Gemini Nano is unavailable. Enable the flags at <strong>chrome://flags</strong> — search "Gemini Nano", enable all, then relaunch Chrome.
    </div>
    <div v-else-if="aiStatus === 'downloading'" class="banner-info">
      Gemini Nano model is downloading in the background. Check progress at <strong>chrome://components</strong> → "Optimization Guide On Device Model". Try summarising once it's ready.
    </div>

    <!-- Tab list -->
    <div class="view">
      <!-- Ungrouped (before summarise) -->
      <template v-if="!summarised">
        <div
          v-for="tab in tabs"
          :key="tab.id"
          class="tab-row"
          :class="{ checked: selected.has(tab.id) }"
        >
          <input type="checkbox" :checked="selected.has(tab.id)" @change="toggleTab(tab.id)" />
          <img v-if="tab.favIconUrl" class="favicon" :src="tab.favIconUrl" alt="" />
          <div v-else class="favicon-placeholder"></div>
          <div class="tab-info">
            <div class="tab-title truncate">{{ truncate(tab.title, 45) }}</div>
            <div class="tab-summary muted">Not yet summarised</div>
          </div>
        </div>
      </template>

      <!-- Grouped (after summarise) -->
      <template v-else>
        <div v-for="(group, label) in groups" :key="label" class="group">
          <div class="group-header" @click="toggleGroup(label)">
            <input
              type="checkbox"
              :checked="isGroupChecked(label)"
              :indeterminate="isGroupIndeterminate(label)"
              @change="toggleGroupCheck(label)"
              @click.stop
            />
            <span class="group-label">{{ label.toUpperCase() }}</span>
            <span class="badge">{{ group.length }}</span>
            <span class="group-chevron">{{ collapsed.has(label) ? '▸' : '▾' }}</span>
          </div>

          <div v-if="!collapsed.has(label)">
            <div
              v-for="tab in group"
              :key="tab.id"
              class="tab-row"
              :class="{ checked: selected.has(tab.id) }"
            >
              <input type="checkbox" :checked="selected.has(tab.id)" @change="toggleTab(tab.id)" />
              <img v-if="tab.favIconUrl" class="favicon" :src="tab.favIconUrl" alt="" />
              <div v-else class="favicon-placeholder"></div>
              <div class="tab-info">
                <div class="tab-title truncate">{{ truncate(tab.title, 45) }}</div>
                <div v-if="tab.loading" class="tab-summary">
                  <span class="spinner"></span> Summarising…
                </div>
                <div v-else-if="tab.summary" class="tab-summary">{{ tab.summary }}</div>
                <div v-else-if="tab.aiUnavailable" class="tab-summary">
                  <span class="badge badge-ai-unavail">AI unavailable</span>
                </div>
                <div v-else class="tab-summary muted">Could not summarise</div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-if="tabs.length === 0" class="empty-state">No tabs found in this window.</div>
    </div>

    <!-- Action bar -->
    <div class="action-bar">
      <button
        class="btn btn-secondary"
        :disabled="selected.size === 0"
        @click="handleAction('close')"
      >Just close ({{ selected.size }})</button>
      <button
        class="btn btn-primary"
        :disabled="selected.size === 0"
        @click="handleAction('archive')"
      >Archive &amp; Close ({{ selected.size }})</button>
    </div>

    <!-- Confirm dialog -->
    <div v-if="confirmDialog" class="dialog-overlay" @click.self="confirmDialog = null">
      <div class="dialog">
        <p>{{ confirmDialog.message }}</p>
        <div class="dialog-actions">
          <button class="btn btn-secondary" @click="confirmDialog = null">Cancel</button>
          <button class="btn btn-primary" @click="confirmDialog.onConfirm()">Confirm</button>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useAI } from '../composables/useAI.js'
import { useVault } from '../composables/useVault.js'
import { useSettings } from '../composables/useSettings.js'
import { groupByTopic } from '../utils/groupTabs.js'

const { summariseTab, isAIAvailable, aiStatus } = useAI()
const { addToVault } = useVault()
const { settings } = useSettings()

const tabs = ref([])
const selected = reactive(new Set())
const summarised = ref(false)
const summarising = ref(false)
const groups = ref({})
const collapsed = reactive(new Set())
const aiUnavailable = computed(() => aiStatus.value === 'unavailable')
const toast = ref(null)
const confirmDialog = ref(null)

onMounted(async () => {
  const windowTabs = await chrome.tabs.query({ currentWindow: true })
  tabs.value = windowTabs.map(t => ({
    id: t.id,
    title: t.title || t.url,
    url: t.url,
    favIconUrl: t.favIconUrl,
    summary: null,
    loading: false,
    aiUnavailable: false,
    topic: 'Miscellaneous',
  }))
})

function truncate(str, len) {
  if (!str) return ''
  return str.length > len ? str.slice(0, len) + '…' : str
}

async function startSummarise() {
  summarising.value = true
  summarised.value = true

  // Set all to loading
  for (const tab of tabs.value) tab.loading = true

  // Build initial groups so the UI renders immediately
  groups.value = groupByTopic(tabs.value)

  for (const tab of tabs.value) {
    tab.loading = true
    const result = await summariseTab(tab)
    tab.loading = false

    if (result) {
      tab.summary = result.summary
      tab.topic = result.topic
    }
  }

  groups.value = groupByTopic(tabs.value)
  summarising.value = false
}

function toggleTab(id) {
  if (selected.has(id)) selected.delete(id)
  else selected.add(id)
}

function toggleGroup(label) {
  if (collapsed.has(label)) collapsed.delete(label)
  else collapsed.add(label)
}

function isGroupChecked(label) {
  return groups.value[label]?.every(t => selected.has(t.id))
}

function isGroupIndeterminate(label) {
  const grp = groups.value[label] || []
  const checkedCount = grp.filter(t => selected.has(t.id)).length
  return checkedCount > 0 && checkedCount < grp.length
}

function toggleGroupCheck(label) {
  const grp = groups.value[label] || []
  if (isGroupChecked(label)) {
    grp.forEach(t => selected.delete(t.id))
  } else {
    grp.forEach(t => selected.add(t.id))
  }
}

function handleAction(type) {
  if (selected.size === 0) return

  const archiveCount = type === 'archive' ? selected.size : 0
  const closeCount = selected.size

  const doAction = async () => {
    confirmDialog.value = null
    const tabIds = Array.from(selected)

    try {
      if (type === 'archive') {
        const toArchive = tabs.value.filter(t => tabIds.includes(t.id))
        for (const tab of toArchive) {
          let snapshot = null
          if (settings.value.saveSnapshot && tab.url?.startsWith('http')) {
            try {
              const [snapRes] = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => (document.body?.innerText ?? '').slice(0, 5000).trim(),
              })
              snapshot = snapRes?.result || null
            } catch {}
          }
          await addToVault({
            id: Date.now() + Math.random(),
            title: tab.title,
            url: tab.url,
            favIconUrl: tab.favIconUrl,
            summary: tab.summary || null,
            snapshot,
            topic: tab.topic || 'Miscellaneous',
            savedAt: new Date().toISOString(),
          })
        }
      }

      // Remove tabs one-by-one so a protected tab doesn't block the rest
      const closeable = []
      for (const id of tabIds) {
        try {
          await chrome.tabs.remove(id)
          closeable.push(id)
        } catch {
          // chrome:// or pinned tabs that can't be removed — skip silently
        }
      }

      tabs.value = tabs.value.filter(t => !closeable.includes(t.id))
      if (summarised.value) groups.value = groupByTopic(tabs.value)
      selected.clear()

      const closed = closeable.length
      showToast(
        type === 'archive'
          ? `${closed} tab${closed !== 1 ? 's' : ''} archived & closed`
          : `${closed} tab${closed !== 1 ? 's' : ''} closed`
      )
    } catch (err) {
      showToast(`Error: ${err?.message ?? 'something went wrong'}`)
    }
  }

  if (settings.value.confirmBeforeClose) {
    confirmDialog.value = {
      message: type === 'archive'
        ? `Close ${closeCount} tab${closeCount !== 1 ? 's' : ''}? ${archiveCount} will be archived.`
        : `Close ${closeCount} tab${closeCount !== 1 ? 's' : ''}?`,
      onConfirm: doAction,
    }
  } else {
    doAction()
  }
}

function showToast(msg) {
  toast.value = msg
  setTimeout(() => { toast.value = null }, 3000)
}
</script>

<style scoped>
.tabs-view { display: flex; flex-direction: column; flex: 1; overflow: hidden; }

.banner-info {
  background: #e8f0fe;
  border-bottom: 1px solid #bdd0f8;
  padding: 6px 14px;
  font-size: 11px;
  color: #1a4480;
  flex-shrink: 0;
  line-height: 1.5;
}
.banner-warn {
  background: #fff8e1;
  border-bottom: 1px solid #ffe082;
  padding: 6px 14px;
  font-size: 11px;
  color: #7a5c00;
  flex-shrink: 0;
}

/* Tab rows */
.tab-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 14px;
  border-bottom: 1px solid var(--border);
  transition: background 0.1s;
}
.tab-row:hover { background: var(--bg-subtle); }
.tab-row.checked { background: #f0f4ff; }

.favicon { width: 16px; height: 16px; flex-shrink: 0; margin-top: 2px; border-radius: 2px; }
.favicon-placeholder { width: 16px; height: 16px; flex-shrink: 0; background: var(--border); border-radius: 2px; }

.tab-info { flex: 1; min-width: 0; }
.tab-title { font-size: 12px; font-weight: 500; color: var(--text); }
.tab-summary { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--text-muted); margin-top: 2px; }
.muted { color: var(--border); }

/* Groups */
.group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  background: var(--bg-subtle);
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  user-select: none;
}
.group-label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; flex: 1; }
.group-chevron { font-size: 10px; color: var(--text-muted); }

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
