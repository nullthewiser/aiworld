<script setup lang="ts">
// Look one player up, then do what your role allows.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { abilityFor, access, type PlayerView, type Role } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';
import { call } from './api';
import { act, explain, store } from './store';

const { t, d, n } = useI18n();
const username = ref('');
const found = ref<PlayerView>();
const hours = ref('24');
const reason = ref('');
const can = computed(() => abilityFor(store.me?.role ?? 'player'));
const roles = Object.keys(access.roles).map((r) => ({ value: r, text: r }));

async function look() {
  store.status = '';
  try {
    found.value = await call('admin_player', { username: username.value.trim() });
  } catch (e) {
    found.value = undefined;
    explain(e);
  }
}
// Does one staff action on the found player, then reads them again.
async function done(action: Promise<unknown>) {
  if (await action) {
    const status = t('done');
    await look();
    store.status = status;
  }
}
const who = () => ({ username: found.value?.username ?? '', reason: reason.value });
const suspend = () => done(act('admin_suspend', { ...who(), hours: Number(hours.value) }));
const askBan = () => done(act('admin_ban_request', who()));
const approveBan = () => done(act('admin_ban_approve', who()));
const unban = () => done(act('admin_unban', who()));
const revoke = (course: string) => done(act('admin_revoke', { username: who().username, course }));
const setRole = (role: string) => done(act('admin_role', { username: who().username, role: role as Role }));
</script>

<template>
  <h2>{{ t('staff.player') }}</h2>
  <ion-item>
    <ion-input v-model="username" :label="t('staff.code')" />
    <ion-button slot="end" :disabled="!username.trim()" @click="look">{{ t('staff.find') }}</ion-button>
  </ion-item>
  <template v-if="found">
    <p>
      {{ found.username }} · {{ found.role }}
      <span v-if="found.banned">· {{ t('staff.banned') }}</span>
      <span v-else-if="found.suspendedUntil > Date.now()">· {{ t('staff.until', { date: d(new Date(found.suspendedUntil)) }) }}</span>
    </p>
    <p>{{ t('staff.loop', { thoughts: n(found.loop.thoughts), tokens: n(found.loop.tokens) }) }}</p>
    <ion-item><ion-input v-model="reason" :label="t('staff.reason')" :maxlength="500" /></ion-item>
    <template v-if="can.can('suspend', 'Player')">
      <ion-item><ion-input v-model="hours" type="number" :label="t('staff.hours')" /></ion-item>
      <ion-button :disabled="!reason.trim()" @click="suspend">{{ t('staff.suspend') }}</ion-button>
      <ion-button :disabled="!reason.trim()" fill="outline" @click="askBan">{{ t('staff.askBan') }}</ion-button>
      <ion-button v-for="course in found.exams" :key="course" fill="outline" @click="revoke(course)">{{ t('staff.revoke', { course: t('growth.courses.' + course) }) }}</ion-button>
    </template>
    <template v-if="can.can('ban', 'Player')">
      <ion-button v-if="found.banRequestedBy && !found.banned" color="danger" @click="approveBan">{{ t('staff.approveBan') }}</ion-button>
      <ion-button v-if="found.banned" fill="outline" @click="unban">{{ t('staff.unban') }}</ion-button>
    </template>
    <ChoiceSelect v-if="can.can('assign', 'Staff')" :model-value="found.role" :label="t('staff.role')" :options="roles" @update:model-value="setRole" />
  </template>
</template>
