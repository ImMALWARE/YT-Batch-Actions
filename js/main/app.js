"use strict";

(() => {
  const BOOT_KEY = Symbol.for("yt-batch-actions.boot");
  const ns = window[BOOT_KEY];
  delete window[BOOT_KEY];

  const { TAGS, IDS, CLASSES, EVENTS } = ns.constants;
  const { TOGGLE_ICON_SVG } = ns.assets;
  const { toHTML, qs, stopEvent, isShiftOnly, isTextInputFocused, waitForElement } = ns.dom;
  const { PageState, ClipboardStore, FocusTracker } = ns.state;
  const { YouTubeApi, ShortsPlayerController } = ns.youtubeApi;
  const { ActionBar, ActionMenu, NativeVideoMenuEnhancer } = ns.ui;

  class BatchActionsApp {
    options = {
      preserveSelection: false,
      noRemovalConfirmation: false,
      findDuplicatesBackwards: false,
      restoreClassicGrid: false,
    };
    messages = {};

    isLoggedIn = false;
    isActive = false;
    isDestroyed = false;

    #isDocComplete = false;
    #requestedData = false;
    #isFullscreen = document.fullscreenElement != null;
    #wasActiveBeforeFullscreen = false;
    #pendingNavFinish = null;
    #toggleWrapper = null;
    #toggleButton = null;
    #mastheadObserver = null;
    #observedButtons = null;
    #bootAbort = new AbortController();
    #runtimeAbort = null;
    #activeAbort = null;

    constructor() {
      this.styles = new ns.StyleManager();
      this.page = new PageState();
      this.clipboard = new ClipboardStore();
      this.focus = new FocusTracker();
      this.api = new YouTubeApi();
      this.shortsPlayer = new ShortsPlayerController();
      this.adapters = new ns.VideoAdapterRegistry();
      this.actionBar = new ActionBar(this);
      this.actionMenu = new ActionMenu(this);
      this.nativeMenu = new NativeVideoMenuEnhancer(this);
      this.actions = new ns.SelectionActions(this);
      this.keyboard = new ns.KeyboardController(this);

      this.adapters.setChangeCallback(() =>
        this.actionBar.scheduleUpdateCounts()
      );

      // Clean up any previously injected instance before binding new listeners.
      window.dispatchEvent(
        new CustomEvent(EVENTS.FROM_CONTENT, {
          detail: JSON.stringify({ type: "destroy" }),
        })
      );
      this.#bindBootstrapEvents();
    }

    #sendToContent(type, value) {
      window.dispatchEvent(
        new CustomEvent(EVENTS.FROM_MAIN, {
          detail: JSON.stringify({ type, value }),
        })
      );
    }

    #bindBootstrapEvents() {
      const { signal } = this.#bootAbort;

      window.addEventListener(EVENTS.FROM_CONTENT, this.#onContentMessage, {
        capture: true,
        signal,
      });
      window.addEventListener("yt-navigate-start", this.#onNavigateStart, {
        signal,
      });
      window.addEventListener("yt-navigate-finish", this.#onNavigateFinish, {
        signal,
      });

      const onReadyState = () => {
        if (document.readyState === "loading") {
          return;
        }
        const ytCfg = window.yt?.config_ || window.ytcfg?.data_;
        this.isLoggedIn = Boolean(ytCfg?.LOGGED_IN);

        if (this.isLoggedIn && !this.#requestedData) {
          this.#requestedData = true;
          this.api.attach(qs("ytd-app"));
          this.#sendToContent("data");
        }

        if (document.readyState === "complete") {
          this.#isDocComplete = true;
          document.removeEventListener("readystatechange", onReadyState);
          if (this.isLoggedIn) {
            this.shortsPlayer.sync(
              this.page.isShorts,
              true,
              this.isActive,
              "complete"
            );
          }
        }
      };

      document.addEventListener("readystatechange", onReadyState, { signal });
      if (document.readyState !== "loading") {
        onReadyState();
      }
    }

    #applyOptions(updated) {
      for (const key of Object.keys(this.options)) {
        if (Object.hasOwn(updated, key)) {
          this.options[key] = updated[key];
        }
      }
      this.styles.setClassicGrid(this.options.restoreClassicGrid);
    }

    #createToggleButton(signal) {
      if (this.#toggleWrapper) {
        return;
      }

      const wrapper = document.createElement("div");
      wrapper.id = IDS.TOGGLE_BUTTON;
      wrapper.innerHTML = toHTML(
        `<button type="button" aria-label="${this.messages.ext_name}" aria-pressed="${this.isActive}">${TOGGLE_ICON_SVG}</button>` +
          `<tp-yt-paper-tooltip>${this.messages.ext_name}</tp-yt-paper-tooltip>`
      );

      const button = wrapper.firstElementChild;
      button.addEventListener(
        "click",
        (event) => {
          stopEvent(event);
          this.toggleMode();
        },
        { capture: true, signal }
      );

      this.#toggleWrapper = wrapper;
      this.#toggleButton = button;
    }

    #placeMastheadButton(buttonsContainer = qs("#buttons.ytd-masthead")) {
      if (this.isDestroyed || !this.#toggleWrapper || !buttonsContainer) {
        return false;
      }

      const notificationBtn = qs(
        "ytd-notification-topbar-button-renderer",
        buttonsContainer
      );
      const insertRef =
        notificationBtn ||
        [...buttonsContainer.children].find((el) => el !== this.#toggleWrapper) ||
        null;

      if (
        this.#toggleWrapper.parentElement === buttonsContainer &&
        this.#toggleWrapper.nextElementSibling === insertRef
      ) {
        return true;
      }

      this.#toggleButton?.setAttribute("aria-pressed", String(this.isActive));
      buttonsContainer.insertBefore(this.#toggleWrapper, insertRef);
      return true;
    }

    #watchMastheadButtons(buttonsContainer) {
      if (!buttonsContainer || this.#observedButtons === buttonsContainer) {
        return;
      }

      this.#mastheadObserver?.disconnect();
      this.#observedButtons = buttonsContainer;
      this.#mastheadObserver = new MutationObserver(() => {
        this.#placeMastheadButton(buttonsContainer);
      });
      // Shallow direct-children watch only — zero cost during normal scrolling.
      this.#mastheadObserver.observe(buttonsContainer, { childList: true });
    }

    #ensureMastheadButton() {
      if (this.isDestroyed || !this.#runtimeAbort) {
        return;
      }

      const { signal } = this.#runtimeAbort;
      const attach = (anchorEl) => {
        if (this.isDestroyed) {
          return;
        }
        const buttonsContainer =
          qs("#buttons.ytd-masthead") || anchorEl?.parentElement;
        if (!buttonsContainer) {
          return;
        }
        this.#createToggleButton(signal);
        this.#placeMastheadButton(buttonsContainer);
        this.#watchMastheadButtons(buttonsContainer);
      };

      const existing = qs("#buttons.ytd-masthead");
      if (existing) {
        attach(existing);
        return;
      }

      const targetSelector =
        "#buttons.ytd-masthead ytd-notification-topbar-button-renderer, #buttons.ytd-masthead #avatar-btn";
      waitForElement(targetSelector, signal).then(attach);
    }

    #initialize(initialOptions) {
      if (!initialOptions || !this.isLoggedIn || this.isDestroyed) {
        return;
      }

      this.styles.mountMain();
      this.#applyOptions(initialOptions);
      this.clipboard.load();

      this.#runtimeAbort = new AbortController();
      const { signal } = this.#runtimeAbort;
      this.nativeMenu.attach(signal);

      document.addEventListener("keydown", this.#onGlobalKeydown, {
        capture: true,
        signal,
      });
      document.addEventListener("fullscreenchange", this.#onFullscreenChange, {
        signal,
      });
      document.addEventListener("yt-action", this.#onYtAction, { signal });
      document.addEventListener("yt-popup-closed", this.#onPopupClosed, {
        signal,
      });
      document.addEventListener(
        "yt-service-request-completed",
        this.#onServiceRequestCompleted,
        { signal }
      );
      document.addEventListener(
        "yt-service-request-sent-button-renderer",
        this.#onRichShelfExpand,
        { signal }
      );
      document.addEventListener(
        "yt-rich-shelf-renderer-collapse",
        this.#onRichShelfCollapse,
        { signal }
      );
      window.addEventListener("storage", this.clipboard.onStorageEvent, {
        signal,
      });

      if (this.#pendingNavFinish) {
        this.#onNavigateFinish();
      } else {
        this.page.syncFromDom();
      }

      this.#ensureMastheadButton();
      this.shortsPlayer.ensureDescriptionOpen(
        this.page.isShorts,
        this.isActive,
        this.api
      );
    }

    #onGlobalKeydown = (event) => {
      if (
        !this.#isFullscreen &&
        !event.repeat &&
        event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !event.altKey &&
        event.code === "KeyM" &&
        !isTextInputFocused()
      ) {
        stopEvent(event);
        this.toggleMode();
      }
    };

    #onCardClick = (event) => {
      const hitLayer = event.target?.closest?.(`.${CLASSES.HIT_LAYER}`);
      if (!hitLayer) {
        return;
      }

      stopEvent(event);
      this.actionMenu.close();
      this.focus.focus(hitLayer);

      const nextState = this.actions.toggleHitLayer(hitLayer);
      if (isShiftOnly(event)) {
        const layers = [...this.actions.getAllHitLayers()];
        let start = this.focus.previous
          ? layers.indexOf(this.focus.previous)
          : 0;
        let end = layers.indexOf(hitLayer);
        if (start === -1) {
          start = 0;
        }
        if (start > end) {
          [start, end] = [end, start];
        }
        for (let i = start; i <= end; i++) {
          this.actions.setHitLayerSelected(layers[i], nextState);
        }
      }

      this.actionBar.updateCounts();
    };

    #onCardContextMenu = (event) => {
      const hitLayer = event.target?.closest?.(`.${CLASSES.HIT_LAYER}`);
      if (!hitLayer) {
        return;
      }

      stopEvent(event);
      this.focus.focus(hitLayer);
      this.actionMenu.close();
      this.actionMenu.open(event.clientX, event.clientY);
    };

    toggleMode = (enable = !this.isActive) => {
      if (enable === this.isActive || this.isDestroyed) {
        return;
      }

      this.isActive = enable;
      this.#toggleButton?.setAttribute("aria-pressed", String(enable));
      this.styles.setModeActive(enable);
      this.shortsPlayer.sync(
        this.page.isShorts,
        this.#isDocComplete,
        enable,
        "toggle"
      );
      this.keyboard.setEnabled(enable);

      if (enable) {
        this.page.ensureSynced();
        qs("ytd-video-preview")?.stopPlayer?.({
          resetWatchEndpointStartTime: false,
        });
        qs("ytd-popup-container > tp-yt-iron-dropdown")?.close?.();

        this.#activeAbort = new AbortController();
        const { signal } = this.#activeAbort;
        document.addEventListener("click", this.#onCardClick, {
          capture: true,
          signal,
        });
        document.addEventListener("contextmenu", this.#onCardContextMenu, {
          capture: true,
          signal,
        });

        this.adapters.watch();
        setTimeout(() => {
          this.focus.clear();
          document.activeElement?.blur();
        });
        this.actionBar.mount();
      } else {
        this.#activeAbort?.abort();
        this.#activeAbort = null;
        this.actionMenu.close();
        this.adapters.unwatch();
      }
    };

    #onContentMessage = (event) => {
      try {
        const { type, value } = JSON.parse(event.detail);
        switch (type) {
          case "data":
            if (value) {
              this.messages = value.messages;
              this.#initialize(value.options);
            }
            break;
          case "options-changed":
            this.actionMenu.close();
            this.#applyOptions(value);
            break;
          case "destroy":
            this.destroy();
            break;
        }
      } catch {}
    };

    #onFullscreenChange = () => {
      this.#isFullscreen = document.fullscreenElement != null;
      if (this.isActive && this.#isFullscreen) {
        this.#wasActiveBeforeFullscreen = true;
        this.toggleMode(false);
      } else if (this.#wasActiveBeforeFullscreen) {
        this.#wasActiveBeforeFullscreen = false;
        this.toggleMode(true);
      }
    };

    #onNavigateStart = (event) => {
      if (!this.#runtimeAbort || !event || !this.isLoggedIn) {
        return;
      }

      const wasShorts = this.page.isShorts;
      const prevPlaylistId = this.page.playlistId;

      this.page.updateFromNavigation(event);
      this.actionMenu.close();

      const samePlaylist =
        Boolean(prevPlaylistId) && prevPlaylistId === this.page.playlistId;
      const stayingInShorts = wasShorts && this.page.isShorts;

      if (this.isActive && !samePlaylist && !stayingInShorts) {
        this.actions.cancelLoading();
        this.toggleMode(false);
      } else if (!this.page.isShorts) {
        this.actions.deselectAll();
      }
      this.shortsPlayer.sync(
        this.page.isShorts,
        this.#isDocComplete,
        this.isActive,
        "navigate-start"
      );
      if (!this.page.isShorts) {
        this.shortsPlayer.ensureDescriptionOpen(false, this.isActive, this.api);
      }
      this.focus.clear();
    };

    #onNavigateFinish = (event) => {
      if (!this.#runtimeAbort) {
        this.#pendingNavFinish = event;
        return;
      }

      const navEvent = event || this.#pendingNavFinish;
      this.#pendingNavFinish = null;
      if (!navEvent || !this.isLoggedIn) {
        return;
      }

      this.page.updateFromNavigation(navEvent);
      if (!this.page.isShorts) {
        this.actions.deselectAll();
      }
      this.shortsPlayer.sync(
        this.page.isShorts,
        this.#isDocComplete,
        this.isActive,
        "navigate-finish"
      );
      this.shortsPlayer.ensureDescriptionOpen(
        this.page.isShorts,
        this.isActive,
        this.api
      );
      if (this.isActive) {
        this.adapters.watch();
        setTimeout(this.actionBar.scheduleUpdateCounts, 1000);
      }
      this.#ensureMastheadButton();
      this.focus.clear();
    };

    #onYtAction = (event) => {
      switch (event.detail?.actionName) {
        case "yt-chip-cloud-chip-select-action":
          if (this.isActive) {
            this.adapters.scan();
          }
          this.actions.deselectAll();
          break;
        case "yt-chip-cloud-chip-deselect-action":
          this.actions.deselectAll();
          break;
        case "yt-reload-continuation-items-command":
          this.page.contents =
            event.detail.args?.[0]?.reloadContinuationItemsCommand?.continuationItems;
          break;
      }
    };

    #onPopupClosed = (event) => {
      this.nativeMenu.clearInjected();
      if (
        event.detail?.popupRenderer?.localName === TAGS.ADD_TO_PLAYLIST &&
        !this.options.preserveSelection
      ) {
        this.actions.deselectAll();
      }
    };

    #onServiceRequestCompleted = (event) => {
      const items = this.api.getContinuationItems(event.detail?.data);
      if (items && Array.isArray(this.page.contents)) {
        this.page.contents.splice(-1, 1, ...items);
      }
    };

    #onRichShelfExpand = (event) => {
      if (
        this.isActive &&
        event.target.matches(".expand-collapse-button.ytd-rich-shelf-renderer") &&
        !event.target.parentComponent?.data?.isExpanded
      ) {
        setTimeout(() => {
          this.adapters.scan();
          this.actionBar.scheduleUpdateCounts();
        });
      }
    };

    #onRichShelfCollapse = (event) => {
      if (
        this.isActive &&
        event.target.classList.contains("ytd-rich-section-renderer")
      ) {
        this.actionBar.scheduleUpdateCounts();
      }
    };

    destroy() {
      if (this.isDestroyed) {
        return;
      }
      this.isDestroyed = true;
      this.isActive = false;

      this.#bootAbort.abort();
      this.#runtimeAbort?.abort();
      this.#runtimeAbort = null;
      this.#activeAbort?.abort();
      this.#activeAbort = null;

      this.keyboard.setEnabled(false);
      this.shortsPlayer.destroy();
      this.actions.cancelLoading();
      this.nativeMenu.destroy();
      this.actionMenu.close();
      this.actionBar.destroy();
      this.adapters.destroy();
      this.styles.destroy();
      this.clipboard.reset();

      this.#mastheadObserver?.disconnect();
      this.#mastheadObserver = null;
      this.#observedButtons = null;
      this.#toggleWrapper?.remove();
      this.#toggleWrapper = null;
      this.#toggleButton = null;
    }
  }

  new BatchActionsApp();
})();
