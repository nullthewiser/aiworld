<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { IonButton, IonInput, IonItem, IonLabel, IonToggle } from '@ionic/vue';
import FriendPets from './FriendPets.vue';
import ReportForm from './ReportForm.vue';
import { act, store } from './store';

const { t } = useI18n();
const name = ref('');
const open = ref('');
const reporting = ref('');
const friends = computed(() => store.me?.friends ?? []);
const states = ['', 'requestSent', 'wantsYou', 'blocked'];

const add = (username: string) => act('friend_add', { username }, t('done'));
const block = (username: string) => act('friend_block', { username }, t('done'));
const remove = (username: string) => act('friend_remove', { username }, t('done'));
const accept = (petId: string) => act('pet_accept', { petId }, t('done'));
const board = (leaderboard: boolean) => { if (leaderboard !== store.me?.leaderboard) void act('prefs_set', { leaderboard }); };
</script>

<template>
  <p v-if="store.local">{{ t('alone') }}</p>
  <template v-else>
  <p>{{ t('code', { code: store.me?.username ?? '' }) }}</p>
  <ion-item>
    <ion-input v-model="name" :label="t('addFriend')" />
    <ion-button slot="end" :disabled="!name" @click="add(name.trim())">{{ t('add') }}</ion-button>
  </ion-item>
  <template v-if="store.me?.invites.length">
    <h3>{{ t('invitesTitle') }}</h3>
    <ion-item v-for="i in store.me.invites" :key="i.petId">
      <ion-label>{{ t('inviteFrom', { from: i.from, pet: i.petName }) }}</ion-label>
      <ion-button slot="end" @click="accept(i.petId)">{{ t('accept') }}</ion-button>
    </ion-item>
  </template>
  <p v-if="!friends.length">{{ t('noFriends') }}</p>
  <div v-else>
    <template v-for="f in friends" :key="f.userId">
      <ion-item>
        <ion-label>{{ f.username }}<p v-if="states[f.state]">{{ t(states[f.state] ?? '') }}</p></ion-label>
        <ion-button v-if="f.state === 2" slot="end" @click="add(f.username)">{{ t('accept') }}</ion-button>
        <ion-button v-if="f.state === 0" slot="end" @click="open = open === f.username ? '' : f.username">{{ t('seePets') }}</ion-button>
        <ion-button v-if="f.state !== 3" slot="end" fill="clear" color="danger" @click="block(f.username)">{{ t('block') }}</ion-button>
        <ion-button slot="end" fill="clear" @click="remove(f.username)">{{ t('remove') }}</ion-button>
        <ion-button slot="end" fill="clear" @click="reporting = reporting === f.username ? '' : f.username">{{ t('report') }}</ion-button>
      </ion-item>
      <FriendPets v-if="open === f.username && f.state === 0" :username="f.username" />
      <ReportForm v-if="reporting === f.username" :username="f.username" @sent="reporting = ''" />
    </template>
  </div>
  <h3>{{ t('boardTitle') }}</h3>
  <ion-item><ion-toggle :checked="store.me?.leaderboard" @ion-change="board($event.detail.checked)">{{ t('showMe') }}</ion-toggle></ion-item>
  <ol>
    <li v-for="row in store.me?.board" :key="row.username">{{ row.username }}: {{ row.score }}<span v-if="row.scripted"> · {{ t('scripted') }}</span></li>
  </ol>
  </template>
</template>
