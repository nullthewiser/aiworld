<script setup lang="ts">
// The first thing seen on your own computer, before there is a character.
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { localAi } from './api';
import { PATHS } from './screens';

const { t } = useI18n();
const silent = ref(false);
onMounted(async () => { silent.value = (await localAi())?.running === false; });
</script>

<template>
  <h2>{{ t('welcome.title') }}</h2>
  <p>{{ t('welcome.start') }}</p>
  <p v-if="silent" role="note">{{ t('welcome.noAi') }}</p>
  <p><RouterLink :to="PATHS.create">{{ t('welcome.create') }}</RouterLink></p>
  <p><RouterLink :to="PATHS.settings">{{ t('welcome.settings') }}</RouterLink></p>
</template>
