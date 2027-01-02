<script setup lang="ts">
// Passing some of today's unused free AI to a friend.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import ChoiceSelect from './ChoiceSelect.vue';
import { act, store } from './store';

defineProps<{ left: number }>();
const emit = defineEmits<{ given: [] }>();
const { t, n } = useI18n();
const friends = computed(() => (store.me?.friends ?? []).filter((f) => f.state === 0).map((f) => ({ value: f.username, text: f.username })));
const to = ref(friends.value[0]?.value ?? '');
const tokens = ref('');

async function give() {
  if (!await act('market_do', { move: 'give_ai', fields: { to: to.value, tokens: Number(tokens.value) } }, t('done'))) return;
  tokens.value = '';
  emit('given');
}
</script>

<template>
  <p>{{ t('aiGift.left', { n: n(left) }) }}</p>
  <template v-if="friends.length && left">
    <ChoiceSelect v-model="to" :label="t('aiGift.friend')" :options="friends" />
    <ion-item><ion-input v-model="tokens" type="number" inputmode="numeric" :min="1" :max="left" :label="t('aiGift.tokens')" /></ion-item>
    <ion-button fill="outline" :disabled="!to || !tokens" @click="give">{{ t('aiGift.give') }}</ion-button>
  </template>
</template>
