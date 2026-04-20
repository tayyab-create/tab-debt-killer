<template>
  <div class="popup-root">
    <nav class="nav">
      <button class="nav-btn" :class="{ active: view === 'tabs' }" @click="view = 'tabs'">Tabs</button>
      <button class="nav-btn" :class="{ active: view === 'vault' }" @click="view = 'vault'">
        Vault{{ vaultCount > 0 ? ` (${vaultCount})` : '' }}
      </button>
      <button class="nav-btn" :class="{ active: view === 'settings' }" @click="view = 'settings'">Settings</button>
    </nav>

    <TabsView v-if="view === 'tabs'" />
    <VaultView v-else-if="view === 'vault'" @count-change="vaultCount = $event" />
    <SettingsView v-else-if="view === 'settings'" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import TabsView from './TabsView.vue'
import VaultView from './VaultView.vue'
import SettingsView from './SettingsView.vue'
import { useVault } from '../composables/useVault.js'

const view = ref('tabs')
const { vaultItems, loadVault } = useVault()
const vaultCount = ref(0)

onMounted(async () => {
  await loadVault()
  vaultCount.value = vaultItems.value.length
})
</script>

<style scoped>
.popup-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
  max-height: 600px;
}
</style>
