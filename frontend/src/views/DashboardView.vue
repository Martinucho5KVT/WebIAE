<template>
  <q-page class="q-pa-md">
    <div class="row items-center q-col-gutter-sm q-mb-md">
      <div class="col"><div class="text-h5">Dashboard</div></div>
      <div class="col-auto" v-if="auth.user?.role === 'admin'"><q-btn icon="group_add" label="Crear usuario" color="primary" flat @click="goUsers" /></div>
    </div>

    <!-- Configuración -->
    <q-card v-if="auth.user?.role === 'admin'" class="q-mb-lg shadow-2 rounded-borders" bordered>
      <q-card-section>
        <div class="text-h6">Configuración del sitio</div>
      </q-card-section>
      <q-separator />
      <q-card-section>
        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-6">
            <div class="text-subtitle2 q-mb-sm">Destacados en Home</div>
            <q-select
              v-model="localSettings.featuredLayout"
              :options="featuredOptions"
              label="Cantidad de destacados"
              dense outlined emit-value map-options
            />
          </div>
          <div class="col-12 col-md-6">
            <q-expansion-item icon="palette" label="Colores de marca (simplificados)" dense expand-separator>
              <div class="q-mt-sm">
                <div class="row q-col-gutter-sm">
                  <div v-for="key in colorKeys" :key="key" class="col-6 col-md-4 q-mb-sm">
                    <div class="text-caption q-mb-xs">{{ key }}</div>
                    <q-color v-model="localSettings.colors[key]" format="hex" default-view="palette" no-header no-footer flat />
                  </div>
                </div>
              </div>
            </q-expansion-item>
          </div>
        </div>
        <div class="row q-col-gutter-sm q-mt-md">
          <div class="col-auto"><q-btn color="primary" unelevated rounded :loading="savingSettings" label="Guardar configuración" @click="saveSettings" /></div>
          <div class="col-auto"><q-btn flat rounded label="Aplicar sin guardar" @click="applyLocalColors" /></div>
        </div>
        <q-banner v-if="errorSettings" class="bg-red-2 text-red-10 q-mt-sm" dense>{{ errorSettings }}</q-banner>
      </q-card-section>
    </q-card>

    <!-- Identidad visual: Logo y Fondo -->
    <q-card v-if="auth.user?.role === 'admin'" class="q-mb-lg shadow-2 rounded-borders" bordered>
      <q-card-section>
        <div class="text-h6">Identidad visual</div>
        <div class="text-caption text-grey-7">Sube el logo del menú y el fondo del sitio</div>
      </q-card-section>
      <q-separator />
      <q-card-section>
        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-6">
            <q-file v-model="logoFile" label="Subir logo (imagen)" filled dense accept="image/*" use-chips clear-icon="close">
              <template #prepend><q-icon name="image" /></template>
            </q-file>
            <q-btn :loading="savingLogo" :disable="!logoFile" color="primary" class="q-mt-sm" unelevated rounded label="Guardar logo" @click="saveLogo" />
          </div>
          <div class="col-12 col-md-6">
            <q-file v-model="bgFile" label="Subir fondo (imagen)" filled dense accept="image/*" use-chips clear-icon="close">
              <template #prepend><q-icon name="wallpaper" /></template>
            </q-file>
            <q-btn :loading="savingBg" :disable="!bgFile" color="primary" class="q-mt-sm" unelevated rounded label="Guardar fondo" @click="saveBackground" />
          </div>
        </div>
        <q-banner v-if="errorUpload" class="bg-red-2 text-red-10 q-mt-sm" dense>{{ errorUpload }}</q-banner>
      </q-card-section>
    </q-card>

    <q-card class="q-mb-lg shadow-2 rounded-borders" bordered>
      <q-card-section>
        <div class="text-h6">Crear publicación</div>
      </q-card-section>
      <q-separator />
      <q-card-section>
        <q-form @submit.prevent="onCreate" class="q-gutter-md">
          <q-input v-model="form.title" label="Título" outlined dense required />
          <q-input v-model="form.content" label="Contenido" type="textarea" autogrow outlined dense required />
          <q-select
            v-model="form.size"
            :options="sizeOptions"
            label="Tamaño de la tarjeta"
            dense outlined emit-value map-options options-dense
          />
          <div class="row q-col-gutter-sm">
            <div class="col-12 col-sm-6">
              <q-toggle v-model="form.urgent" label="Marcar como urgente (fijar al inicio)" />
            </div>
            <div class="col-12 col-sm-6">
              <q-input v-model="form.expiresAt" type="date" label="Fecha de caducidad (opcional)" dense outlined />
            </div>
          </div>
          <q-file v-model="createFile" label="Subir imagen o video" filled dense accept="image/*,video/*" use-chips clear-icon="close" :max-file-size="10485760">
            <template #prepend>
              <q-icon name="upload" />
            </template>
          </q-file>
          <q-btn type="submit" color="primary" unelevated rounded class="q-mt-md" :loading="loadingCreate" label="CREAR" />
          <q-banner v-if="errorCreate" class="bg-red-2 text-red-10" dense>{{ errorCreate }}</q-banner>
        </q-form>
      </q-card-section>
    </q-card>

    <div>
      <div class="text-subtitle1 q-mb-sm">Publicaciones</div>
      <q-btn outline dense label="Recargar" @click="loadPosts" :loading="loadingList" class="q-mb-sm" />
      <q-banner v-if="errorList" class="bg-red-2 text-red-10" dense>{{ errorList }}</q-banner>

      <q-card v-for="p in posts" :key="String(p._id || p.id || '')" class="q-mb-lg shadow-2 rounded-borders" bordered>
        <q-card-section v-if="editingId === (p._id ?? p.id ?? null)">
          <q-form @submit.prevent="onUpdate" class="q-gutter-md">
            <q-input v-model="editForm.title" label="Título" outlined dense required />
            <q-input v-model="editForm.content" label="Contenido" type="textarea" autogrow outlined dense required />
            <q-select
              v-model="editForm.size"
              :options="sizeOptions"
              label="Tamaño de la tarjeta"
              dense outlined emit-value map-options options-dense
            />
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-toggle v-model="editForm.urgent" label="Urgente" />
              </div>
              <div class="col-12 col-sm-6">
                <q-input v-model="editForm.expiresAt" type="date" label="Fecha de caducidad" dense outlined />
              </div>
            </div>
            <q-file v-model="editFile" label="Subir imagen o video (opcional)" filled dense accept="image/*,video/*" use-chips clear-icon="close">
              <template #prepend>
                <q-icon name="upload" />
              </template>
            </q-file>
            <div class="row q-col-gutter-sm">
              <div class="col-auto"><q-btn type="submit" color="primary" unelevated rounded :loading="loadingUpdate" label="Guardar" /></div>
              <div class="col-auto"><q-btn flat rounded label="Cancelar" @click="cancelEdit" /></div>
            </div>
            <q-banner v-if="errorUpdate" class="bg-red-2 text-red-10" dense>{{ errorUpdate }}</q-banner>
          </q-form>
        </q-card-section>

        <template v-else>
          <q-card-section>
            <div class="row items-center q-col-gutter-sm">
              <div class="col">
                <div class="text-h6">{{ p.title }}</div>
              </div>
              <div class="col-auto" v-if="p.urgent">
                <q-badge color="negative" outline>URGENTE</q-badge>
              </div>
            </div>
            <div class="text-body2 q-mt-sm">{{ p.content }}</div>
            <div class="q-mt-sm text-caption text-grey-7" v-if="p.expiresAt">Vence: {{ String(p.expiresAt).slice(0,10) }}</div>
            <div class="q-mt-sm" v-if="p.filePath || p.image || p.video">
              <template v-if="p.filePath">
                <q-img v-if="isImagePath(p.filePath)" :src="mediaUrl(p.filePath)" class="rounded-borders thumb-300" fit="cover" />
                <AutoVideo v-else :src="mediaUrl(p.filePath)" class="rounded-borders thumb-300 q-mt-md" />
              </template>
              <template v-else>
                <q-img v-if="p.image" :src="mediaUrl(p.image)" class="rounded-borders thumb-300" fit="cover" />
                <AutoVideo v-else-if="p.video" :src="mediaUrl(p.video)" class="rounded-borders thumb-300 q-mt-md" />
              </template>
            </div>
          </q-card-section>
          <q-separator />
          <q-card-actions class="row items-center justify-between">
            <div class="row items-center q-gutter-sm">
              <q-btn class="like-btn" dense round icon="thumb_up" :flat="!hasLiked(p)" :color="hasLiked(p) ? 'primary' : undefined" :disable="hasLiked(p)" :aria-label="hasLiked(p) ? 'Ya diste like' : 'Dar like'" @click="onLike(p)" />
              <div class="text-caption">{{ p.likes ?? 0 }}</div>
            </div>
            <div v-if="auth.user?.role === 'admin'">
              <q-btn flat dense icon="edit" label="Editar" @click="startEdit(p)" />
              <q-btn flat dense icon="delete" color="negative" :loading="loadingDeleteId === (p._id ?? p.id ?? null)" label="Eliminar" @click="onDelete(p)" />
            </div>
          </q-card-actions>
        </template>
      </q-card>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import AutoVideo from '../components/AutoVideo.vue';
