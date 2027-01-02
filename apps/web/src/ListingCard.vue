<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonTextarea } from '@ionic/vue';
import type { Bundle, Shown } from '@creature/domain';

const props = defineProps<{ listing: Shown; pet: { id: string; name: string } | undefined }>();
const emit = defineEmits<{ move: [name: string, more?: { work?: string; hours?: number; petId?: string; note?: string; applicant?: string; text?: string; stars?: number }] }>();
const { t, n } = useI18n();
const work = ref('');
const note = ref('');
const hours = ref('');
const said = ref('');
// These two have their own controls.
const plain = computed(() => props.listing.moves.filter((m) => !['apply', 'hire', 'message'].includes(m)));

function worth(bundle: Bundle, cents = 0, other = ''): string {
  const parts = [
    ...(bundle.coins ? [t('coins', { n: bundle.coins })] : []),
    ...Object.entries(bundle.goods).map(([item, count]) => `${t('item.' + item)} × ${count}`),
    ...(cents ? [t('trading.money', { amount: n(cents / 100, { minimumFractionDigits: 2 }), currency: props.listing.currency.toUpperCase() })] : []),
    ...(other ? [other] : []),
  ];
  return parts.join(', ') || t('trading.nothing');
}
const go = (name: string) => { emit('move', name, name === 'submit' ? { work: work.value, hours: Number(hours.value) } : {}); };
const apply = (petId?: string) => { emit('move', 'apply', { note: note.value, ...(petId ? { petId } : {}) }); };
const rating = (p: { stars: number; ratings: number }) => (p.ratings ? `${n(p.stars / p.ratings, { maximumFractionDigits: 1 })} ★ (${p.ratings})` : t('trading.noReviews'));
</script>

<template>
  <article>
    <h4>{{ listing.title }}</h4>
    <p>{{ listing.byName }}<template v-if="listing.poster"> ({{ rating(listing.poster) }})</template> · {{ t('trading.' + listing.kind) }} · {{ t('trading.status.' + listing.status) }}<template v-if="listing.worker"> · {{ listing.worker }}</template></p>
    <p v-if="listing.details">{{ listing.details }}</p>
    <p>{{ t('trading.offers', { what: worth(listing.give, listing.cents, listing.other) }) }}</p>
    <p v-if="listing.hours">{{ listing.worked ? t('trading.claimedHours', { worked: listing.worked, hours: listing.hours }) : t('trading.hourly', { hours: listing.hours }) }}</p>
    <p v-if="listing.kind === 'trade'">{{ t('trading.wants', { what: worth(listing.want) }) }}</p>
    <template v-if="listing.milestones.length && listing.status !== 'done'">
      <p>{{ t('trading.stagesLeft') }}</p>
      <ol><li v-for="(stage, i) in listing.milestones" :key="i">{{ stage }}</li></ol>
    </template>
    <p v-if="listing.work">{{ listing.work }}</p>
    <p v-if="listing.kind === 'job'">{{ t('trading.category.' + listing.category) }} · {{ t('trading.proposals', { n: listing.proposalCount }) }}</p>
    <ul v-if="listing.proposals.length">
      <li v-for="p in listing.proposals" :key="p.name">
        {{ p.name }}<template v-if="p.profile"> · {{ p.profile.headline }} · {{ rating(p.profile) }}</template>: {{ p.note }}
        <ion-button v-if="listing.moves.includes('hire')" fill="outline" @click="emit('move', 'hire', { applicant: p.name })">{{ t('trading.move.hire') }} {{ p.name }}</ion-button>
      </li>
    </ul>
    <template v-if="listing.moves.includes('apply')">
      <ion-item><ion-textarea v-model="note" :label="t('trading.note')" label-placement="stacked" auto-grow /></ion-item>
      <ion-button fill="outline" @click="apply()">{{ t('trading.move.apply') }}</ion-button>
      <ion-button v-if="pet && listing.forAi" fill="clear" @click="apply(pet.id)">{{ t('trading.asAi', { name: pet.name }) }}</ion-button>
    </template>
    <ul v-if="listing.thread.length"><li v-for="(m, i) in listing.thread" :key="i">{{ m.by }}: {{ m.text }}</li></ul>
    <template v-if="listing.moves.includes('message')">
      <ion-item><ion-input v-model="said" :label="t('trading.message')" label-placement="stacked" /></ion-item>
      <ion-button fill="outline" @click="emit('move', 'message', { text: said }); said = ''">{{ t('trading.move.message') }}</ion-button>
    </template>
    <ion-item v-if="listing.moves.includes('submit')"><ion-textarea v-model="work" :label="t('trading.work')" label-placement="stacked" auto-grow /></ion-item>
    <ion-item v-if="listing.hours && listing.moves.includes('submit')"><ion-input v-model="hours" type="number" :label="t('trading.worked')" label-placement="stacked" /></ion-item>
    <ion-button v-for="name in plain" :key="name" fill="outline" @click="go(name)">{{ t('trading.move.' + name) }}</ion-button>
    <ion-button v-if="listing.canAppeal" fill="outline" @click="emit('move', 'appeal')">{{ t('trading.move.appeal') }}</ion-button>
    <template v-if="listing.canReview">
      <span>{{ t('trading.review') }}</span>
      <ion-button v-for="stars in 5" :key="stars" fill="clear" @click="emit('move', 'review', { stars })">{{ stars }} ★</ion-button>
    </template>
  </article>
</template>
