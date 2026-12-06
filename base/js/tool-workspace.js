"use strict";

document.querySelectorAll('[data-copy]').forEach(button => {
  button.addEventListener('click', async () => {
    const field = document.querySelector(button.dataset.copy);
    const status = document.querySelector(button.dataset.status);
    delete status.dataset.error;
    if (!field.value.length) {
      status.textContent = '暂无可复制的内容。';
      return;
    }
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = '已复制。';
    } catch {
      field.focus();
      field.select();
      status.textContent = '内容已选中，可使用系统复制快捷键。';
    }
  });
});
