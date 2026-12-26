"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { PREFIX, TAGS, IDS, ATTRS, CLASSES, SELECTORS } = ns.constants;

  const buildMainCss = () => `
html {
  --${PREFIX}-icon-color: #0f0f0f;
  --${PREFIX}-btn-hover: rgba(0, 0, 0, 0.1);
  --${PREFIX}-btn-active: rgba(0, 0, 0, 0.14);
  --${PREFIX}-bar-border: rgba(0, 0, 0, 0.1);
  --${PREFIX}-menu-bg: #ffffff;
  --${PREFIX}-menu-shadow: 0 4px 32px 0 rgba(0, 0, 0, 0.1);
  --${PREFIX}-menu-hover: rgba(0, 0, 0, 0.05);
  --${PREFIX}-menu-active: rgba(0, 0, 0, 0.1);
  --${PREFIX}-menu-divider: rgba(0, 0, 0, 0.1);
}
html[dark] {
  --${PREFIX}-icon-color: #f1f1f1;
  --${PREFIX}-btn-hover: rgba(255, 255, 255, 0.1);
  --${PREFIX}-btn-active: rgba(255, 255, 255, 0.16);
  --${PREFIX}-bar-border: rgba(255, 255, 255, 0.1);
  --${PREFIX}-menu-bg: #282828;
  --${PREFIX}-menu-shadow: 0 4px 32px 0 rgba(0, 0, 0, 0.35);
  --${PREFIX}-menu-hover: rgba(255, 255, 255, 0.1);
  --${PREFIX}-menu-active: rgba(255, 255, 255, 0.18);
  --${PREFIX}-menu-divider: rgba(255, 255, 255, 0.2);
}

#${IDS.TOGGLE_BUTTON} {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-right: 8px;
}
#${IDS.TOGGLE_BUTTON} > button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--${PREFIX}-icon-color);
  cursor: pointer;
  outline: none;
}
#${IDS.TOGGLE_BUTTON} > button:hover {
  background-color: var(--${PREFIX}-btn-hover);
}
#${IDS.TOGGLE_BUTTON} > button:focus-visible {
  box-shadow: inset 0 0 0 1px var(--${PREFIX}-icon-color);
}
#${IDS.TOGGLE_BUTTON} > button[aria-pressed="true"] {
  background-color: var(--${PREFIX}-btn-active);
}
#${IDS.TOGGLE_BUTTON} .${PREFIX}-toggle-svg {
  display: block;
  width: 22px;
  height: 22px;
  pointer-events: none;
}
#${IDS.TOGGLE_BUTTON} .${PREFIX}-icon-on,
#${IDS.TOGGLE_BUTTON} > button[aria-pressed="true"] .${PREFIX}-icon-off {
  display: none;
}
#${IDS.TOGGLE_BUTTON} > button[aria-pressed="true"] .${PREFIX}-icon-on {
  display: inline;
}

@keyframes ${CLASSES.TOAST_FADE} {
  0%, 100% { bottom: 96px; opacity: 0; }
  20%, 80% { bottom: 116px; opacity: 1; }
}
#${IDS.TOAST} {
  font-family: Roboto, Arial, sans-serif;
  font-size: 14px;
  line-height: 20px;
  position: fixed;
  bottom: 116px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10000;
  box-shadow: var(--${PREFIX}-menu-shadow);
  background-color: var(--${PREFIX}-menu-bg);
  color: var(--${PREFIX}-icon-color);
  text-align: center;
  white-space: pre;
  border-radius: 8px;
  border: 1px solid var(--${PREFIX}-bar-border);
  padding: 12px 18px;
}
#${IDS.TOAST}.show { animation: ${CLASSES.TOAST_FADE} 4000ms; }

.${PREFIX}-menu-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-right: 12px;
  flex-shrink: 0;
  pointer-events: none;
  color: var(--${PREFIX}-icon-color);
}
.${PREFIX}-menu-icon > svg {
  display: block;
  width: 24px;
  height: 24px;
}

.${CLASSES.NATIVE_MENU_ITEM} {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  cursor: pointer;
  font-family: Roboto, Arial, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--${PREFIX}-icon-color);
  user-select: none;
  white-space: nowrap;
}
.${CLASSES.NATIVE_MENU_SHEET} {
  min-height: 40px;
  padding: 2px 16px;
}
.${CLASSES.NATIVE_MENU_POLYMER} {
  min-height: 36px;
  padding: 0 24px 0 16px;
}
.${CLASSES.NATIVE_MENU_ITEM}:hover {
  background-color: var(--${PREFIX}-menu-hover);
}
.${CLASSES.NATIVE_MENU_ITEM}:active {
  background-color: var(--${PREFIX}-menu-active);
}
.${CLASSES.NATIVE_MENU_ITEM}:focus-visible {
  background-color: var(--${PREFIX}-menu-hover);
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.${CLASSES.NATIVE_MENU_ITEM}[separator="bottom"] {
  position: relative;
  margin-bottom: 17px;
}
.${CLASSES.NATIVE_MENU_ITEM}[separator="bottom"]::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -9px;
  height: 1px;
  background-color: var(--${PREFIX}-menu-divider);
  pointer-events: none;
}

#${IDS.ACTION_BAR} { display: none; }

.${CLASSES.WATCHED_BAR} {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4px;
  background-color: #f00;
  pointer-events: none;
  z-index: 2;
}
`;

  const buildActiveModeCss = () => `
html {
  --${PREFIX}-bar-bg: #ffffff;
  --${PREFIX}-bar-text: #0f0f0f;
  --${PREFIX}-bar-close-color: #606060;
  --${PREFIX}-bar-btn-hover: rgba(0, 0, 0, 0.1);
  --${PREFIX}-bar-btn-active: rgba(0, 0, 0, 0.16);
  --${PREFIX}-bar-shadow: 0 16px 24px 2px rgba(0, 0, 0, 0.1), 0 6px 30px 5px rgba(0, 0, 0, 0.08), 0 8px 10px -5px rgba(0, 0, 0, 0.2);
  --${PREFIX}-selected-bg: rgba(0, 0, 0, 0.06);
  --${PREFIX}-selected-border: rgba(0, 0, 0, 0.24);
  --${PREFIX}-hover-bg: rgba(0, 0, 0, 0.035);
  --${PREFIX}-check-off-color: #606060;
  --${PREFIX}-check-on-color: #0f0f0f;
}
html[dark] {
  --${PREFIX}-bar-bg: #212121;
  --${PREFIX}-bar-text: #ffffff;
  --${PREFIX}-bar-close-color: #aaa;
  --${PREFIX}-bar-btn-hover: rgba(255, 255, 255, 0.2);
  --${PREFIX}-bar-btn-active: rgba(255, 255, 255, 0.28);
  --${PREFIX}-bar-shadow: 0 16px 24px 2px rgba(0, 0, 0, 0.14), 0 6px 30px 5px rgba(0, 0, 0, 0.12), 0 8px 10px -5px rgba(0, 0, 0, 0.4);
  --${PREFIX}-selected-bg: rgba(255, 255, 255, 0.1);
  --${PREFIX}-selected-border: rgba(255, 255, 255, 0.26);
  --${PREFIX}-hover-bg: rgba(255, 255, 255, 0.05);
  --${PREFIX}-check-off-color: #aaa;
  --${PREFIX}-check-on-color: #f1f1f1;
}

html.${CLASSES.OVERLAY} { cursor: wait; }
html.${CLASSES.OVERLAY} > body > ytd-app { opacity: 0.7; pointer-events: none; transition: opacity 0.15s; }

#${IDS.ACTION_BAR} {
  display: block;
  position: fixed;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  box-sizing: border-box;
  min-width: 398px;
  max-width: min(600px, calc(100vw - 32px));
  padding: 15px 20px;
  border-radius: 3px;
  border: 1px solid var(--${PREFIX}-bar-border);
  box-shadow: var(--${PREFIX}-bar-shadow);
  background-color: var(--${PREFIX}-bar-bg);
  color: var(--${PREFIX}-bar-text);
  font-family: Roboto, Arial, sans-serif;
  z-index: 2030;
}
#${IDS.ACTION_BAR}.${CLASSES.LOADING}::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: calc(100% * var(--${PREFIX}-progress-ratio, 0));
  background-color: var(--${PREFIX}-icon-color);
  opacity: 0.75;
  transition: width 0.15s ease;
}
#${IDS.ACTION_BAR} > #content {
  display: flex;
  align-items: center;
  outline: none;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-label {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  flex: 1;
  margin: 0 56px 0 10px;
  font-size: 16px;
  font-weight: 400;
  line-height: 22px;
  color: var(--${PREFIX}-bar-text);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-actions {
  position: relative;
  display: inline-flex;
  align-items: center;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--${PREFIX}-icon-color);
  cursor: pointer;
  outline: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-btn:hover {
  background-color: var(--${PREFIX}-bar-btn-hover);
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-btn:active {
  background-color: var(--${PREFIX}-bar-btn-active);
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-btn:focus-visible {
  box-shadow: inset 0 0 0 1px var(--${PREFIX}-icon-color);
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-btn[disabled] {
  opacity: 0.35;
  pointer-events: none;
  cursor: default;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-btn > svg {
  display: block;
  width: 24px;
  height: 24px;
  pointer-events: none;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-close {
  width: 36px;
  height: 36px;
  margin-left: -6px;
  color: var(--${PREFIX}-bar-close-color);
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-close:hover {
  color: var(--${PREFIX}-icon-color);
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-actions > #select {
  margin-right: 8px;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-actions > #unselect {
  margin-right: 16px;
}
#${IDS.ACTION_BAR} .${PREFIX}-bar-more {
  width: 36px;
  height: 36px;
}
#${IDS.ACTION_BAR}.${CLASSES.BUSY}:not(.${CLASSES.LOADING}) > #content {
  pointer-events: none;
  opacity: 0.5;
}
#${IDS.ACTION_BAR}.${CLASSES.LOADING} .${PREFIX}-bar-actions {
  pointer-events: none;
  opacity: 0.35;
}
#${IDS.ACTION_BAR}.${CLASSES.LOADING} tp-yt-paper-tooltip[for="selection"] {
  display: none;
}

.${CLASSES.BAR_MENU} {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
}
.${CLASSES.BAR_MENU} > #listbox {
  max-height: calc(100vh - 140px);
  overflow-x: hidden;
  overflow-y: auto;
}
.${CLASSES.CONTEXT_MENU} {
  position: absolute;
  z-index: 2030;
  transform:
    translateX(clamp(5vw, var(--x), calc(100vw - 100% - 40px)))
    translateY(clamp(5vh, var(--y), calc(100vh - 100% - 30px + var(--scroll-y))));
}
.${CLASSES.CONTEXT_MENU} > #listbox {
  max-height: calc(100vh - 100px);
  overflow-x: hidden;
  overflow-y: auto;
}
#listbox.${CLASSES.POPUP_MENU} {
  box-sizing: border-box;
  min-width: 128px;
  max-width: 400px;
  border-radius: 12px;
  border: none;
  padding: 8px 0;
  white-space: nowrap;
  box-shadow: var(--${PREFIX}-menu-shadow);
  background-color: var(--${PREFIX}-menu-bg);
  color: var(--${PREFIX}-icon-color);
  backdrop-filter: blur(8px);
  font-family: Roboto, Arial, sans-serif;
}
@media (forced-colors: active) {
  #listbox.${CLASSES.POPUP_MENU} {
    border: 1px solid CanvasText;
  }
}
.${CLASSES.POPUP_MENU_ITEM} > div {
  cursor: pointer;
  min-height: 36px;
  padding: 0 24px 0 16px;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--${PREFIX}-icon-color);
  display: flex;
  align-items: center;
}
.${CLASSES.POPUP_MENU_ITEM} > div:hover {
  background-color: var(--${PREFIX}-menu-hover);
}
.${CLASSES.POPUP_MENU_ITEM} > div:active {
  background-color: var(--${PREFIX}-menu-active);
}
.${CLASSES.POPUP_MENU_ITEM} > div:focus {
  background-color: var(--${PREFIX}-menu-hover);
  outline: 0;
}
.${CLASSES.POPUP_MENU_ITEM} > div:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.${CLASSES.POPUP_MENU_ITEM} > div > yt-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-right: 12px;
  flex-shrink: 0;
  pointer-events: none;
  color: var(--${PREFIX}-icon-color);
}
.${CLASSES.POPUP_MENU_ITEM} > div > span {
  pointer-events: none;
  overflow: hidden;
  text-overflow: ellipsis;
}
.${CLASSES.POPUP_MENU_ITEM}[separator="top"]::before {
  content: "";
  display: block;
  height: 1px;
  background-color: var(--${PREFIX}-menu-divider);
  margin: 8px 0;
}

.${CLASSES.TITLE_CHECK} {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-right: 6px;
  vertical-align: -3px;
  flex-shrink: 0;
  pointer-events: none;
  color: var(--${PREFIX}-check-off-color);
}
.${CLASSES.TITLE_CHECK} > svg {
  display: block;
  width: 100%;
  height: 100%;
  fill: currentColor;
}
.${CLASSES.TITLE_CHECK} .${PREFIX}-check-on { display: none; }
[${ATTRS.SELECTED}] .${CLASSES.TITLE_CHECK} {
  color: var(--${PREFIX}-check-on-color);
}
[${ATTRS.SELECTED}] .${CLASSES.TITLE_CHECK} .${PREFIX}-check-off { display: none; }
[${ATTRS.SELECTED}] .${CLASSES.TITLE_CHECK} .${PREFIX}-check-on { display: block; }

.${CLASSES.TITLE_CHECK_FLOATING} {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 3;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 2px;
  border-radius: 6px;
  background-color: rgba(15, 15, 15, 0.72);
  color: #f1f1f1;
}

.${CLASSES.HIT_LAYER} {
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: 12px;
  cursor: pointer;
  background-color: transparent;
  transition: box-shadow 0.14s ease;
}
.${CLASSES.HIT_LAYER}:focus-visible {
  outline: 2px solid var(--yt-spec-call-to-action, #3ea6ff);
  outline-offset: 2px;
}
.${CLASSES.HIT_LAYER}:focus:not(:focus-visible) {
  outline: 1.5px solid var(--${PREFIX}-selected-border);
  outline-offset: 2px;
}
[${ATTRS.ITEM}] {
  position: relative;
  border-radius: 12px;
  transition: background-color 0.14s ease;
}
[${ATTRS.ITEM}]:hover {
  background-color: var(--${PREFIX}-hover-bg);
}
[${ATTRS.SELECTED}] {
  background-color: var(--${PREFIX}-selected-bg);
}
[${ATTRS.SELECTED}] > .${CLASSES.HIT_LAYER} {
  box-shadow: inset 0 0 0 1px var(--${PREFIX}-selected-border);
}

${SELECTORS.MAIN_PAGE} ytd-search-pyv-renderer { display: none; }
${SELECTORS.MAIN_PAGE} ${SELECTORS.EXCLUDED_ITEM}[${ATTRS.ITEM}] { pointer-events: none; }
${SELECTORS.MAIN_PAGE} ${SELECTORS.EXCLUDED_ITEM} > .${CLASSES.HIT_LAYER} { display: none; }
ytd-radio-renderer,
#content.${TAGS.PLAYLIST_VIDEO},
#dismissible.${TAGS.VIDEO},
#dismissible.${TAGS.RICH_GRID_MEDIA},
#dismissible.${TAGS.GRID_VIDEO},
#dismissible.${TAGS.COMPACT_VIDEO} { pointer-events: none; }
#menu.${TAGS.PLAYLIST_VIDEO},
#menu.${TAGS.VIDEO},
#menu.${TAGS.RICH_GRID_MEDIA},
#menu.${TAGS.GRID_VIDEO},
#menu.${TAGS.COMPACT_VIDEO},
.ytLockupMetadataViewModelMenuButton,
.shortsLockupViewModelHostOutsideMetadataMenu { pointer-events: none; opacity: 0; }
#reorder.${TAGS.PLAYLIST_VIDEO},
#mouseover-overlay.ytd-thumbnail,
#hover-overlays.ytd-thumbnail { display: none; }
#interaction.${TAGS.VIDEO} > .yt-interaction,
#interaction.${TAGS.GRID_VIDEO} > .yt-interaction,
#interaction.${TAGS.COMPACT_VIDEO} > .yt-interaction { border-radius: 12px; }
body { user-select: none; }
#scrubber.${TAGS.REEL_VIDEO} { z-index: 2; }
${TAGS.SHORTS} #shorts-container.${TAGS.SHORTS} { scrollbar-width: auto; }
`;

  const buildClassicGridCss = () => `
:root {
  --${PREFIX}-videos-per-row: 2;
  --${PREFIX}-posts-per-row: 2;
  --${PREFIX}-shorts-per-row: 3;
}
@media (min-width: 700px) {
  :root {
    --${PREFIX}-videos-per-row: 3;
    --${PREFIX}-posts-per-row: 2;
    --${PREFIX}-shorts-per-row: 4;
  }
}
@media (min-width: 1100px) {
  :root {
    --${PREFIX}-videos-per-row: 4;
    --${PREFIX}-posts-per-row: 3;
    --${PREFIX}-shorts-per-row: 5;
  }
}
@media (min-width: 1500px) {
  :root {
    --${PREFIX}-videos-per-row: 5;
    --${PREFIX}-posts-per-row: 3;
    --${PREFIX}-shorts-per-row: 6;
  }
}
@media (min-width: 2000px) {
  :root {
    --${PREFIX}-videos-per-row: 6;
    --${PREFIX}-posts-per-row: 4;
    --${PREFIX}-shorts-per-row: 8;
  }
}
@media (min-width: 2500px) {
  :root {
    --${PREFIX}-videos-per-row: 7;
    --${PREFIX}-posts-per-row: 4;
    --${PREFIX}-shorts-per-row: 9;
  }
}

ytd-rich-grid-renderer,
ytd-rich-shelf-renderer {
  --ytd-rich-grid-items-per-row: var(--${PREFIX}-videos-per-row) !important;
  --ytd-rich-grid-posts-per-row: var(--${PREFIX}-posts-per-row) !important;
  --ytd-rich-grid-slim-items-per-row: var(--${PREFIX}-shorts-per-row) !important;
  --ytd-rich-grid-item-max-width: 360px !important;
}

#contents.ytd-rich-grid-renderer > ytd-rich-grid-row,
#contents.ytd-rich-grid-renderer > ytd-rich-grid-row > #contents {
  display: contents !important;
}

/* Override YouTube's [hidden] on extra Shorts cards so shelves have no trailing empty slot */
@media (min-width: 700px) {
  ytd-rich-shelf-renderer[is-shorts]:not([is-expanded]) #contents > ytd-rich-item-renderer[is-slim-media][hidden]:nth-child(-n + 4) {
    display: flex !important;
  }
}
@media (min-width: 1100px) {
  ytd-rich-shelf-renderer[is-shorts]:not([is-expanded]) #contents > ytd-rich-item-renderer[is-slim-media][hidden]:nth-child(-n + 5) {
    display: flex !important;
  }
}
@media (min-width: 1500px) {
  ytd-rich-shelf-renderer[is-shorts]:not([is-expanded]) #contents > ytd-rich-item-renderer[is-slim-media][hidden]:nth-child(-n + 6) {
    display: flex !important;
  }
}
@media (min-width: 2000px) {
  ytd-rich-shelf-renderer[is-shorts]:not([is-expanded]) #contents > ytd-rich-item-renderer[is-slim-media][hidden]:nth-child(-n + 8) {
    display: flex !important;
  }
}
@media (min-width: 2500px) {
  ytd-rich-shelf-renderer[is-shorts]:not([is-expanded]) #contents > ytd-rich-item-renderer[is-slim-media][hidden]:nth-child(-n + 9) {
    display: flex !important;
  }
}

grid-shelf-view-model:has(ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model) .ytGridShelfViewModelGridShelfContainer {
  display: flex !important;
  flex-wrap: wrap !important;
}
grid-shelf-view-model:has(ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model) .ytGridShelfViewModelGridShelfRow {
  display: contents !important;
}
grid-shelf-view-model:has(ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model) .ytGridShelfViewModelGridShelfItem {
  width: calc(100% / var(--${PREFIX}-shorts-per-row) - 8px) !important;
  flex: 0 0 calc(100% / var(--${PREFIX}-shorts-per-row) - 8px) !important;
  margin-inline: 0 8px !important;
  margin-bottom: 16px !important;
}

ytd-watch-flexy {
  --ytd-watch-compact-thumbnail-width: 168px !important;
}
#secondary #related ytd-item-section-renderer {
  --ytd-item-section-item-margin: 8px !important;
}
#secondary #related yt-lockup-view-model .ytLockupViewModelContentImage,
#secondary #related yt-lockup-view-model .yt-lockup-view-model__content-image {
  width: 168px !important;
  min-width: 168px !important;
  max-width: 168px !important;
  padding-right: 8px !important;
}
`;

  class StyleManager {
    #mainEl = null;
    #modeEl = null;
    #gridEl = null;

    #appendStyle(id, css) {
      const style = document.createElement("style");
      style.id = id;
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
      return style;
    }

    mountMain() {
      if (!this.#mainEl) {
        this.#mainEl = this.#appendStyle(IDS.MAIN_STYLE, buildMainCss());
      }
    }

    setModeActive(active) {
      if (!active && !this.#modeEl) {
        return;
      }
      this.#modeEl ||= this.#appendStyle(IDS.MODE_STYLE, buildActiveModeCss());
      this.#modeEl.sheet.disabled = !active;
    }

    setClassicGrid(enabled) {
      if (!enabled && !this.#gridEl) {
        return;
      }
      this.#gridEl ||= this.#appendStyle(IDS.GRID_STYLE, buildClassicGridCss());
      this.#gridEl.sheet.disabled = !enabled;
    }

    destroy() {
      this.#mainEl?.remove();
      this.#modeEl?.remove();
      this.#gridEl?.remove();
      this.#mainEl = null;
      this.#modeEl = null;
      this.#gridEl = null;
    }
  }

  ns.StyleManager = StyleManager;
})();
