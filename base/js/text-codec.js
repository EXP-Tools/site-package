(() => {
  'use strict';

  const type = document.querySelector('[data-codec]').dataset.codec;
  const input = document.getElementById('codec-input');
  const output = document.getElementById('codec-output');
  const status = document.getElementById('tool-status');
  const entity = document.createElement('textarea');
  const escapes = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

  function encodeBase64(value) {
    const bytes = new TextEncoder().encode(value);
    const chunks = [];
    for (let cursor = 0; cursor < bytes.length; cursor += 32768) {
      chunks.push(String.fromCharCode(...bytes.subarray(cursor, cursor + 32768)));
    }
    return btoa(chunks.join(''));
  }

  const codecs = {
    html: {
      encode: value => value.replace(/[&<>"']/g, character => escapes[character]),
      decode: value => value.replace(/&(?:#[xX][0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, match => {
        entity.innerHTML = match;
        return entity.value;
      }),
    },
    base64: {
      encode: encodeBase64,
      decode: value => {
        const normalized = value.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(normalized), byte => byte.charCodeAt(0));
        return new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes);
      },
    },
  };

  document.querySelectorAll('[data-operation]').forEach(button => {
    button.addEventListener('click', () => {
      const operation = button.dataset.operation;
      delete status.dataset.error;
      if (!input.value.length) {
        output.value = '';
        status.textContent = '请输入要转换的内容。';
        input.focus();
        return;
      }
      try {
        output.value = codecs[type][operation](input.value);
        status.textContent = `${operation === 'encode' ? '编码' : '解码'}完成。`;
      } catch {
        output.value = '';
        status.dataset.error = 'true';
        status.textContent = '无法转换。请检查 Base64 格式，并确认解码后的内容是 UTF-8 文本。';
      }
    });
  });

  document.getElementById('clear-codec').addEventListener('click', () => {
    input.value = '';
    output.value = '';
    status.textContent = '';
    delete status.dataset.error;
    input.focus();
  });
})();
