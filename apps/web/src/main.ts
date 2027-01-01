import { createApp } from 'vue';
import { IonicVue } from '@ionic/vue';
import '@ionic/vue/css/core.css';
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/typography.css';
import { createI18n } from 'vue-i18n';
import { createWebHashHistory } from 'vue-router';
import { watchEffect } from 'vue';
import App from './App.vue';
import { messages } from './messages.ts';
import { settings } from './settings.ts';
import { screenRouter } from './screens.ts';

const i18n = createI18n({ legacy: false, locale: settings.language, fallbackLocale: 'en', messages });
watchEffect(() => { i18n.global.locale.value = settings.language as 'en'; document.documentElement.lang = settings.language; });
createApp(App).use(IonicVue).use(i18n).use(screenRouter(createWebHashHistory())).mount('#app');