import { usePostStore, type Post, type PostSize } from '../stores/postStore';
import { useAuthStore } from '../stores/authStore';
import { likePost, uploadLogo as apiUploadLogo, uploadBackground as apiUploadBackground } from '../services/api';
import { useQuasar } from 'quasar';
import { computeMediaUrl as computeUrl, isImagePath as isImg } from '../utils/media';
import { useSettingsStore } from '../stores/settingsStore';
import type { SettingsDto } from '../services/api';

const postStore = usePostStore();
const router = useRouter();
const auth = useAuthStore();
const $q = useQuasar();
const settingsStore = useSettingsStore();
function goUsers() { void router.push('/users'); }

// Settings local copy for editing
const featuredOptions = [
  { label: '1 destacado', value: 1 },
  { label: '2 destacados', value: 2 },
  { label: '4 destacados', value: 4 },
];
const sizeOptions = [
  { label: 'Grande', value: 'large' },
  { label: 'Mediano', value: 'medium' },
  { label: 'Pequeño', value: 'small' },
] as const;
// Paleta simplificada
const colorKeys = ['primary', 'secondary', 'accent'] as const;
const localSettings = reactive<{ featuredLayout: 1 | 2 | 4; colors: SettingsDto['colors'] }>({
  featuredLayout: settingsStore.featuredLayout,
  colors: { ...settingsStore.colors },
});
const savingSettings = ref(false);
const errorSettings = ref('');

