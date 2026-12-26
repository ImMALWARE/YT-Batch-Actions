"use strict";

((win) => {
  const ext = globalThis.browser ?? globalThis.chrome;
  if (!ext) {
    return;
  }

  const EVENT_FROM_CONTENT = "yt-batch-actions-from-content";
  const EVENT_FROM_MAIN = "yt-batch-actions-from-main";

  const DEFAULT_OPTIONS = Object.freeze({
    preserveSelection: false,
    noRemovalConfirmation: false,
    findDuplicatesBackwards: false,
    restoreClassicGrid: false,
  });

  const MESSAGE_KEYS = [
    "ext_name",
    "bar_close",
    "bar_selected_label",
    "bar_loaded_label",
    "bar_select_all",
    "bar_deselect_all",
    "menu_add_to_queue",
    "menu_add_to_watch_later",
    "menu_add_to_playlist",
    "menu_mark_as_watched",
    "menu_copy_link",
    "menu_remove_from_list",
    "menu_move_to_top",
    "menu_move_to_bottom",
    "menu_move_after_focused",
    "menu_reverse_order",
    "menu_select_duplicates",
    "menu_select_unavailable",
    "menu_select_fully_watched",
    "menu_load_entire_playlist",
    "menu_load_entire_history",
    "menu_load_entire_page",
    "menu_copy",
    "menu_cut",
    "menu_paste",
    "confirm_remove_videos",
    "toast_no_duplicates",
    "toast_no_unavailable",
    "toast_no_fully_watched",
    "toast_already_removed",
    "toast_invalid_data",
    "toast_marked_as_watched",
    "toast_link_copied",
  ];

  const sendToMain = (type, value) => {
    win.dispatchEvent(
      new CustomEvent(EVENT_FROM_CONTENT, {
        detail: JSON.stringify({ type, value }),
      })
    );
  };

  const sendInitialData = async () => {
    const stored = await ext.storage.local.get(Object.keys(DEFAULT_OPTIONS));
    const messages = Object.fromEntries(
      MESSAGE_KEYS.map((key) => [key, ext.i18n.getMessage(key)])
    );

    const options = {};
    for (const key of Object.keys(DEFAULT_OPTIONS)) {
      options[key] = Object.hasOwn(stored, key)
        ? stored[key]
        : DEFAULT_OPTIONS[key];
    }

    sendToMain("data", { messages, options });
  };

  const onMessageFromMain = (event) => {
    try {
      const { type } = JSON.parse(event.detail);
      if (type === "data") {
        sendInitialData();
      }
    } catch {}
  };

  const onStorageChanged = (changes) => {
    const updated = {};
    for (const key of Object.keys(DEFAULT_OPTIONS)) {
      if (Object.hasOwn(changes, key)) {
        updated[key] = Object.hasOwn(changes[key], "newValue")
          ? changes[key].newValue
          : DEFAULT_OPTIONS[key];
      }
    }

    if (Object.keys(updated).length > 0) {
      sendToMain("options-changed", updated);
    }
  };

  win.addEventListener(EVENT_FROM_MAIN, onMessageFromMain, true);
  ext.storage.onChanged.addListener(onStorageChanged);
})(window);
