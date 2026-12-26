"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { TAGS, ATTRS, CLASSES, SELECTORS, YT_ACTIONS } = ns.constants;
  const { qs, qsa, sleep, copyTextToClipboard, showToast } = ns.dom;
  const PLAYLIST_ID_REGEX = /^[\w-]+$/;

  class SelectionActions {
    #ctx;
    #isLoading = false;
    #cancelRequested = false;

    constructor(ctx) {
      this.#ctx = ctx;
    }

    get isLoading() {
      return this.#isLoading;
    }

    cancelLoading() {
      if (this.#isLoading) {
        this.#cancelRequested = true;
      }
    }

    getAllHitLayers = () => qsa(SELECTORS.ALL_HIT_LAYERS);
    getSelectedHitLayers = () => qsa(SELECTORS.SELECTED_HIT_LAYERS);
    getSelectedVideos = () => qsa(SELECTORS.SELECTED_VIDEOS);
    hasSelection = () => Boolean(qs(SELECTORS.SELECTED_VIDEOS));

    isHitLayerSelected(hitLayer) {
      return Boolean(hitLayer?.parentElement?.hasAttribute(ATTRS.SELECTED));
    }

    setHitLayerSelected(hitLayer, selected) {
      const card = hitLayer?.parentElement;
      if (!card) {
        return;
      }
      const next = Boolean(selected);
      card.toggleAttribute(ATTRS.SELECTED, next);
      hitLayer.setAttribute("aria-checked", String(next));
    }

    toggleHitLayer(hitLayer) {
      const next = !this.isHitLayerSelected(hitLayer);
      this.setHitLayerSelected(hitLayer, next);
      return next;
    }

    getSelectedVideoIds(elements = [...this.getSelectedVideos()]) {
      return elements
        .map(this.#ctx.adapters.getVideoId)
        .filter((id) => typeof id === "string");
    }

    getSelectedSetVideoIds(hitLayers = [...this.getSelectedHitLayers()]) {
      return hitLayers
        .map((layer) => this.#ctx.adapters.getSetVideoId(layer))
        .filter((id) => typeof id === "string");
    }

    getFocusedSetVideoId() {
      return this.#ctx.adapters.getSetVideoId(this.#ctx.focus.current);
    }

    canPaste() {
      const { clipboard, page } = this.#ctx;
      return (
        clipboard.hasVideos &&
        !page.isHistory &&
        !page.isLikedVideos &&
        page.canRemove
      );
    }

    isContiguousSelection() {
      let expectedNext = null;
      for (const videoEl of this.getSelectedVideos()) {
        if (expectedNext && expectedNext !== videoEl) {
          return false;
        }
        expectedNext = videoEl.nextElementSibling;
      }
      return true;
    }

    selectAll = () => {
      for (const layer of this.getAllHitLayers()) {
        this.setHitLayerSelected(layer, true);
      }
      this.#ctx.actionBar.updateCounts();
    };

    deselectAll = () => {
      for (const card of qsa(SELECTORS.ANY_SELECTED_ITEM)) {
        card.removeAttribute(ATTRS.SELECTED);
        qs(`:scope > .${CLASSES.HIT_LAYER}`, card)?.setAttribute(
          "aria-checked",
          "false"
        );
      }
      this.#ctx.actionBar.updateCounts();
    };

    addToQueue = (explicitIds = null) => {
      const fromSelection = !Array.isArray(explicitIds);
      const ids = fromSelection ? this.getSelectedVideoIds() : explicitIds;
      if (!ids.length) {
        return;
      }
      this.#ctx.api.resolveCommand(this.#ctx.api.buildAddToQueue(ids));
      if (fromSelection && !this.#ctx.options.preserveSelection) {
        this.deselectAll();
      }
    };

    addToWatchLater = (explicitIds = null) => {
      const fromSelection = !Array.isArray(explicitIds);
      const ids = fromSelection ? this.getSelectedVideoIds() : explicitIds;
      if (!ids.length) {
        return;
      }
      this.#ctx.api.resolveCommand(
        this.#ctx.api.buildPlaylistEdit(
          YT_ACTIONS.ADD_VIDEO,
          "WL",
          ids,
          "addedVideoId"
        )
      );
      if (fromSelection && !this.#ctx.options.preserveSelection) {
        this.deselectAll();
      }
    };

    markVideosAsWatched = async (entries, fromBatchMode = false) => {
      if (!entries.length) {
        return;
      }

      const { api, adapters, actionBar, options, messages } = this.#ctx;
      const concurrency = 3;
      let succeeded = 0;
      let lastError = null;
      let cursor = 0;

      try {
        if (fromBatchMode) {
          actionBar.busyCount = entries.length;
        }

        const worker = async () => {
          while (cursor < entries.length) {
            const entry = entries[cursor++];
            try {
              const duration = adapters.getDurationSeconds(entry.card);
              await api.markVideoAsWatched(entry.videoId, duration);
              adapters.markCardAsWatchedVisually(entry.card);
              succeeded++;
            } catch (error) {
              lastError = error;
            }
          }
        };

        await Promise.all(
          Array.from(
            { length: Math.min(concurrency, entries.length) },
            worker
          )
        );

        if (succeeded > 0) {
          showToast(`✓   ${messages.toast_marked_as_watched}`);
          if (fromBatchMode && !options.preserveSelection) {
            this.deselectAll();
          }
        } else if (lastError) {
          showToast(`⚠️   ${lastError.message}`);
        }
      } finally {
        if (fromBatchMode) {
          actionBar.busyCount = 0;
        }
      }
    };

    markSelectedAsWatched = () => {
      const entries = [...this.getSelectedVideos()]
        .map((card) => ({
          card,
          videoId: this.#ctx.adapters.getVideoId(card),
        }))
        .filter((entry) => typeof entry.videoId === "string");

      if (entries.length) {
        this.markVideosAsWatched(entries, true);
      }
    };

    #extractListIdFromHref(href) {
      if (!href) {
        return null;
      }
      try {
        const list = new URL(href, location.origin).searchParams.get("list");
        return list && PLAYLIST_ID_REGEX.test(list) ? list : null;
      } catch {
        return null;
      }
    }

    #resolvePlaylistIdForTarget(card) {
      const pageList = new URLSearchParams(location.search).get("list");
      const validPageList =
        pageList && PLAYLIST_ID_REGEX.test(pageList) ? pageList : null;

      if (!card) {
        return location.pathname === "/watch" ? validPageList : null;
      }

      const cardList = () => {
        const fromData =
          card.data?.navigationEndpoint?.watchEndpoint?.playlistId;
        if (fromData && PLAYLIST_ID_REGEX.test(fromData)) {
          return fromData;
        }
        return this.#extractListIdFromHref(
          qs('a[href*="/watch?"]', card)?.getAttribute("href")
        );
      };

      if (
        card.localName === TAGS.PLAYLIST_PANEL_VIDEO ||
        card.closest?.("ytd-playlist-panel-renderer")
      ) {
        return cardList() || validPageList;
      }

      if (
        location.pathname === "/playlist" ||
        card.localName === TAGS.PLAYLIST_VIDEO
      ) {
        return validPageList || cardList();
      }

      return null;
    }

    copyVideoLink = async (videoId, card = null, isShort = false) => {
      if (!videoId) {
        return;
      }
      const listId = this.#resolvePlaylistIdForTarget(card);
      let url;
      if (isShort && !listId) {
        url = `https://www.youtube.com/shorts/${videoId}`;
      } else {
        const parsed = new URL("https://www.youtube.com/watch");
        parsed.searchParams.set("v", videoId);
        if (listId) {
          parsed.searchParams.set("list", listId);
        }
        url = parsed.toString();
      }
      if (await copyTextToClipboard(url)) {
        showToast(`✓   ${this.#ctx.messages.toast_link_copied}`);
      }
    };

    openAddToPlaylistDialog = async (explicitIds = null) => {
      const ids = Array.isArray(explicitIds)
        ? explicitIds
        : this.getSelectedVideoIds();
      if (!ids.length) {
        return;
      }

      try {
        const response = await this.#ctx.api.sendServiceRequest({
          addToPlaylistServiceEndpoint: { videoId: ids[0] },
        });
        const renderer = response?.data?.contents?.[0]?.addToPlaylistRenderer;
        if (!renderer) {
          return;
        }

        const createForm =
          renderer.actions?.[1]?.buttonRenderer?.command?.commandExecutorCommand
            ?.commands?.[1]?.showDialogCommand?.panelLoadingStrategy
            ?.inlineContent?.dialogViewModel?.customContent
            ?.createPlaylistDialogFormViewModel;
        if (createForm) {
          createForm.videoIds = ids;
        }

        const addActions = ids.map((id) => ({
          action: YT_ACTIONS.ADD_VIDEO,
          addedVideoId: id,
        }));
        const removeActions = ids.map((id) => ({
          action: YT_ACTIONS.REMOVE_VIDEO_BY_ID,
          removedVideoId: id,
        }));

        renderer.playlists?.forEach(({ playlistAddToOptionRenderer: opt }) => {
          if (!opt) {
            return;
          }
          if (ids.length > 1) {
            opt.containsSelectedVideos = "NONE";
          }
          if (opt.addToPlaylistServiceEndpoint?.playlistEditEndpoint) {
            opt.addToPlaylistServiceEndpoint.playlistEditEndpoint.actions =
              addActions;
          }
          if (opt.removeFromPlaylistServiceEndpoint?.playlistEditEndpoint) {
            opt.removeFromPlaylistServiceEndpoint.playlistEditEndpoint.actions =
              removeActions;
          }
        });

        this.#ctx.api.dispatchAction("yt-open-popup-action", [
          {
            openPopupAction: {
              popupType: "DIALOG",
              popup: { addToPlaylistRenderer: renderer },
            },
          },
          qs("ytd-app"),
        ]);
      } catch (error) {
        showToast(`⚠️   ${error.message}`);
      }
    };

    moveToTop = () => {
      const setIds = this.getSelectedSetVideoIds().reverse();
      if (!setIds.length) {
        return;
      }
      this.#ctx.api.resolveCommand(
        this.#ctx.api.buildPlaylistEdit(
          YT_ACTIONS.MOVE_AFTER,
          this.#ctx.page.playlistId,
          setIds
        )
      );
      this.deselectAll();
    };

    moveToBottom = () => {
      const setIds = this.getSelectedSetVideoIds();
      if (!setIds.length) {
        return;
      }
      this.#ctx.api.resolveCommand(
        this.#ctx.api.buildPlaylistEdit(
          YT_ACTIONS.MOVE_BEFORE,
          this.#ctx.page.playlistId,
          setIds
        )
      );
      this.deselectAll();
    };

    moveAfterFocused = () => {
      const targetId = this.getFocusedSetVideoId();
      if (!targetId) {
        return;
      }

      const setIds = this.getSelectedSetVideoIds()
        .reverse()
        .filter((id) => id !== targetId);
      if (!setIds.length) {
        return;
      }

      const cmd = this.#ctx.api.buildPlaylistEdit(
        YT_ACTIONS.MOVE_AFTER,
        this.#ctx.page.playlistId,
        setIds
      );
      cmd.playlistEditEndpoint.actions.forEach((action) => {
        action.movedSetVideoIdPredecessor = targetId;
      });

      this.#ctx.api.resolveCommand(cmd);
      this.deselectAll();
    };

    reverseOrder = () => {
      const setIds = this.getSelectedSetVideoIds();
      if (setIds.length < 2) {
        return;
      }
      const anchor = setIds.pop();
      const cmd = this.#ctx.api.buildPlaylistEdit(
        YT_ACTIONS.MOVE_AFTER,
        this.#ctx.page.playlistId,
        setIds
      );
      cmd.playlistEditEndpoint.actions.forEach((action) => {
        action.movedSetVideoIdPredecessor = anchor;
      });

      this.#ctx.api.resolveCommand(cmd);
      this.deselectAll();
    };

    copy = () => {
      const ids = this.getSelectedVideoIds();
      if (ids.length) {
        this.#ctx.clipboard.set(ids);
      }
    };

    cut = () => {
      this.confirmRemove(true);
    };

    paste = async () => {
      const ids = this.#ctx.clipboard.videos;
      if (!ids?.length) {
        return;
      }

      const { api, page, actionBar, options, messages } = this.#ctx;
      const cmd = api.buildPlaylistEdit(
        YT_ACTIONS.ADD_VIDEO,
        page.playlistId,
        ids,
        "addedVideoId"
      );

      try {
        actionBar.busyCount = ids.length;
        await api.sendServiceRequest(cmd);
        if (!options.preserveSelection) {
          this.deselectAll();
        }
      } catch (error) {
        const apiError = error?.args?.[1];
        showToast(
          `👎   ${apiError?.message || apiError?.errors?.[0]?.message || messages.toast_invalid_data}`
        );
      } finally {
        actionBar.busyCount = 0;
        api.navigateToPlaylist(page.playlistId);
      }
    };

    async #removeFromHistory(elements) {
      const { adapters, api } = this.#ctx;
      const last = elements[elements.length - 1];

      for (const el of elements) {
        const feedback = adapters.find(el)?.getFeedbackEndpoint(el);
        if (!feedback) {
          continue;
        }
        await api.sendServiceRequest({
          feedbackEndpoint: {
            feedbackToken: feedback.feedbackToken,
            actions: feedback.actions.slice(0, el === last ? 3 : 2),
          },
        });
        el.setAttribute("hidden", "");
      }
    }

    async #removeFromLikedVideos(elements) {
      const { api, adapters } = this.#ctx;

      for (const el of elements) {
        const videoId = el.data?.contentId || adapters.getVideoId(el);
        if (!videoId) {
          continue;
        }

        const cmd = api.buildRemoveLike(videoId);
        let response = await api.sendServiceRequest(cmd);
        let ok = Boolean(response?.data?.responseContext?.consistencyTokenJar);

        for (let attempt = 0; attempt < 10 && !ok; attempt++) {
          await sleep(1000);
          response = await api.sendServiceRequest(cmd);
          ok = Boolean(response?.data?.responseContext?.consistencyTokenJar);
        }

        if (ok) {
          el.setAttribute("hidden", "");
        }
      }
    }

    async #removeFromPlaylist() {
      const { api, page } = this.#ctx;
      const setIds = this.getSelectedSetVideoIds();
      const cmd = api.buildPlaylistEdit(
        YT_ACTIONS.REMOVE_VIDEO,
        page.playlistId,
        setIds
      );
      cmd.playlistEditEndpoint.clientActions = [
        { playlistRemoveVideosAction: { setVideoIds: [...setIds] } },
      ];

      const response = await api.sendServiceRequest(cmd);
      if (page.isWatchLater) {
        const bylineEl = qs("ytd-playlist-byline-renderer");
        const newByline =
          response?.data?.newHeader?.playlistHeaderRenderer?.byline;
        if (bylineEl && newByline) {
          bylineEl.data = newByline;
        }
      }
    }

    async #executeRemove(isCut) {
      const { page, actionBar, clipboard, messages } = this.#ctx;
      try {
        const selected = [...this.getSelectedVideos()];
        actionBar.busyCount = selected.length;

        if (isCut) {
          clipboard.set(this.getSelectedVideoIds(selected));
        }

        if (page.isHistory) {
          await this.#removeFromHistory(selected);
        } else if (page.isLikedVideos) {
          await this.#removeFromLikedVideos(selected);
        } else {
          await this.#removeFromPlaylist();
        }

        this.deselectAll();
      } catch (error) {
        const apiError = error?.args?.[1];
        showToast(
          `👎   ${(apiError?.code === 400 && messages.toast_already_removed) || apiError?.message || messages.toast_invalid_data}`
        );
      } finally {
        actionBar.busyCount = 0;
      }
    }

    confirmRemove = (isCut = false) => {
      setTimeout(() => {
        if (
          this.#ctx.options.noRemovalConfirmation ||
          window.confirm(this.#ctx.messages.confirm_remove_videos)
        ) {
          this.#executeRemove(isCut);
        }
      });
    };

    selectDuplicates = () => {
      const layers = this.#ctx.options.findDuplicatesBackwards
        ? [...this.getAllHitLayers()].reverse()
        : [...this.getAllHitLayers()];
      const seen = new Set();
      let found = false;

      for (const layer of layers) {
        const videoId = this.#ctx.adapters.getVideoId(layer.parentElement);
        if (!videoId) {
          continue;
        }
        if (seen.has(videoId)) {
          this.setHitLayerSelected(layer, true);
          found = true;
        } else {
          seen.add(videoId);
        }
      }

      if (!found) {
        showToast(`👍   ${this.#ctx.messages.toast_no_duplicates}`);
      }
      this.#ctx.actionBar.scheduleUpdateCounts();
    };

    hasUnavailableVideos = () => {
      const { page, adapters } = this.#ctx;
      for (const layer of this.getAllHitLayers()) {
        if (adapters.isUnavailableCard(layer.parentElement, page.isLikedVideos)) {
          return true;
        }
      }
      return false;
    };

    selectUnavailables = () => {
      const { page, adapters, messages, actionBar } = this.#ctx;
      let found = false;

      for (const layer of this.getAllHitLayers()) {
        if (adapters.isUnavailableCard(layer.parentElement, page.isLikedVideos)) {
          this.setHitLayerSelected(layer, true);
          found = true;
        }
      }

      if (!found) {
        showToast(`👍   ${messages.toast_no_unavailable}`);
      }
      actionBar.scheduleUpdateCounts();
    };

    selectFullyWatched = () => {
      const { adapters, messages, actionBar } = this.#ctx;
      let found = false;

      for (const layer of this.getAllHitLayers()) {
        if (adapters.isFullyWatchedCard(layer.parentElement)) {
          this.setHitLayerSelected(layer, true);
          found = true;
        }
      }

      if (!found) {
        showToast(`👍   ${messages.toast_no_fully_watched}`);
      }
      actionBar.scheduleUpdateCounts();
    };

    loadEntireList = async () => {
      const { page, api, actionBar } = this.#ctx;
      if (this.#isLoading) {
        return;
      }

      const initialScrollY = window.scrollY;
      let scrolledViaDom = false;

      try {
        const expectedTotal = page.getTotalItemCount();
        this.#isLoading = true;
        this.#cancelRequested = false;
        actionBar.busyCount = expectedTotal || 100;
        actionBar.setLoadingProgress(0);

        const startHref = location.href;
        let endpoint;
        let prevToken;
        let loadedAny = false;

        while (
          !this.#cancelRequested &&
          location.href === startHref &&
          (endpoint = page.getContinuationEndpoint())
        ) {
          const token = endpoint?.continuationCommand?.token;
          if (!token || token === prevToken) {
            break;
          }
          prevToken = token;

          const response = await api.sendServiceRequest(endpoint);
          if (page.isNewLockupPlaylist && Array.isArray(page.contents)) {
            const items = api.getContinuationItems(response?.data);
            if (items) {
              page.contents.splice(-1, 1, ...items);
            }
          } else if (!Array.isArray(page.contents)) {
            await sleep(100);
          }

          const loaded = this.getAllHitLayers().length;
          const ratio = expectedTotal
            ? loaded / expectedTotal
            : Math.sqrt(loaded) / 100;
          actionBar.setLoadingProgress(ratio);
          loadedAny = true;
        }

        // Fallback for 2026 yt-continuation-item-view-model lists where the token is private to YouTube's IntersectionObserver.
        if (!loadedAny && !this.#cancelRequested) {
          let contEl;
          while (
            !this.#cancelRequested &&
            location.href === startHref &&
            (contEl = page.getDomContinuationElement())
          ) {
            const beforeCount = this.getAllHitLayers().length;
            scrolledViaDom = true;
            contEl.scrollIntoView({ block: "center" });

            let grew = false;
            for (let tick = 0; tick < 20 && !this.#cancelRequested; tick++) {
              await sleep(150);
              if (this.getAllHitLayers().length > beforeCount) {
                grew = true;
                break;
              }
              if (!page.getDomContinuationElement()) {
                break;
              }
            }

            const loaded = this.getAllHitLayers().length;
            const ratio = expectedTotal
              ? loaded / expectedTotal
              : Math.sqrt(loaded) / 100;
            actionBar.setLoadingProgress(ratio);
            if (!grew) {
              break;
            }
            loadedAny = true;
          }
        }

        if (loadedAny && !this.#cancelRequested) {
          if (endpoint && Array.isArray(page.contents)) {
            page.contents.splice(-1, 1);
          }
          actionBar.setLoadingProgress(1);
          await sleep(450);
        }
      } catch (error) {
        showToast(`⚠️   ${error.message}`);
      } finally {
        if (scrolledViaDom) {
          window.scrollTo({ top: initialScrollY });
        }
        this.#isLoading = false;
        this.#cancelRequested = false;
        actionBar.busyCount = 0;
        actionBar.setLoadingProgress(null);
      }
    };
  }

  ns.SelectionActions = SelectionActions;
})();
