<template>
  <div class="vault-view">
    <div class="header">
      <div>
        <div class="header-title">Vault</div>
        <div class="header-subtitle">{{ items.length }} saved item{{ items.length !== 1 ? 's' : '' }}</div>
      </div>
      <input
        v-model="query"
        class="search-input"
        type="search"
        placeholder="Search vault…"
      />
    </div>

    <div class="view">
      <template v-if="filtered.length > 0">
        <div v-for="item in filtered" :key="item.id" class="vault-item">
          <div class="vault-item-main" @click="openTab(item.url)">
            <img v-if="item.favIconUrl" class="favicon" :src="item.favIconUrl" alt="" />
            <div v-else class="favicon-placeholder"></div>
            <div class="vault-item-info">
              <div class="vault-item-title truncate">{{ item.title }}</div>
              <div v-if="item.summary" class="vault-item-summary">{{ item.summary }}</div>
              <div class="vault-item-meta">
                <span class="badge">{{ item.topic }}</span>
                <span class="vault-item-date">{{ formatDate(item.savedAt) }}</span>
                <button v-if="item.snapshot" class="btn-snapshot" @click.stop="toggleSnapshot(item.id)">
                  {{ expandedSnapshots.has(item.id) ? 'Hide snapshot' : 'Snapshot' }}
                </button>
              </div>
              <div v-if="item.snapshot && expandedSnapshots.has(item.id)" class="vault-snapshot">{{ item.snapshot }}</div>
            </div>
          </div>
          <button class="btn btn-sm btn-danger" @click.stop="removeItem(item.id)">Delete</button>
        </div>
      </template>

      <div v-else-if="query" class="empty-state">No results for "{{ query }}"</div>
      <div v-else class="empty-state">
        Your vault is empty.<br />Archive some tabs to get started.
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useVault } from '../composables/useVault.js'

const emit = defineEmits(['count-change'])

const { vaultItems, loadVault, deleteFromVault } = useVault()
const query = ref('')
const expandedSnapshots = reactive(new Set())

const items = vaultItems

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return items.value
  return items.value.filter(i =>
    i.title?.toLowerCase().includes(q) ||
    i.summary?.toLowerCase().includes(q)
  )
})

onMounted(async () => {
  await loadVault()
  emit('count-change', items.value.length)
})

watch(() => items.value.length, val => emit('count-change', val))

function openTab(url) {
  chrome.tabs.create({ url })
}

async function removeItem(id) {
  await deleteFromVault(id)
}

function toggleSnapshot(id) {
  if (expandedSnapshots.has(id)) expandedSnapshots.delete(id)
  else expandedSnapshots.add(id)
}

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.vault-view { display: flex; flex-direction: column; flex: 1; overflow: hidden; }

.search-input {
  padding: 5px 9px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 12px;
  width: 160px;
  outline: none;
  background: var(--bg-subtle);
}
.search-input:focus { border-color: var(--accent); background: var(--bg); }

.vault-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border);
}
.vault-item:hover { background: var(--bg-subtle); }

.vault-item-main {
  display: flex;
  gap: 8px;
  flex: 1;
  cursor: pointer;
  min-width: 0;
}

.favicon { width: 16px; height: 16px; flex-shrink: 0; margin-top: 2px; border-radius: 2px; }
.favicon-placeholder { width: 16px; height: 16px; flex-shrink: 0; background: var(--border); border-radius: 2px; }

.vault-item-info { flex: 1; min-width: 0; }
.vault-item-title { font-size: 12px; font-weight: 500; color: var(--text); }
.vault-item-summary { font-size: 11px; color: var(--text-muted); margin-top: 2px; }
.vault-item-meta { display: flex; align-items: center; gap: 6px; margin-top: 4px; }
.vault-item-date { font-size: 10px; color: var(--text-muted); }

.btn-snapshot {
  background: none; border: 1px solid var(--border); border-radius: 3px;
  font-size: 10px; color: var(--accent); padding: 1px 5px; cursor: pointer;
  line-height: 1.4;
}
.btn-snapshot:hover { background: var(--bg-subtle); }

.vault-snapshot {
  margin-top: 6px;
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.5;
  white-space: pre-wrap;
  max-height: 120px;
  overflow-y: auto;
  background: var(--bg-subtle);
  border-radius: 3px;
  padding: 6px 8px;
  border: 1px solid var(--border);
}
</style>
