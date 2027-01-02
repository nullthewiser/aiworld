<script setup lang="ts">
// What others see about you when you send a proposal.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem } from '@ionic/vue';
import { marketRules, type Profile } from '@creature/domain';

const props = defineProps<{ profile: Profile }>();
const emit = defineEmits<{ save: [fields: { headline: string; skills: string }] }>();
const { t, n } = useI18n();
const headline = ref(props.profile.headline);
const skills = ref(props.profile.skills);
</script>

<template>
  <h3>{{ t('trading.profile') }}</h3>
  <p>{{ profile.ratings ? `${n(profile.stars / profile.ratings, { maximumFractionDigits: 1 })} ★ (${profile.ratings})` : t('trading.noReviews') }}</p>
  <ion-item><ion-input v-model="headline" :label="t('trading.headline')" label-placement="stacked" :maxlength="marketRules.headlineMost" /></ion-item>
  <ion-item><ion-input v-model="skills" :label="t('trading.skills')" label-placement="stacked" :maxlength="marketRules.skillsMost" /></ion-item>
  <ion-button fill="outline" @click="emit('save', { headline, skills })">{{ t('trading.saveProfile') }}</ion-button>
</template>
