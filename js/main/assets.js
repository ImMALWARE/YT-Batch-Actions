"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { PREFIX, CLASSES } = ns.constants;

  const TOGGLE_ICON_SVG =
    `<svg class="${PREFIX}-toggle-svg" viewBox="0 0 24 24" width="22" height="22" focusable="false" aria-hidden="true">` +
    `<g class="${PREFIX}-icon-off" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="6.75" y="2.75" width="14.5" height="14.5" rx="2.25"/>` +
    `<path d="M10.25 10l2.4 2.4 4.85-4.85"/>` +
    `<path d="M17.25 21.25H5A2.25 2.25 0 012.75 19V6.75"/>` +
    `</g>` +
    `<g class="${PREFIX}-icon-on" fill="currentColor">` +
    `<path fill-rule="evenodd" d="M8.5 2h11A2.5 2.5 0 0122 4.5v11a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 016 15.5v-11A2.5 2.5 0 018.5 2Zm8.78 5.22a.75.75 0 010 1.06l-4.5 4.5a.75.75 0 01-1.06 0l-2.25-2.25a.75.75 0 111.06-1.06l1.72 1.72 3.97-3.97a.75.75 0 011.06 0Z"/>` +
    `<path d="M3.5 6.75a.75.75 0 00-1.5 0V19a3 3 0 003 3h12.25a.75.75 0 000-1.5H5A1.5 1.5 0 013.5 19V6.75Z"/>` +
    `</g>` +
    `</svg>`;

  const YTM_CHECKBOX_UNCHECKED_PATH =
    "M20 2H4a2 2 0 00-2 2v16a2 2 0 002 2h16a2 2 0 002-2V4a2 2 0 00-2-2ZM4 20V4h16v16H4Z";
  const YTM_CHECKBOX_CHECKED_PATH =
    "M20 2H4a2 2 0 00-2 2v16a2 2 0 002 2h16a2 2 0 002-2V4a2 2 0 00-2-2Zm-2.293 5.793a1 1 0 010 1.414L10 16.914l-3.707-3.707a1 1 0 111.414-1.414L10 14.086l6.293-6.293a1 1 0 011.414 0Z";

  const createTitleCheckboxHtml = (floating = false) =>
    `<span class="${CLASSES.TITLE_CHECK}${floating ? ` ${CLASSES.TITLE_CHECK_FLOATING}` : ""}" aria-hidden="true">` +
    `<svg viewBox="0 0 24 24" width="18" height="18" focusable="false" aria-hidden="true">` +
    `<path class="${PREFIX}-check-off" d="${YTM_CHECKBOX_UNCHECKED_PATH}"/>` +
    `<path class="${PREFIX}-check-on" d="${YTM_CHECKBOX_CHECKED_PATH}"/>` +
    `</svg></span>`;

  const barSvg = (body) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" focusable="false" aria-hidden="true">${body}</svg>`;

  const BAR_ICONS = Object.freeze({
    close: barSvg(
      `<path d="M17.293 5.293 12 10.586 6.707 5.293a1 1 0 10-1.414 1.414L10.586 12l-5.293 5.293a1 1 0 001.414 1.414L12 13.414l5.293 5.293a1 1 0 001.414-1.414L13.414 12l5.293-5.293a1 1 0 10-1.414-1.414Z"/>`
    ),
    selectAll: barSvg(
      `<path d="M18 7l-1.41-1.41-6.34 6.34 1.41 1.41L18 7zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41zM.41 13.41L6 19l1.41-1.41L1.83 12 .41 13.41z"/>`
    ),
    deselectAll: barSvg(
      `<path d="M1.79 12l5.58 5.59L5.96 19 .37 13.41 1.79 12zm.45-7.78L12.9 14.89l-1.28 1.28L7.44 12l-1.41 1.41L11.62 19l2.69-2.69 4.89 4.89 1.41-1.41L3.65 2.81 2.24 4.22zm14.9 9.27L23.62 7 22.2 5.59l-6.48 6.48 1.42 1.42zM17.96 7l-1.41-1.41-3.65 3.66 1.41 1.41L17.96 7z"/>`
    ),
    more: barSvg(
      `<path d="M12 16.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5-1.5-.67-1.5-1.5.67-1.5 1.5-1.5zM10.5 12c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5-.67-1.5-1.5-1.5-1.5.67-1.5 1.5zm0-6c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5-.67-1.5-1.5-1.5-1.5.67-1.5 1.5z"/>`
    ),
  });

  const menuOutlineSvg = (body) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${body}</svg>`;

  const MENU_ICONS = Object.freeze({
    addToQueue: menuOutlineSvg(
      `<path d="M4 6h16M4 11h10M4 16h7"/><path d="M16 14v6l5-3-5-3Z" fill="currentColor" stroke="none"/>`
    ),
    watchLater: menuOutlineSvg(
      `<circle cx="12" cy="12" r="9.25"/><path d="M12 7v5l3.5 2"/>`
    ),
    saveToPlaylist: menuOutlineSvg(
      `<path d="M6.5 4.25h11a1 1 0 011 1v15.25l-6.5-4.25-6.5 4.25V5.25a1 1 0 011-1Z"/>`
    ),
    markWatched: menuOutlineSvg(
      `<circle cx="12" cy="12" r="9.25"/><path d="M8.5 12.25l2.4 2.4 4.85-5.15"/>`
    ),
    copyLink: menuOutlineSvg(
      `<path d="M9.5 16.25H7.25a4.25 4.25 0 010-8.5H9.5"/><path d="M14.5 7.75h2.25a4.25 4.25 0 010 8.5H14.5"/><path d="M8.5 12h7"/>`
    ),
    selectWatched: menuOutlineSvg(
      `<path d="M2.25 12s3.5-6.25 9.75-6.25S21.75 12 21.75 12s-3.5 6.25-9.75 6.25S2.25 12 2.25 12Z"/><path d="M9.5 12.25l1.75 1.75 3.5-3.75"/>`
    ),
  });

  const barIconButtonHtml = (id, svg, ariaLabel, extraClass = "") =>
    `<button type="button" id="${id}" class="${PREFIX}-bar-btn${extraClass ? ` ${extraClass}` : ""}"${ariaLabel ? ` aria-label="${ariaLabel}"` : ""}>${svg}</button>`;

  const tooltipHtml = (forId, text) =>
    `<tp-yt-paper-tooltip for="${forId}" position="top" offset="8">${text}</tp-yt-paper-tooltip>`;

  ns.assets = Object.freeze({
    TOGGLE_ICON_SVG,
    BAR_ICONS,
    MENU_ICONS,
    TITLE_CHECK_INLINE_HTML: createTitleCheckboxHtml(false),
    TITLE_CHECK_FLOATING_HTML: createTitleCheckboxHtml(true),
    barIconButtonHtml,
    tooltipHtml,
  });
})();
