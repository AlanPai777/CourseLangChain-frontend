<template>
  <AppModal :open="!!pending" :title="pending?.title ?? ''" size="sm" @close="settle(false)">
    <p v-if="pending?.body" class="text-gray-600">{{ pending.body }}</p>
    <template #footer>
      <!-- 焦點預設停在「取消」:誤按 Enter 不會直接清掉資料 -->
      <button type="button" class="btn" autofocus @click="settle(false)">
        {{ pending?.cancelText ?? "取消" }}
      </button>
      <button
        type="button"
        class="btn"
        :class="pending?.danger ? 'btn-danger' : 'btn-primary'"
        @click="settle(true)"
      >
        {{ pending?.confirmText }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import AppModal from "./AppModal.vue";
import { useConfirm } from "../composables/useConfirm";

const { pending, settle } = useConfirm();
</script>
