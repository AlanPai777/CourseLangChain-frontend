<template>
  <!-- 有對話框開著時搬進對話框裡(見 useModalStack),否則放在 body -->
  <Teleport :to="modalTop ?? 'body'">
    <section class="app-toast-host" aria-label="通知">
      <TransitionGroup name="app-toast" tag="ul" class="app-toast-list" aria-live="polite">
        <li
          v-for="t in toasts"
          :key="t.id"
          class="app-toast"
          @mouseenter="pause(t.id)"
          @mouseleave="resume(t.id)"
          @focusin="pause(t.id)"
          @focusout="resume(t.id)"
        >
          <Icon :icon="ICON[t.tone]" class="h-5 w-5 app-toast-icon" :class="`is-${t.tone}`" aria-hidden="true" />
          <span class="grow">{{ t.text }}</span>
          <button
            v-if="t.action"
            type="button"
            class="app-toast-action"
            @click="t.action.run(); dismiss(t.id)"
          >
            {{ t.action.label }}
          </button>
          <button type="button" class="app-toast-close" aria-label="關閉通知" @click="dismiss(t.id)">
            <Icon icon="mingcute:close-line" class="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      </TransitionGroup>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { useToast } from "../composables/useToast";
import { useModalStack } from "../composables/useModalStack";

const { toasts, dismiss, pause, resume } = useToast();
const { top: modalTop } = useModalStack();

const ICON = {
  success: "mingcute:check-circle-fill",
  info: "mingcute:information-fill",
  danger: "mingcute:warning-fill",
} as const;
</script>

<style scoped>
/* class 都加 app- 前綴:daisyUI 自己有 .toast 元件(固定在右下角),撞名會被套上它的樣式 */
.app-toast-host {
  position: fixed;
  top: var(--space-16);
  right: var(--space-4);
  z-index: 60;
  width: min(24rem, calc(100vw - 2 * var(--space-4)));
  pointer-events: none;
}
.app-toast-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
/* 反白配色(深底淺字):跟頁面拉開層級,一眼看得出是「剛剛發生的事」 */
.app-toast {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-2) var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-gray-900);
  color: var(--color-gray-0);
  font-size: var(--text-sm);
  box-shadow: var(--shadow-lg);
  pointer-events: auto;
}
.app-toast-icon {
  flex: none;
}
.app-toast-icon.is-success {
  color: var(--color-success);
}
.app-toast-icon.is-info {
  color: var(--color-info);
}
.app-toast-icon.is-danger {
  color: var(--color-danger);
}
.app-toast-action {
  flex: none;
  min-height: var(--control-h-sm);
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  color: inherit;
  font-weight: var(--weight-bold);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.app-toast-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--control-h-sm);
  height: var(--control-h-sm);
  border-radius: var(--radius-sm);
  color: inherit;
}
.app-toast-action:hover,
.app-toast-close:hover {
  background-color: var(--color-gray-600);
  color: var(--color-gray-0);
}
@media (max-width: 767px), (pointer: coarse) {
  .app-toast-action,
  .app-toast-close {
    min-height: var(--control-h-touch);
    min-width: var(--control-h-touch);
  }
}
@media (max-width: 639px) {
  .app-toast-host {
    top: var(--space-2);
    right: var(--space-2);
    width: calc(100vw - 2 * var(--space-2));
  }
}
.app-toast-enter-active,
.app-toast-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
}
.app-toast-enter-from,
.app-toast-leave-to {
  opacity: 0;
  transform: translateY(calc(-1 * var(--space-2)));
}
</style>
