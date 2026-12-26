"use strict";

((doc) => {
  const ext = globalThis.browser ?? globalThis.chrome;
  if (!ext) {
    return;
  }

  for (const el of doc.querySelectorAll("[data-i18n]")) {
    const text = ext.i18n.getMessage(el.dataset.i18n);
    if (text) {
      el.textContent = text;
    }
  }

  const inputs = new Map(
    [...doc.querySelectorAll('input[type="checkbox"][id]')].map((el) => [
      el.id,
      el,
    ])
  );

  const onOptionChange = (event) => {
    const input = inputs.get(event.target.id);
    if (!input) {
      return;
    }
    if (input.checked) {
      ext.storage.local.set({ [input.id]: true });
    } else {
      ext.storage.local.remove(input.id);
    }
  };

  ext.storage.onChanged.addListener((changes) => {
    for (const [key, change] of Object.entries(changes)) {
      const input = inputs.get(key);
      if (input) {
        input.checked = Boolean(change.newValue);
      }
    }
  });

  ext.storage.local.get([...inputs.keys()]).then((stored) => {
    for (const [id, input] of inputs) {
      input.checked = Boolean(stored[id]);
    }
    doc.addEventListener("change", onOptionChange, true);
  });
})(document);