function applyLocalColors() {
  settingsStore.colors = { ...settingsStore.colors, ...localSettings.colors } as SettingsDto['colors'];
  settingsStore.applyColors();
}

async function saveSettings() {
  savingSettings.value = true;
  errorSettings.value = '';
  try {
    await settingsStore.update({ featuredLayout: localSettings.featuredLayout, colors: { ...localSettings.colors } });
    $q.notify({ type: 'positive', message: 'Configuración guardada' });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'No se pudo guardar la configuración';
    errorSettings.value = msg;
    $q.notify({ type: 'negative', message: msg });
  } finally {
    savingSettings.value = false;
  }
}

// Identidad visual
const logoFile = ref<File | null>(null);
const bgFile = ref<File | null>(null);
const savingLogo = ref(false);
const savingBg = ref(false);
const errorUpload = ref('');

async function saveLogo() {
  if (!logoFile.value) return;
  savingLogo.value = true;
  errorUpload.value = '';
  try {
    const data = await apiUploadLogo(logoFile.value, auth.token);
    settingsStore.colors = { ...settingsStore.colors, ...data.colors } as SettingsDto['colors'];
    if (typeof data.logoUrl === 'string') settingsStore.logoUrl = data.logoUrl;
    $q.notify({ type: 'positive', message: 'Logo actualizado' });
    logoFile.value = null;
  } catch (e: unknown) {
    errorUpload.value = e instanceof Error ? e.message : 'No se pudo subir el logo';
    $q.notify({ type: 'negative', message: errorUpload.value });
  } finally { savingLogo.value = false; }
}

