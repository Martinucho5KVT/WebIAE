<template>
  <q-layout view="hHh Lpr lFf" class="app-layout" :style="layoutStyle">
    <q-btn
      flat
      round
      dense
      icon="menu"
      class="mobile-menu-btn lt-md"
      aria-label="Abrir menú"
      @click="toggleDrawer"
    />

    <AppSidebar v-model="drawerOpen" />

    <q-page-container class="app-page-container">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import AppSidebar from './components/AppSidebar.vue';
import { useSettingsStore } from './stores/settingsStore';
import { computeMediaUrl } from './utils/media';
import { useAuthStore } from './stores/authStore';

const $q = useQuasar();
const drawerOpen = ref($q.screen.gt.sm);
const settings = useSettingsStore();
const auth = useAuthStore();

watch(
  () => $q.screen.gt.sm,
  (isLarge) => {
    drawerOpen.value = isLarge;
  }
);

function toggleDrawer() {
  drawerOpen.value = !drawerOpen.value;
}

onMounted(() => { void settings.load(); });


const layoutStyle = computed(() => {
  const url = settings.backgroundUrl ? computeMediaUrl(settings.backgroundUrl) : '';
  return url ? { backgroundImage: `url('${url}')`, backgroundSize: 'cover', backgroundPosition: 'center top' } : {};
});

// Asegurar que el drawer se abra tras login en pantallas grandes
watch(
  () => auth.token,
  (t) => {
    if (t && $q.screen.gt.sm) {
      drawerOpen.value = true;
    }
  }
);
</script>

<style scoped>
.app-layout {
  min-height: 100vh;
  background: #ffffff;
}

.mobile-menu-btn {
  position: fixed;
  top: 10px;
  left: 10px;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(8px);
  color: white;
}

.app-page-container {
  min-height: 100vh;
  background: transparent;
}


</style>
