<script setup lang="ts">
// A new job or trade. The server checks every field; this only gathers them.
import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonCheckbox, IonInput, IonItem, IonTextarea } from '@ionic/vue';
import { items, marketRules } from '@creature/domain';
import ChoiceSelect from './ChoiceSelect.vue';

defineProps<{ money: boolean }>();
const emit = defineEmits<{ post: [fields: Record<string, unknown>] }>();
const { t } = useI18n();
const start = { kind: 'job', category: 'writing', title: '', details: '', coins: '', item: '', count: '1', want: '', wantItem: '', cents: '', currency: 'cad', other: '', forAi: true, milestones: '', hours: '' };
const form = reactive({ ...start });
const goods = computed(() => [{ value: '', text: t('trading.nothing') }, ...Object.keys(items).map((value) => ({ value, text: t('item.' + value) }))]);
const bundle = (coins: string, item: string) => ({ coins: Number(coins), goods: item ? { [item]: Number(form.count) } : {} });
const send = () => { emit('post', {
  kind: form.kind, category: form.category, title: form.title, details: form.details, forAi: form.forAi, other: form.other,
  milestones: form.milestones.split('\n').map((s) => s.trim()).filter(Boolean),
  give: bundle(form.coins, form.item), want: bundle(form.want, form.wantItem), cents: Number(form.cents), currency: form.currency, hours: Number(form.hours),
}); };
</script>

<template>
  <form @submit.prevent="send">
    <ChoiceSelect v-model="form.kind" :label="t('trading.kind')" :options="[{ value: 'job', text: t('trading.job') }, { value: 'trade', text: t('trading.trade') }]" />
    <ChoiceSelect v-model="form.category" :label="t('trading.categoryTitle')" :options="marketRules.categories.map((c) => ({ value: c, text: t('trading.category.' + c) }))" />
    <ion-item><ion-input v-model="form.title" :label="t('trading.title')" label-placement="stacked" :maxlength="marketRules.titleMost" /></ion-item>
    <ion-item><ion-textarea v-model="form.details" :label="t('trading.details')" label-placement="stacked" :maxlength="marketRules.detailsMost" auto-grow /></ion-item>
    <ion-item><ion-input v-model="form.coins" type="number" :label="t('trading.coins')" label-placement="stacked" /></ion-item>
    <ChoiceSelect v-model="form.item" :label="t('trading.item')" :options="goods" />
    <ion-item><ion-input v-model="form.count" type="number" :label="t('trading.count')" label-placement="stacked" /></ion-item>
    <template v-if="form.kind === 'trade'">
      <ion-item><ion-input v-model="form.want" type="number" :label="t('trading.want')" label-placement="stacked" /></ion-item>
      <ChoiceSelect v-model="form.wantItem" :label="t('trading.wantItem')" :options="goods" />
    </template>
    <template v-else>
      <template v-if="money">
        <ion-item><ion-input v-model="form.cents" type="number" :label="t('trading.cents')" label-placement="stacked" /></ion-item>
        <ChoiceSelect v-model="form.currency" :label="t('trading.currency')" :options="marketRules.money.currencies.map((c) => ({ value: c, text: c.toUpperCase() }))" />
      </template>
      <ion-item><ion-input v-model="form.hours" type="number" :label="t('trading.hours')" label-placement="stacked" /></ion-item>
      <ion-item><ion-textarea v-model="form.milestones" :label="t('trading.milestones')" label-placement="stacked" auto-grow /></ion-item>
      <ion-item><ion-checkbox v-model="form.forAi">{{ t('trading.forAi') }}</ion-checkbox></ion-item>
    </template>
    <ion-item><ion-input v-model="form.other" :label="t('trading.other')" label-placement="stacked" :maxlength="marketRules.otherMost" /></ion-item>
    <ion-button type="submit">{{ t('trading.post') }}</ion-button>
  </form>
</template>