async function saveBackground() {
  if (!bgFile.value) return;
  savingBg.value = true;
  errorUpload.value = '';
  try {
    const data = await apiUploadBackground(bgFile.value, auth.token);
    settingsStore.colors = { ...settingsStore.colors, ...data.colors } as SettingsDto['colors'];
    if (typeof data.backgroundUrl === 'string') settingsStore.backgroundUrl = data.backgroundUrl;
    $q.notify({ type: 'positive', message: 'Fondo actualizado' });
    bgFile.value = null;
  } catch (e: unknown) {
    errorUpload.value = e instanceof Error ? e.message : 'No se pudo subir el fondo';
    $q.notify({ type: 'negative', message: errorUpload.value });
  } finally { savingBg.value = false; }
}

// Listado
const posts = computed<Post[]>(() => postStore.posts);
const isLoggedIn = computed(() => Boolean(auth.token));
const currentUserId = computed(() => (auth.user?.id ? String(auth.user.id) : ''));
const loadingList = ref(false);
const errorList = ref('');

async function loadPosts() {
  loadingList.value = true;
  errorList.value = '';
  try {
    await postStore.fetchPosts();
  } catch (e: unknown) {
    let msg = 'No se pudieron cargar los posts';
    if (typeof e === 'object' && e && 'response' in e) {
      const r = (e as { response?: { data?: { message?: unknown } } }).response;
      const m = r?.data?.message;
      msg = typeof m === 'string' ? m : msg;
    } else if (e instanceof Error) {
      msg = e.message;
    }
    errorList.value = msg;
  } finally {
    loadingList.value = false;
  }
}

onMounted(loadPosts);

// Crear
const form = reactive<{ title: string; content: string; size: PostSize; urgent: boolean; expiresAt: string | null }>({ title: '', content: '', size: 'medium', urgent: false, expiresAt: null });
const createFile = ref<File | null>(null);
const loadingCreate = ref(false);
const errorCreate = ref('');

async function onCreate() {
  loadingCreate.value = true;
  errorCreate.value = '';
  try {
    const payload: { title: string; content: string; size: PostSize; urgent?: boolean; expiresAt?: string; file?: File | null } = {
      title: form.title,
      content: form.content,
      size: form.size,
      urgent: form.urgent,
      ...(form.expiresAt ? { expiresAt: form.expiresAt } : {}),
      ...(createFile.value ? { file: createFile.value } : {}),
    };
    await postStore.createPost(payload);
    $q.notify({ type: 'positive', message: 'Publicación creada' });
    form.title = '';
    form.content = '';
    form.size = 'medium';
    form.urgent = false;
    form.expiresAt = null;
    createFile.value = null;
  } catch (e: unknown) {
    let msg = 'No se pudo crear el post';
    if (typeof e === 'object' && e && 'response' in e) {
      const r = (e as { response?: { data?: { message?: unknown } } }).response;
      const m = r?.data?.message;
      msg = typeof m === 'string' ? m : msg;
    } else if (e instanceof Error) {
      msg = e.message;
    }
    errorCreate.value = msg;
    $q.notify({ type: 'negative', message: msg });
  } finally {
    loadingCreate.value = false;
  }
}

// Editar
const editingId = ref<string | number | null>(null);
const editForm = reactive<{ title: string; content: string; size: PostSize; urgent: boolean; expiresAt: string | null }>({ title: '', content: '', size: 'medium', urgent: false, expiresAt: null });
const editFile = ref<File | null>(null);
const loadingUpdate = ref(false);
const errorUpdate = ref('');

