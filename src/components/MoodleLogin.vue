<template>
  <!-- 後端沒啟用 Moodle 就完全不顯示:不給使用者一個按了只會失敗的按鈕 -->
  <template v-if="status.enabled">
    <button type="button" class="btn btn-ghost" @click="isOpen = true">
      <Icon
        :icon="status.connected ? 'mingcute:check-circle-line' : 'mingcute:book-5-line'"
        class="h-5 w-5"
        :class="{ 'text-success': status.connected }"
        aria-hidden="true"
      />
      {{ status.connected ? "Moodle 已連結" : "連結 Moodle" }}
    </button>

    <AppModal :open="isOpen" title="連結 Moodle" size="sm" @close="isOpen = false">
      <div class="flex flex-col gap-4">
        <template v-if="!status.connected">
          <p class="text-gray-600">
            用你的 iNCCU 帳號（學號 + 入口網站密碼）連結，就能問「我這週有哪些作業還沒交」「這門課我拿幾分」。
          </p>

          <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
            <div class="field">
              <label for="moodle-username" class="field-label">學號</label>
              <input
                id="moodle-username"
                v-model="username"
                class="input"
                type="text"
                inputmode="numeric"
                autocomplete="username"
                :aria-invalid="!!usernameError"
                aria-describedby="moodle-username-error"
                :disabled="busy"
                @blur="usernameTouched = true"
              />
              <p v-if="usernameError" id="moodle-username-error" class="field-error">
                <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
                <span>{{ usernameError }}</span>
              </p>
            </div>
            <div class="field">
              <label for="moodle-password" class="field-label">iNCCU 密碼</label>
              <input
                id="moodle-password"
                v-model="password"
                class="input"
                type="password"
                autocomplete="current-password"
                :aria-invalid="!!passwordError"
                aria-describedby="moodle-password-error moodle-lock-hint"
                :disabled="busy"
                @blur="passwordTouched = true"
              />
              <p v-if="passwordError" id="moodle-password-error" class="field-error">
                <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
                <span>{{ passwordError }}</span>
              </p>
              <p id="moodle-lock-hint" class="field-hint">
                密碼連續打錯 5 次，學校會鎖住帳號 15 分鐘；這裡錯 3 次就會先擋下來。
              </p>
            </div>

            <p v-if="error" class="ui-alert ui-alert-danger" role="alert">
              <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
              <span>{{ error }}</span>
            </p>

            <button class="btn btn-primary" type="submit" :disabled="busy">
              <span v-if="busy" class="loading loading-spinner loading-sm" aria-hidden="true"></span>
              {{ busy ? "連結中…" : "連結 Moodle" }}
            </button>
          </form>
        </template>

        <template v-else>
          <p class="ui-alert ui-alert-success" role="status">
            <Icon icon="mingcute:check-circle-line" class="h-5 w-5" aria-hidden="true" />
            <span>已連結：<span class="font-mono">{{ status.username }}</span></span>
          </p>
          <p v-if="status.message" class="text-gray-600">{{ status.message }}</p>
          <div>
            <button type="button" class="btn" @click="disconnect">
              <Icon icon="mingcute:exit-line" class="h-5 w-5" aria-hidden="true" />
              中斷連結
            </button>
          </div>
        </template>

        <!-- 隱私聲明:連結前後都顯示 -->
        <p class="text-xs text-gray-600 border-t border-gray-200 pt-3">
          <Icon icon="mingcute:lock-line" class="h-4 w-4 inline align-text-bottom" aria-hidden="true" />
          密碼<span class="font-medium">不會存在這台瀏覽器</span>，也不會寫進資料庫或紀錄檔。
          它只留在這段對話的伺服器記憶體裡，用來替你登入 Moodle 查資料；按「中斷連結」、
          開新對話或伺服器重啟就消失。助理看不到你的密碼，也不該要求你在對話裡輸入密碼。
        </p>
      </div>
    </AppModal>
  </template>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Icon } from "@iconify/vue";
import AppModal from "./AppModal.vue";
import { useMoodle } from "../composables/useMoodle";
import { useToast } from "../composables/useToast";

const { status, busy, error, refresh, login, logout } = useMoodle();
const { show: toast } = useToast();

const isOpen = ref(false);
const username = ref("");
const password = ref("");

// 離開欄位(blur)才驗證,打字途中不報錯;按送出時兩個都檢查
const usernameTouched = ref(false);
const passwordTouched = ref(false);
const usernameError = computed(() => {
  if (!usernameTouched.value) return "";
  const v = username.value.trim();
  if (!v) return "請輸入學號";
  if (!/^\d{9}$/.test(v)) return "學號應為 9 位數字，例如 110703001";
  return "";
});
const passwordError = computed(() =>
  passwordTouched.value && !password.value ? "請輸入 iNCCU 密碼" : ""
);

const submit = async () => {
  usernameTouched.value = true;
  passwordTouched.value = true;
  // 格式不對就不送:省下一次會被學校算進鎖定次數的嘗試
  if (usernameError.value || passwordError.value) return;
  const ok = await login(username.value.trim(), password.value);
  // 不論成敗都立刻清掉密碼,不留在記憶體與 DOM 裡
  password.value = "";
  passwordTouched.value = false;
  if (ok) {
    username.value = "";
    usernameTouched.value = false;
    isOpen.value = false;
    toast("已連結 Moodle，現在可以問作業和成績了");
  }
};

const disconnect = async () => {
  await logout();
  toast("已中斷 Moodle 連結", { tone: "info" });
};

onMounted(refresh);
</script>
