"use strict";

(() => {
  const BOOT_KEY = Symbol.for("yt-batch-actions.boot");
  const ns = (window[BOOT_KEY] = {});

  const EXTENSION_ID = "yt-batch-actions";
  const PREFIX = "ytba";
  const SESSION_ID = Date.now().toString(36);

  const TAGS = Object.freeze({
    ADD_TO_PLAYLIST: "ytd-add-to-playlist-renderer",
    COMPACT_VIDEO: "ytd-compact-video-renderer",
    COMPACT_MOVIE: "ytd-compact-movie-renderer",
    GRID_MOVIE: "ytd-grid-movie-renderer",
    GRID_VIDEO: "ytd-grid-video-renderer",
    GRID_SHELF: "grid-shelf-view-model",
    LOCKUP: "yt-lockup-view-model",
    PLAYLIST_PANEL_VIDEO: "ytd-playlist-panel-video-renderer",
    PLAYLIST_VIDEO: "ytd-playlist-video-renderer",
    REEL_VIDEO: "ytd-reel-video-renderer",
    RICH_GRID_MEDIA: "ytd-rich-grid-media",
    RICH_ITEM: "ytd-rich-item-renderer",
    SHORTS: "ytd-shorts",
    SHORTS_LOCKUP: "ytm-shorts-lockup-view-model-v2",
    VIDEO: "ytd-video-renderer",
  });

  const IDS = Object.freeze({
    TOGGLE_BUTTON: `${PREFIX}-toggle-button-${SESSION_ID}`,
    ACTION_BAR: `${PREFIX}-bar-${SESSION_ID}`,
    ACTION_MENU: `${PREFIX}-action-menu`,
    TOAST: `${PREFIX}-toast`,
    MAIN_STYLE: `${PREFIX}-${SESSION_ID}-main`,
    MODE_STYLE: `${PREFIX}-${SESSION_ID}-mode`,
    GRID_STYLE: `${PREFIX}-${SESSION_ID}-grid`,
  });

  const ATTRS = Object.freeze({
    ITEM: `data-${PREFIX}-item`,
    SELECTED: `data-${PREFIX}-selected`,
  });

  const CLASSES = Object.freeze({
    HIT_LAYER: `${PREFIX}-hit-layer`,
    TITLE_CHECK: `${PREFIX}-check`,
    TITLE_CHECK_FLOATING: `${PREFIX}-check-floating`,
    POPUP_MENU: `${PREFIX}-popup-menu`,
    POPUP_MENU_ITEM: `${PREFIX}-popup-menu-item`,
    BAR_MENU: `${PREFIX}-bar-menu`,
    CONTEXT_MENU: `${PREFIX}-context-menu`,
    NATIVE_MENU_ITEM: `${PREFIX}-native-menu-item`,
    NATIVE_MENU_SHEET: `${PREFIX}-native-menu-sheet`,
    NATIVE_MENU_POLYMER: `${PREFIX}-native-menu-polymer`,
    WATCHED_BAR: `${PREFIX}-watched-bar`,
    BUSY: "busy",
    LOADING: "loading",
    OVERLAY: `${PREFIX}-overlay`,
    TOAST_FADE: `${IDS.TOAST}-fade-in-out`,
  });

  const MAIN_PAGE = '.ytd-page-manager[role="main"]';
  const EXCLUDED_ITEM = [
    "[hidden]",
    "[is-hidden]",
    "[is-dismissed]",
    `${TAGS.PLAYLIST_VIDEO}[style-type="playlist-video-renderer-style-recommended-video"]`,
    ":has(ytd-ad-slot-renderer, ytd-game-card-renderer, ytd-mini-game-card-view-model, yt-collection-thumbnail-view-model)",
  ].join(", ");

  const SELECTABLE_ITEM = `${MAIN_PAGE} [${ATTRS.ITEM}]:not(:is(${EXCLUDED_ITEM}))`;
  const ALL_HIT_LAYERS = `${SELECTABLE_ITEM} > .${CLASSES.HIT_LAYER}`;
  const SELECTED_ITEMS = `${SELECTABLE_ITEM}[${ATTRS.SELECTED}]`;

  const SELECTORS = Object.freeze({
    MAIN_PAGE,
    EXCLUDED_ITEM: `:is(${EXCLUDED_ITEM})`,
    ALL_HIT_LAYERS,
    SELECTED_HIT_LAYERS: `${SELECTED_ITEMS} > .${CLASSES.HIT_LAYER}`,
    SELECTED_VIDEOS: SELECTED_ITEMS,
    ANY_SELECTED_ITEM: `[${ATTRS.SELECTED}]`,
    TEXT_INPUTS: 'input:not([type="hidden"]):not([type="checkbox"]), textarea',
  });

  const EVENTS = Object.freeze({
    FROM_MAIN: `${EXTENSION_ID}-from-main`,
    FROM_CONTENT: `${EXTENSION_ID}-from-content`,
  });

  const YT_ACTIONS = Object.freeze({
    ADD_VIDEO: "ACTION_ADD_VIDEO",
    REMOVE_VIDEO: "ACTION_REMOVE_VIDEO",
    REMOVE_VIDEO_BY_ID: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID",
    MOVE_AFTER: "ACTION_MOVE_VIDEO_AFTER",
    MOVE_BEFORE: "ACTION_MOVE_VIDEO_BEFORE",
    HISTORY_BROWSE_ID: "FEhistory",
  });

  ns.constants = Object.freeze({
    EXTENSION_ID,
    PREFIX,
    SESSION_ID,
    TRUSTED_POLICY_NAME: `${EXTENSION_ID}-trusted-policy`,
    CLIPBOARD_STORAGE_KEY: `${EXTENSION_ID}-clipboard`,
    TAGS,
    IDS,
    ATTRS,
    CLASSES,
    SELECTORS,
    EVENTS,
    YT_ACTIONS,
  });
})();