function startEdit(p: Post) {
  editingId.value = (p._id ?? p.id) ?? null;
  editForm.title = p.title || '';
  editForm.content = p.content || '';
  editForm.size = p.size ?? 'medium';
  editForm.urgent = Boolean(p.urgent);
  editForm.expiresAt = p.expiresAt ? String(p.expiresAt).slice(0, 10) : null;
  editFile.value = null;
}

function cancelEdit() {
  editingId.value = null;
  editForm.title = '';
  editForm.content = '';
  editForm.size = 'medium';
  editForm.urgent = false;
  editForm.expiresAt = null;
  editFile.value = null;
  errorUpdate.value = '';
}

async function onUpdate() {
  if (!editingId.value) return;
  loadingUpdate.value = true;
  errorUpdate.value = '';
  try {
    const payload: { title?: string; content?: string; size?: PostSize; urgent?: boolean; expiresAt?: string; file?: File | null } = {
      title: editForm.title,
      content: editForm.content,
      size: editForm.size,
      urgent: editForm.urgent,
      ...(editForm.expiresAt ? { expiresAt: editForm.expiresAt } : {}),
      ...(editFile.value ? { file: editFile.value } : {}),
    };
    await postStore.updatePost(editingId.value, payload);
    $q.notify({ type: 'positive', message: 'Publicación actualizada' });
    cancelEdit();
  } catch (e: unknown) {
    errorUpdate.value = e instanceof Error ? e.message : 'No se pudo actualizar el post';
    $q.notify({ type: 'negative', message: errorUpdate.value });
  } finally {
    loadingUpdate.value = false;
  }
}

// Eliminar
const loadingDeleteId = ref<string | number | null>(null);
async function onDelete(p: Post) {
  const id = p._id || p.id;
  if (!id) return;
  loadingDeleteId.value = id;
  try {
    await postStore.deletePost(id);
    $q.notify({ type: 'warning', message: 'Publicación eliminada' });
  } catch (e: unknown) {
    alert(e instanceof Error ? e.message : 'No se pudo eliminar');
  } finally {
    loadingDeleteId.value = null;
  }
}

function mediaUrl(path: string) { return computeUrl(path); }
function isImagePath(path: string) { return isImg(path); }

function hasLiked(p: Post) {
  const id = currentUserId.value;
  if (!id) return false;
  return Array.isArray(p.likedBy) && p.likedBy.some((entry) => String(entry) === id);
}

async function onLike(p: Post) {
  const id = String(p._id || p.id || '');
  if (!id) return;
  if (!isLoggedIn.value) {
    $q.notify({ type: 'warning', message: 'Inicia sesión para dar like' });
    return;
  }

  if (hasLiked(p)) {
    $q.notify({ type: 'info', message: 'Ya registraste un like en esta publicación' });
    return;
  }

  try {
    const res = await likePost(id, auth.token);
    p.likes = res.likes;
    if (Array.isArray(res.likedBy)) {
      p.likedBy = res.likedBy;
    } else if (!hasLiked(p)) {
      p.likedBy = [...(p.likedBy ?? []), currentUserId.value];
    }
  } catch (err: unknown) {
    let message = 'No se pudo registrar el like';
    if (typeof err === 'object' && err && 'response' in err) {
      const r = (err as { response?: { data?: { message?: unknown } } }).response;
      const m = r?.data?.message;
      message = typeof m === 'string' ? m : message;
    } else if (err instanceof Error) {
      message = err.message;
    }
    $q.notify({ type: 'negative', message });
  }
}

//
</script>

<style scoped>
.like-btn {
  transition: transform 0.15s ease, color 0.15s ease;
}
.like-btn:hover {
  color: var(--q-primary);
  transform: translateY(-1px);
}
</style>
<style scoped>
.thumb-300 {
  width: 300px;
  height: 300px;
}
</style>
