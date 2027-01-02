<script setup lang="ts">
// Jobs and trades with other players and their AI, and the bag of goods they are made with.
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { items, marketRules, type MarketView } from '@creature/domain';
import ListingCard from './ListingCard.vue';
import ListingForm from './ListingForm.vue';
import ProfileForm from './ProfileForm.vue';
import ChoiceSelect from './ChoiceSelect.vue';
import { call } from './api';
import { explain, refresh, store } from './store';

const { t } = useI18n();
const view = ref<MarketView>();
const pet = computed(() => store.me?.pets[0]);
const category = ref('');
const search = ref('');
// Staff also get the disputes as their own short list.
const queue = computed(() => (store.me?.role === 'player' ? [] : [{ value: 'disputes', text: t('trading.queue') }]));
const categories = computed(() => [{ value: '', text: t('trading.all') }, ...queue.value, ...marketRules.categories.map((value) => ({ value, text: t('trading.category.' + value) }))]);
const found = computed(() => (view.value?.listings ?? []).filter((l) =>
  (category.value === 'disputes' ? l.disputed === true : !category.value || l.category === category.value) && `${l.title} ${l.details}`.toLowerCase().includes(search.value.toLowerCase())));

async function run(work: () => Promise<MarketView>): Promise<void> {
  store.status = '';
  try {
    view.value = await work();
    if (view.value.url) globalThis.open(view.value.url, '_blank', 'noopener');
    await refresh();
  } catch (e) {
    explain(e);
  }
}
// An appeal goes to the staff's appeals list, naming the listing.
async function appeal(listing: { id: string; title: string }): Promise<void> {
  store.status = '';
  try {
    await call('commons_do', { collection: 'appeals', move: 'add', fields: { body: `${listing.title} (${listing.id})` } });
    store.status = t('done');
  } catch (e) {
    explain(e);
  }
}
const act = (move: string, more: object = {}) => run(() => call('market_do', { move, ...more }));
onMounted(() => run(() => call('market_list', {})));
</script>

<template>
  <template v-if="view">
    <p>{{ t('trading.have', { coins: view.coins }) }}</p>
    <p v-if="view.money === 'test'" role="note">{{ t('trading.testMoney') }}</p>
    <ion-button v-if="view.money !== 'off'" fill="outline" @click="act('payouts')">{{ t('trading.payouts') }}</ion-button>
    <ProfileForm :profile="view.profile" @save="act('profile', { fields: $event })" />
    <h3>{{ t('trading.bag') }}</h3>
    <p v-if="!Object.values(view.bag).some(Boolean)">{{ t('trading.empty') }}</p>
    <div v-for="(_, item) in items" :key="item">
      <span>{{ t('item.' + item) }}: {{ view.bag[item] ?? 0 }}</span>
      <ion-button fill="clear" @click="act('buy', { item })">{{ t('trading.buy') }} ({{ items[item]!.price }})</ion-button>
      <ion-button v-if="pet && view.bag[item]" fill="clear" @click="act('use', { item, petId: pet.id })">{{ t('trading.use', { name: pet.name }) }}</ion-button>
    </div>
    <ListingForm :money="view.money !== 'off'" @post="act('post', { fields: $event })" />
    <ChoiceSelect v-model="category" :label="t('trading.categoryTitle')" :options="categories" />
    <ion-item><ion-input v-model="search" :label="t('trading.search')" /></ion-item>
    <p v-if="!found.length">{{ t('trading.none') }}</p>
    <ListingCard v-for="listing in found" :key="listing.id" :listing="listing" :pet="pet" @move="(move, more) => (move === 'appeal' ? appeal(listing) : act(move, { id: listing.id, ...more }))" />
  </template>
</template>
