"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { TRUSTED_POLICY_NAME, IDS, CLASSES, SELECTORS } = ns.constants;

  const trustedPolicy =
    typeof trustedTypes !== "undefined"
      ? trustedTypes.createPolicy(TRUSTED_POLICY_NAME, {
          createHTML: (html) => html,
        })
      : { createHTML: (html) => html };

  const toHTML = (html) => trustedPolicy.createHTML(html);
  const qs = (selector, root = document) => root.querySelector(selector);
  const qsa = (selector, root = document) => root.querySelectorAll(selector);

  const stopEvent = (event) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  const isShiftOnly = (event) =>
    event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;

  const isCtrlOnly = (event) =>
    event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const parseInteger = (text) => +text?.replace(/[^0-9]/g, "");

  const parseDurationToSeconds = (text) =>
    text
      ?.split(":")
      .reverse()
      .map(Number)
      .reduce((total, part, index) => total + part * 60 ** index, 0) || 0;

  const findAndMap = (array, mapper) => {
    if (!Array.isArray(array)) {
      return undefined;
    }
    for (const item of array) {
      const result = mapper(item);
      if (result) {
        return result;
      }
    }
    return undefined;
  };

  const isTextInputFocused = () => {
    const active = document.activeElement;
    if (!active) {
      return false;
    }
    return Boolean(
      active.isContentEditable || active.matches?.(SELECTORS.TEXT_INPUTS)
    );
  };

  const waitForElement = (selector, signal) =>
    new Promise((resolve) => {
      const existing = qs(selector);
      if (existing) {
        resolve(existing);
        return;
      }
      if (signal?.aborted) {
        return;
      }

      const observer = new MutationObserver(() => {
        const found = qs(selector);
        if (found) {
          observer.disconnect();
          resolve(found);
        }
      });
      signal?.addEventListener("abort", () => observer.disconnect(), {
        once: true,
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
    });

  const copyTextToClipboard = async (text) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}

    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.cssText =
        "position:fixed;top:-9999px;left:-9999px;opacity:0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  };

  const showToast = (message) => {
    for (const existing of qsa(`#${IDS.TOAST}`)) {
      if (existing.textContent === message) {
        return;
      }
    }

    const toast = document.createElement("div");
    toast.id = IDS.TOAST;
    toast.textContent = message;
    toast.className = "show";
    document.body.appendChild(toast);

    toast.addEventListener("animationend", function onEnd(event) {
      if (event.animationName === CLASSES.TOAST_FADE) {
        toast.removeEventListener("animationend", onEnd);
        toast.remove();
      }
    });
  };

  ns.dom = Object.freeze({
    toHTML,
    qs,
    qsa,
    stopEvent,
    isShiftOnly,
    isCtrlOnly,
    sleep,
    parseInteger,
    parseDurationToSeconds,
    findAndMap,
    isTextInputFocused,
    waitForElement,
    copyTextToClipboard,
    showToast,
  });
})();
