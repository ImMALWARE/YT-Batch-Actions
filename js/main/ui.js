"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { PREFIX, TAGS, IDS, CLASSES } = ns.constants;
  const { BAR_ICONS, MENU_ICONS, barIconButtonHtml, tooltipHtml } = ns.assets;
  const { toHTML, qs, qsa, stopEvent, isShiftOnly, isTextInputFocused } = ns.dom;

  class ActionBar {
    #ctx;
    #bar = null;
    #abort = null;
    #durationTooltip = null;
    #statusLabel = null;
    #elements = {};
    #totalCount = -1;
    #selectedCount = 0;
    #busyCount = 0;
    #isShowingProgress = false;
    #lastDurationSec = -1;
    #timer = null;
    #lastImmediateMs = 0;

    constructor(ctx) {
      this.#ctx = ctx;
    }

    get totalCount() {
      return this.#totalCount;
    }
    get selectedCount() {
      return this.#selectedCount;
    }
    get isAllSelected() {
      return this.#totalCount > 0 && this.#selectedCount === this.#totalCount;
    }
    get hasFocus() {
      return Boolean(this.#bar?.contains(document.activeElement));
    }

    set busyCount(count) {
      this.#busyCount = count;
      const showOverlay = count > 10;
      this.#bar?.classList.toggle(CLASSES.BUSY, showOverlay);
      document.documentElement.classList.toggle(CLASSES.OVERLAY, showOverlay);
    }

    mount() {
      if (!this.#bar) {
        const { messages } = this.#ctx;

        const bar = document.createElement("div");
        bar.id = IDS.ACTION_BAR;
        bar.setAttribute("role", "dialog");
        bar.innerHTML = toHTML(
          `<div id="content" tabindex="0">` +
            barIconButtonHtml(
              `${PREFIX}-close`,
              BAR_ICONS.close,
              messages.bar_close,
              `${PREFIX}-bar-close`
            ) +
            tooltipHtml(`${PREFIX}-close`, messages.bar_close) +
            `<div class="${PREFIX}-bar-label">` +
            `<span id="selection" aria-live="polite"></span>` +
            tooltipHtml("selection", "00:00:00") +
            `<span id="status-label">${messages.bar_selected_label}</span>` +
            `</div>` +
            `<div class="${PREFIX}-bar-actions">` +
            barIconButtonHtml("select", BAR_ICONS.selectAll, messages.bar_select_all) +
            tooltipHtml("select", messages.bar_select_all) +
            barIconButtonHtml(
              "unselect",
              BAR_ICONS.deselectAll,
              messages.bar_deselect_all
            ) +
            tooltipHtml("unselect", messages.bar_deselect_all) +
            barIconButtonHtml("menu", BAR_ICONS.more, "", `${PREFIX}-bar-more`) +
            `</div>` +
            `</div>`
        );

        this.#elements = {
          close: qs(`#${PREFIX}-close`, bar),
          selection: qs("#selection", bar),
          select: qs("#select", bar),
          unselect: qs("#unselect", bar),
          menu: qs("#menu", bar),
        };

        this.#abort = new AbortController();
        const opts = { capture: true, signal: this.#abort.signal };

        this.#elements.close.addEventListener(
          "click",
          () => {
            if (this.#ctx.actions.isLoading) {
              this.#ctx.actions.cancelLoading();
            } else {
              this.#ctx.toggleMode(false);
            }
          },
          opts
        );
        this.#elements.select.addEventListener(
          "click",
          (e) => {
            stopEvent(e);
            this.#ctx.actionMenu.close();
            this.#ctx.actions.selectAll();
          },
          opts
        );
        this.#elements.unselect.addEventListener(
          "click",
          (e) => {
            stopEvent(e);
            this.#ctx.actionMenu.close();
            this.#ctx.actions.deselectAll();
          },
          opts
        );
        this.#elements.menu.addEventListener(
          "click",
          (e) => {
            stopEvent(e);
            this.#ctx.actionMenu.open();
          },
          opts
        );
        bar.addEventListener("contextmenu", stopEvent, opts);

        document.body.appendChild(bar);
        this.#bar = bar;
        this.#statusLabel = qs("#status-label", bar);
        this.#durationTooltip = qs(
          "tp-yt-paper-tooltip[for=selection] > div#tooltip",
          bar
        );
      }

      this.updateCounts();
    }

    setLoadingProgress(fraction) {
      if (!this.#bar) {
        return;
      }

      if (fraction == null) {
        this.#isShowingProgress = false;
        this.#bar.classList.remove(CLASSES.LOADING);
        this.#bar.style.removeProperty(`--${PREFIX}-progress-ratio`);
        if (this.#statusLabel) {
          this.#statusLabel.textContent = this.#ctx.messages.bar_selected_label;
        }
        this.#totalCount = -1;
        this.updateCounts();
        return;
      }

      const clamped = Math.max(0, Math.min(1, fraction));
      const pct = Math.round(clamped * 100);
      this.#isShowingProgress = true;
      this.#bar.classList.add(CLASSES.LOADING);
      this.#bar.style.setProperty(`--${PREFIX}-progress-ratio`, String(clamped));
      this.#elements.selection.textContent = `${pct}%`;
      if (this.#statusLabel) {
        this.#statusLabel.textContent = this.#ctx.messages.bar_loaded_label;
      }
    }

    appendMenu(menuEl) {
      this.#bar?.appendChild(menuEl);
    }

    #syncButtons(selectionChanged) {
      this.#elements.selection.textContent = `${this.#selectedCount} / ${this.#totalCount}`;
      this.#elements.select.toggleAttribute(
        "disabled",
        this.#selectedCount === this.#totalCount
      );
      if (selectionChanged) {
        this.#elements.unselect.toggleAttribute("disabled", !this.#selectedCount);
        if (!this.#busyCount) {
          const durationSec = this.#ctx.adapters.getTotalDuration(
            this.#ctx.actions.getSelectedVideos()
          );
          if (durationSec !== this.#lastDurationSec) {
            this.#lastDurationSec = durationSec;
            const days = Math.floor(durationSec / 86400);
            const formatted =
              (days > 0 ? `${days}:` : "") +
              new Date(durationSec * 1000).toISOString().substring(11, 19);
            setTimeout(() => {
              this.#durationTooltip ||= qs(
                "tp-yt-paper-tooltip[for=selection] > div#tooltip",
                this.#bar
              );
              if (this.#durationTooltip) {
                this.#durationTooltip.textContent = formatted;
              }
            });
          }
        }
      }
    }

    updateCounts() {
      if (
        !this.#ctx.isActive ||
        !this.#bar ||
        this.#ctx.isDestroyed ||
        this.#isShowingProgress
      ) {
        return;
      }

      const selected = this.#ctx.actions.getSelectedHitLayers().length;
      const total = this.#ctx.actions.getAllHitLayers().length;
      const selectionChanged = selected !== this.#selectedCount;
      const totalChanged = total !== this.#totalCount;

      this.#selectedCount = selected;
      this.#totalCount = total;

      if (selectionChanged || totalChanged) {
        this.#syncButtons(selectionChanged);
      }
    }

    scheduleUpdateCounts = () => {
      if (
        this.#busyCount ||
        this.#timer ||
        !this.#ctx.isActive ||
        !this.#bar ||
        this.#ctx.isDestroyed
      ) {
        return;
      }

      const nowMs = Date.now();
      if (nowMs - this.#lastImmediateMs > 200) {
        this.#lastImmediateMs = nowMs;
        this.updateCounts();
      } else {
        this.#timer = setTimeout(() => {
          this.#timer = null;
          if (!this.#busyCount) {
            this.updateCounts();
          }
        }, 200);
      }
    };

    destroy() {
      clearTimeout(this.#timer);
      this.#timer = null;
      this.#abort?.abort();
      this.#abort = null;
      this.#bar?.remove();
      this.#bar = null;
      this.#statusLabel = null;
      this.#durationTooltip = null;
      this.#isShowingProgress = false;
      this.#elements = {};
    }
  }

  class ActionMenu {
    #ctx;
    #menu = null;
    #itemEls = [];
    #abort = null;
    #isContext = false;

    constructor(ctx) {
      this.#ctx = ctx;
    }

    #buildMenuItems(view) {
      const { actions, page, clipboard, messages, isLoggedIn } = this.#ctx;

      return [
        {
          id: `${PREFIX}-action-add-to-queue`,
          action: actions.addToQueue,
          icon: "add_to_queue_tail",
          label: messages.menu_add_to_queue,
          visible: view.hasSelection,
        },
        {
          id: `${PREFIX}-action-add-to-watch-later`,
          action: actions.addToWatchLater,
          icon: "watch_later",
          label: messages.menu_add_to_watch_later,
          visible: view.hasSelection && !page.isWatchLater && isLoggedIn,
        },
        {
          id: `${PREFIX}-action-add-to-playlist`,
          action: actions.openAddToPlaylistDialog,
          icon: "playlist_add",
          label: messages.menu_add_to_playlist,
          visible: view.hasSelection && isLoggedIn,
        },
        {
          id: `${PREFIX}-action-mark-watched`,
          action: actions.markSelectedAsWatched,
          svg: MENU_ICONS.markWatched,
          label: messages.menu_mark_as_watched,
          visible: view.hasSelection && isLoggedIn,
        },
        {
          id: `${PREFIX}-action-remove-videos`,
          action: () => actions.confirmRemove(false),
          icon: "delete",
          label: messages.menu_remove_from_list,
          visible:
            view.hasSelection && (view.canRemoveInView || page.isLikedVideos),
        },
        {
          id: `${PREFIX}-action-move-to-top`,
          action: actions.moveToTop,
          icon: "vertical_align_top",
          label: messages.menu_move_to_top,
          visible:
            view.hasSelection &&
            view.canEditPlaylist &&
            !page.isHistory &&
            !view.isAllSelected,
        },
        {
          id: `${PREFIX}-action-move-to-bottom`,
          action: actions.moveToBottom,
          icon: "vertical_align_bottom",
          label: messages.menu_move_to_bottom,
          visible:
            view.hasSelection &&
            view.canEditPlaylist &&
            !page.isHistory &&
            !view.isAllSelected,
        },
        {
          id: `${PREFIX}-action-reverse`,
          action: actions.reverseOrder,
          icon: "icons:swap-vert",
          label: messages.menu_reverse_order,
          visible:
            view.selectedCount > 1 &&
            view.canEditPlaylist &&
            actions.isContiguousSelection(),
        },
        {
          id: `${PREFIX}-action-select-duplicates`,
          action: actions.selectDuplicates,
          icon: "icons:find-in-page",
          label: messages.menu_select_duplicates,
          visible:
            !view.hasSelection && view.canRemoveInView && !page.isFavorites,
        },
        {
          id: `${PREFIX}-action-select-unavailables`,
          action: actions.selectUnavailables,
          icon: "icons:visibility-off",
          label: messages.menu_select_unavailable,
          visible:
            !view.hasSelection &&
            (view.canRemoveInView || page.isLikedVideos) &&
            (page.hasUnavailablesBanner || actions.hasUnavailableVideos()),
        },
        {
          id: `${PREFIX}-action-select-fully-watched`,
          action: actions.selectFullyWatched,
          svg: MENU_ICONS.selectWatched,
          label: messages.menu_select_fully_watched,
          visible: !view.hasSelection && view.totalCount > 0 && !page.isShorts,
        },
        {
          id: `${PREFIX}-action-load-entire-playlist`,
          action: actions.loadEntireList,
          icon: "icons:archive",
          label: messages.menu_load_entire_playlist,
          visible:
            page.isPlaylist && !(actions.isLoading || page.isFullyLoaded),
        },
        {
          id: `${PREFIX}-action-load-entire-history`,
          action: actions.loadEntireList,
          icon: "icons:archive",
          label: messages.menu_load_entire_history,
          visible:
            page.isHistory && !(actions.isLoading || page.isFullyLoaded),
        },
        {
          id: `${PREFIX}-action-load-entire-page`,
          action: actions.loadEntireList,
          icon: "icons:archive",
          label: messages.menu_load_entire_page,
          visible: !(
            page.isShorts ||
            page.isPlaylist ||
            page.isHistory ||
            actions.isLoading ||
            page.isFullyLoaded
          ),
        },
        {
          id: `${PREFIX}-action-copy`,
          action: actions.copy,
          icon: "icons:content-copy",
          label: messages.menu_copy,
          visible: view.hasSelection,
          separator: 'separator="top"',
        },
        {
          id: `${PREFIX}-action-cut`,
          action: actions.cut,
          icon: "icons:content-cut",
          label: messages.menu_cut,
          visible:
            view.hasSelection && (view.canRemoveInView || page.isLikedVideos),
        },
        {
          id: `${PREFIX}-action-paste`,
          action: actions.paste,
          icon: "icons:content-paste",
          label: `${messages.menu_paste} (${clipboard.count})`,
          visible:
            clipboard.hasVideos &&
            view.canEditPlaylist &&
            !page.isHistory &&
            !page.isLikedVideos,
          separator: view.hasSelection ? "" : 'separator="top"',
        },
        {
          id: `${PREFIX}-action-move-after`,
          action: actions.moveAfterFocused,
          icon: "arrow_back",
          label: messages.menu_move_after_focused,
          visible:
            this.#isContext &&
            view.hasSelection &&
            view.canEditPlaylist &&
            !view.isAllSelected &&
            Boolean(actions.getFocusedSetVideoId()),
        },
      ].filter((item) => item.visible);
    }

    open(clientX, clientY) {
      const shouldOpen = !this.#menu || this.#isContext;
      this.close();
      if (!shouldOpen) {
        return;
      }

      this.#isContext =
        typeof clientX === "number" && typeof clientY === "number";

      const { actionBar, page, isLoggedIn } = this.#ctx;
      page.ensureSynced();
      const total = actionBar.totalCount;
      const selected = actionBar.selectedCount;

      const items = this.#buildMenuItems({
        totalCount: total,
        selectedCount: selected,
        hasSelection: selected > 0,
        isAllSelected: selected === total,
        canEditPlaylist: page.isEditable && isLoggedIn,
        canRemoveInView: page.canRemove && total > 0,
      });

      if (!items.length) {
        return;
      }

      const menu = document.createElement("div");
      menu.id = IDS.ACTION_MENU;
      menu.innerHTML = toHTML(
        `<div id="listbox" class="${CLASSES.POPUP_MENU}" role="menu" tabindex="-1">` +
          items
            .map(
              (item) =>
                `<div class="${CLASSES.POPUP_MENU_ITEM}" role="presentation" tabindex="-1" ${item.separator || ""}>` +
                `<div id="${item.id}" role="menuitem" tabindex="0">` +
                (item.svg
                  ? `<span class="${PREFIX}-menu-icon" aria-hidden="true">${item.svg}</span>`
                  : `<yt-icon icon="${item.icon}"></yt-icon>`) +
                `<span>${item.label}</span></div>` +
                `</div>`
            )
            .join("") +
          `</div>`
      );

      if (this.#isContext) {
        menu.className = CLASSES.CONTEXT_MENU;
        menu.style.setProperty("--x", `${clientX + window.scrollX}px`);
        menu.style.setProperty("--y", `${clientY + window.scrollY}px`);
        menu.style.setProperty("--scroll-y", `${window.scrollY}px`);
        document.body.appendChild(menu);
      } else {
        menu.className = CLASSES.BAR_MENU;
        actionBar.appendMenu(menu);
      }

      this.#menu = menu;
      this.#itemEls = [...qsa(`.${CLASSES.POPUP_MENU_ITEM} > div`, menu)];
      const itemMap = new Map(items.map((item) => [item.id, item]));

      const handleTap = (event) => {
        event.stopPropagation();
        const row = event.target?.closest?.(`.${CLASSES.POPUP_MENU_ITEM} > div`) || event.target;
        const entry = itemMap.get(row?.id);
        if (entry) {
          this.close();
          entry.action();
        }
      };

      const focusPrev = (current = this.#itemEls.at(0)) =>
        (
          this.#itemEls.at(this.#itemEls.indexOf(current) - 1) ||
          this.#itemEls.at(-1)
        )?.focus();

      const focusNext = (current = this.#itemEls.at(-1)) =>
        (
          this.#itemEls.at(this.#itemEls.indexOf(current) + 1) ||
          this.#itemEls.at(0)
        )?.focus();

      const keyHandlers = {
        Escape: () => this.close(),
        Home: () => this.#itemEls.at(0)?.focus(),
        End: () => this.#itemEls.at(-1)?.focus(),
        Tab: (cur, e) => (isShiftOnly(e) ? focusPrev(cur) : focusNext(cur)),
        ArrowUp: focusPrev,
        ArrowLeft: focusPrev,
        ArrowDown: focusNext,
        ArrowRight: focusNext,
        " ": (_cur, e) => handleTap(e),
        Enter: (_cur, e) => handleTap(e),
      };

      this.#abort = new AbortController();
      const { signal } = this.#abort;

      document.addEventListener(
        "keydown",
        (event) => {
          if (isTextInputFocused()) {
            return;
          }
          const handler = keyHandlers[event.key];
          if (handler) {
            const focused = this.#itemEls.find((el) => el === event.target);
            stopEvent(event);
            handler(focused, event);
          }
        },
        { capture: true, signal }
      );
      menu.addEventListener("click", handleTap, { capture: true, signal });
      menu.addEventListener("contextmenu", stopEvent, { capture: true, signal });
      window.addEventListener("click", () => this.close(), { signal });
      window.addEventListener(
        "resize",
        () => {
          if (this.#isContext) {
            this.close();
          }
        },
        { capture: true, signal }
      );
    }

    close() {
      if (!this.#menu) {
        return;
      }
      this.#abort?.abort();
      this.#abort = null;
      this.#menu.remove();
      this.#menu = null;
      this.#itemEls = [];
    }
  }

  const WATCH_OVERFLOW_MENU_SELECTOR =
    "ytd-watch-metadata ytd-menu-renderer > yt-button-shape#button-shape button, " +
    "ytd-watch-metadata ytd-menu-renderer > yt-icon-button#button";
  const SHORTS_PLAYER_MENU_SELECTOR =
    "ytd-shorts-player-controls .ytdShortsPlayerControlsTrailingButton button, " +
    "ytd-reel-player-overlay-renderer #menu-button button, " +
    "ytd-reel-video-renderer ytd-menu-renderer button, " +
    "ytd-shorts #menu-button button";

  class NativeVideoMenuEnhancer {
    #ctx;
    #pendingTarget = null;
    #popupObserver = null;
    #disarmTimer = null;
    #refitRaf = null;
    #isRefitting = false;
    #refitCount = 0;

    constructor(ctx) {
      this.#ctx = ctx;
    }

    attach(signal) {
      document.addEventListener("contextmenu", this.#onContextMenu, {
        capture: true,
        signal,
      });
      document.addEventListener("click", this.#onDocumentClick, {
        capture: true,
        signal,
      });
    }

    #disarm() {
      this.#popupObserver?.disconnect();
      this.#popupObserver = null;
      clearTimeout(this.#disarmTimer);
      this.#disarmTimer = null;
      cancelAnimationFrame(this.#refitRaf);
      this.#refitRaf = null;
      this.#pendingTarget = null;
      this.#refitCount = 0;
    }

    clearInjected() {
      this.#disarm();
      qsa(`.${CLASSES.NATIVE_MENU_ITEM}`).forEach((el) => el.remove());
    }

    #findCardUnderPreview(preview, clientX, clientY) {
      if (typeof document.elementsFromPoint === "function") {
        for (const el of document.elementsFromPoint(clientX, clientY)) {
          if (el.closest?.("ytd-video-preview")) {
            continue;
          }
          const card = this.#ctx.adapters.findVideoCard(el);
          if (card) {
            return card;
          }
        }
      }
      const host = preview?.activePreviewHost || preview?.controller?.hostElement;
      return host ? this.#ctx.adapters.findVideoCard(host) : null;
    }

    #onContextMenu = (event) => {
      if (
        this.#ctx.isActive ||
        event.shiftKey ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        isTextInputFocused()
      ) {
        return;
      }

      const preview = event.target?.closest?.("ytd-video-preview");
      if (
        !preview &&
        event.target?.closest?.(
          "#movie_player, ytd-shorts video, ytd-popup-container, #masthead-container"
        )
      ) {
        return;
      }

      const card = preview
        ? this.#findCardUnderPreview(preview, event.clientX, event.clientY)
        : this.#ctx.adapters.findVideoCard(event.target);
      if (!card) {
        return;
      }

      const menuBtn = this.#ctx.adapters.findMenuButton(card);
      if (!menuBtn) {
        return;
      }

      stopEvent(event);
      if (preview) {
        preview.stopPlayer?.({ resetWatchEndpointStartTime: false });
      }

      const videoId = this.#ctx.adapters.getVideoId(card);
      menuBtn.click();
      if (videoId && this.#pendingTarget?.videoId !== videoId) {
        this.#armPopupInjection({
          videoId,
          card,
          isShort: this.#isShortCard(card),
        });
      }
    };

    #isShortCard(card) {
      if (!card) {
        return false;
      }
      return (
        card.localName === TAGS.SHORTS_LOCKUP ||
        Boolean(qs(TAGS.SHORTS_LOCKUP, card)) ||
        Boolean(qs('a[href*="/shorts/"]', card))
      );
    }

    #resolveClickedMenuTarget(eventTarget) {
      const cardMenuBtn = eventTarget?.closest?.(
        this.#ctx.adapters.menuButtonSelector
      );
      if (cardMenuBtn) {
        const card = this.#ctx.adapters.findVideoCard(cardMenuBtn);
        const videoId = card ? this.#ctx.adapters.getVideoId(card) : null;
        if (videoId) {
          return { videoId, card, isShort: this.#isShortCard(card) };
        }
      }

      if (eventTarget?.closest?.(WATCH_OVERFLOW_MENU_SELECTOR)) {
        const videoId = new URLSearchParams(location.search).get("v");
        if (videoId) {
          return { videoId, card: null, isShort: false };
        }
      }

      if (eventTarget?.closest?.(SHORTS_PLAYER_MENU_SELECTOR)) {
        const videoId = location.pathname.match(/\/shorts\/([\w-]{11})/)?.[1];
        if (videoId) {
          return { videoId, card: null, isShort: true };
        }
      }

      return null;
    }

    #onDocumentClick = (event) => {
      if (this.#ctx.isActive) {
        return;
      }

      if (event.target?.closest?.(`.${CLASSES.NATIVE_MENU_ITEM}`)) {
        return;
      }

      const target = this.#resolveClickedMenuTarget(event.target);
      if (target) {
        this.#armPopupInjection(target);
        return;
      }

      if (!event.target?.closest?.("ytd-popup-container")) {
        this.clearInjected();
      }
    };

    #armPopupInjection(target) {
      this.#disarm();
      qsa(`.${CLASSES.NATIVE_MENU_ITEM}`).forEach((el) => el.remove());
      this.#pendingTarget = target;

      const popupContainer = qs("ytd-popup-container");
      if (!popupContainer) {
        return;
      }

      this.#popupObserver = new MutationObserver(() => {
        this.#tryInject(popupContainer);
      });
      this.#popupObserver.observe(popupContainer, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-hidden", "focused", "style"],
      });

      // Keep observer armed briefly so Polymer item rebuilds don't wipe injected items.
      this.#disarmTimer = setTimeout(() => this.#disarm(), 600);
      requestAnimationFrame(() => this.#tryInject(popupContainer));
    }

    #findOpenMenuList(popupContainer) {
      const dropdowns = [...qsa("tp-yt-iron-dropdown", popupContainer)].filter(
        (dd) => !dd.hasAttribute("aria-hidden") && dd.style?.display !== "none"
      );

      for (let i = dropdowns.length - 1; i >= 0; i--) {
        const dropdown = dropdowns[i];
        const sheetList = qs(
          "yt-sheet-view-model yt-list-view-model",
          dropdown
        );
        if (sheetList?.firstElementChild) {
          return { dropdown, listEl: sheetList, isSheet: true };
        }
        const polymerList = qs(
          "ytd-menu-popup-renderer tp-yt-paper-listbox#items",
          dropdown
        );
        if (polymerList?.firstElementChild) {
          return { dropdown, listEl: polymerList, isSheet: false };
        }
      }
      return null;
    }

    #buildNativeMenuEntries(target, existingLabels) {
      const { messages, actions, page, isLoggedIn } = this.#ctx;
      const markWatchedEntry = {
        svg: MENU_ICONS.markWatched,
        label: messages.menu_mark_as_watched,
        run: () => actions.markVideosAsWatched([target], false),
      };
      const copyLinkEntry = {
        svg: MENU_ICONS.copyLink,
        label: messages.menu_copy_link,
        run: () =>
          actions.copyVideoLink(target.videoId, target.card, target.isShort),
      };

      if (!target.isShort) {
        return {
          prepend: false,
          entries: isLoggedIn
            ? [markWatchedEntry, copyLinkEntry]
            : [copyLinkEntry],
        };
      }

      const candidates = [
        {
          svg: MENU_ICONS.addToQueue,
          label: messages.menu_add_to_queue,
          run: () => actions.addToQueue([target.videoId]),
        },
        ...(isLoggedIn && !page.isWatchLater
          ? [
              {
                svg: MENU_ICONS.watchLater,
                label: messages.menu_add_to_watch_later,
                run: () => actions.addToWatchLater([target.videoId]),
              },
            ]
          : []),
        ...(isLoggedIn
          ? [
              {
                svg: MENU_ICONS.saveToPlaylist,
                label: messages.menu_add_to_playlist,
                run: () => actions.openAddToPlaylistDialog([target.videoId]),
              },
              markWatchedEntry,
            ]
          : []),
        copyLinkEntry,
      ];

      const entries = candidates.filter(
        (item) => !existingLabels.has(item.label.trim().toLowerCase())
      );
      return { prepend: true, entries };
    }

    #getSizingTarget(dropdown) {
      return (
        dropdown?.sizingTarget ||
        qs("ytd-menu-popup-renderer, yt-sheet-view-model", dropdown)
      );
    }

    #isOverflowing(el) {
      return Boolean(
        el &&
          (el.scrollHeight > el.clientHeight + 1 ||
            el.scrollWidth > el.clientWidth + 1)
      );
    }

    #refitDropdown(dropdown) {
      if (
        this.#isRefitting ||
        !dropdown?.isConnected ||
        dropdown.hasAttribute("aria-hidden") ||
        dropdown.style?.display === "none"
      ) {
        return;
      }

      this.#isRefitting = true;
      try {
        const target = this.#getSizingTarget(dropdown);
        if (target) {
          target.style.maxHeight = "";
          target.style.maxWidth = "";
        }

        if (typeof dropdown.refit === "function") {
          dropdown.resetFit?.();
          dropdown.refit();
        } else {
          dropdown.notifyResize?.();
        }

        if (target && this.#isOverflowing(target)) {
          target.style.maxHeight = `${Math.max(120, window.innerHeight - 16)}px`;
          target.style.maxWidth = `${Math.max(160, window.innerWidth - 16)}px`;

          if (getComputedStyle(dropdown).position === "fixed") {
            const rect = dropdown.getBoundingClientRect();
            if (rect.bottom > window.innerHeight - 8) {
              dropdown.style.top = `${Math.max(8, window.innerHeight - rect.height - 8)}px`;
            }
            if (rect.right > window.innerWidth - 8) {
              dropdown.style.left = `${Math.max(8, window.innerWidth - rect.width - 8)}px`;
            }
          }
        }
      } finally {
        this.#isRefitting = false;
      }
    }

    #tryInject(popupContainer) {
      if (!this.#pendingTarget || this.#isRefitting) {
        return;
      }

      const found = this.#findOpenMenuList(popupContainer);
      if (!found) {
        return;
      }

      const { dropdown, listEl, isSheet } = found;
      const target = this.#pendingTarget;

      const existing = qs(`.${CLASSES.NATIVE_MENU_ITEM}`, listEl);
      if (existing && existing.dataset?.videoId === target.videoId) {
        if (
          this.#refitCount < 3 &&
          this.#isOverflowing(this.#getSizingTarget(dropdown))
        ) {
          this.#refitCount++;
          this.#refitDropdown(dropdown);
        }
        return;
      }

      qsa(`.${CLASSES.NATIVE_MENU_ITEM}`, listEl).forEach((el) => el.remove());

      const existingLabels = new Set(
        [...listEl.children]
          .map((el) => el.textContent?.trim().toLowerCase())
          .filter(Boolean)
      );
      const { prepend, entries } = this.#buildNativeMenuEntries(
        target,
        existingLabels
      );
      if (!entries.length) {
        return;
      }

      const itemClass = `${CLASSES.NATIVE_MENU_ITEM} ${
        isSheet ? CLASSES.NATIVE_MENU_SHEET : CLASSES.NATIVE_MENU_POLYMER
      }`;

      const createRow = (entry, hasDividerAfter = false) => {
        const itemEl = document.createElement("div");
        itemEl.className = itemClass;
        itemEl.dataset.videoId = target.videoId;
        if (hasDividerAfter) {
          itemEl.setAttribute("separator", "bottom");
        }
        itemEl.setAttribute("role", "menuitem");
        itemEl.setAttribute("tabindex", "0");
        itemEl.innerHTML = toHTML(
          `<span class="${PREFIX}-menu-icon" aria-hidden="true">${entry.svg}</span>` +
            `<span>${entry.label}</span>`
        );

        const activate = (event) => {
          stopEvent(event);
          dropdown.close?.();
          this.clearInjected();
          entry.run();
        };

        itemEl.addEventListener("click", activate);
        itemEl.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            activate(event);
          }
        });
        return itemEl;
      };

      if (prepend) {
        const anchor = listEl.firstElementChild;
        entries.forEach((entry, index) => {
          const isLast = index === entries.length - 1;
          listEl.insertBefore(createRow(entry, isLast && Boolean(anchor)), anchor);
        });
      } else {
        for (const entry of entries) {
          listEl.appendChild(createRow(entry));
        }
      }

      this.#refitDropdown(dropdown);
      cancelAnimationFrame(this.#refitRaf);
      this.#refitRaf = requestAnimationFrame(() => {
        this.#refitRaf = null;
        if (this.#pendingTarget === target) {
          this.#refitDropdown(dropdown);
        }
      });
    }

    destroy() {
      this.clearInjected();
    }
  }

  ns.ui = Object.freeze({
    ActionBar,
    ActionMenu,
    NativeVideoMenuEnhancer,
  });
})();
