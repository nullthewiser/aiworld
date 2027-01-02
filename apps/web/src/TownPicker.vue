<script setup lang="ts">
// The towns that come with the game, and the way back to the standard one.
import { useI18n } from 'vue-i18n';
import { chosenTown, readyTowns, showTown, visitTown } from './towns';

const { t } = useI18n();
const own = chosenTown();
</script>

<template>
  <p>{{ t('town.gallery') }}</p>
  <button v-for="id in readyTowns" :key="id" type="button" @click="visitTown(id)">{{ t('town.named.' + id) }}</button>
  <button v-if="own" type="button" @click="showTown(undefined)">{{ t('town.standard') }}</button>
</template>
