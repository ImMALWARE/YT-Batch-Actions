"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { CLIPBOARD_STORAGE_KEY, SELECTORS, YT_ACTIONS } = ns.constants;
  const { qs, parseInteger } = ns.dom;

  const getBrowseTabs = (data) =>
    data?.contents?.twoColumnBrowseResultsRenderer?.tabs;

  const getTabContent = (data, index = 0) =>
    getBrowseTabs(data)?.at(index)?.tabRenderer?.content;

  const getFirstItemSection = (data) =>
    getTabContent(data)?.sectionListRenderer?.contents?.at(0)
      ?.itemSectionRenderer;

  const getPlaylistPrimaryInfo = (data) =>
    data?.sidebar?.playlistSidebarRenderer?.items?.[0]
      ?.playlistSidebarPrimaryInfoRenderer;

  const DOM_CONTINUATION_SELECTOR =
    "yt-item-section-renderer yt-continuation-item-view-model, ytd-continuation-item-renderer";

  const unwrapEndpoint = (endpoint) =>
    endpoint?.commandExecutorCommand?.commands?.find(
      (cmd) => "continuationCommand" in cmd
    ) || endpoint;

  const extractContinuationFromObj = (obj) => {
    if (!obj || typeof obj !== "object") {
      return undefined;
    }
    const direct =
      unwrapEndpoint(obj.continuationEndpoint) ||
      unwrapEndpoint(obj.continuationItemRenderer?.continuationEndpoint) ||
      obj.continuationCommand?.innertubeCommand ||
      obj.continuationItemViewModel?.continuationCommand?.innertubeCommand ||
      obj.onVisible?.innertubeCommand ||
      obj.rendererContext?.commandContext?.onVisible?.innertubeCommand;
    if (direct?.continuationCommand?.token) {
      return direct;
    }
    return obj.continuationCommand?.token ? obj : undefined;
  };

  const getContinuationEndpoint = (items) =>
    extractContinuationFromObj(items?.at(-1));

  const resolvePageContents = (pageData) => {
    const tabs = getBrowseTabs(pageData);
    if (tabs) {
      const selectedTab =
        tabs.find((tab) => tab.tabRenderer?.selected)?.tabRenderer ||
        tabs.find((tab) => tab.expandableTabRenderer?.selected)
          ?.expandableTabRenderer;

      if (!selectedTab) {
        return undefined;
      }

      const { content } = selectedTab;
      if (content.richGridRenderer?.contents) {
        return content.richGridRenderer.contents;
      }

      const sections = content.sectionListRenderer?.contents;
      if (!sections) {
        return undefined;
      }

      if (
        selectedTab.tabIdentifier !== "PL" &&
        sections.at(-1)?.continuationItemRenderer
      ) {
        return sections;
      }

      const firstContents = sections[0]?.itemSectionRenderer?.contents;
      return firstContents
        ? firstContents[0]?.gridRenderer?.items ||
            firstContents[0]?.playlistVideoListRenderer?.contents ||
            firstContents
        : sections;
    }

    return pageData?.contents?.twoColumnSearchResultsRenderer?.primaryContents
      ?.sectionListRenderer?.contents;
  };

  const UNAVAILABLE_ICON_REGEX = /^(VISIBILITY_OFF|EYE_OFF|EYE_SLASH)/i;

  const hasUnavailableMenuToggle = (pageData) => {
    const legacyHasToggle = getPlaylistPrimaryInfo(pageData)?.menu?.menuRenderer
      ?.items?.some(
        (item) =>
          item.menuNavigationItemRenderer?.icon?.iconType === "VISIBILITY_OFF"
      );
    if (legacyHasToggle) {
      return true;
    }

    const rows =
      pageData?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel
        ?.actions?.flexibleActionsViewModel?.actionsRows;
    if (!Array.isArray(rows)) {
      return false;
    }
    for (const row of rows) {
      for (const action of row?.actions || []) {
        const listItems =
          action?.buttonViewModel?.onTap?.innertubeCommand?.showSheetCommand
            ?.panelLoadingStrategy?.inlineContent?.sheetViewModel?.content
            ?.listViewModel?.listItems;
        if (
          listItems?.some((item) => {
            const name =
              item?.listItemViewModel?.leadingImage?.sources?.[0]
                ?.clientResource?.imageName;
            return typeof name === "string" && UNAVAILABLE_ICON_REGEX.test(name);
          })
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const detectEditablePlaylist = (pageData) => {
    const firstItem = getFirstItemSection(pageData)?.contents?.[0];
    if (!firstItem) {
      return false;
    }
    if (firstItem.playlistVideoListRenderer) {
      return Boolean(firstItem.playlistVideoListRenderer.isEditable);
    }
    if (firstItem.richGridRenderer) {
      return true;
    }
    return (
      Boolean(firstItem.messageRenderer) &&
      pageData.header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.actions
        ?.flexibleActionsViewModel?.actionsRows?.[0]?.actions?.[0]
        ?.buttonViewModel?.iconName === "ADD"
    );
  };

  class PageState {
    data = null;
    contents = null;
    type = "";
    id = "";
    isEditable = false;
    hasUnavailablesBanner = false;

    get isPlaylist() {
      return this.type === "playlist";
    }
    get isChannel() {
      return this.type === "channel";
    }
    get isShorts() {
      return this.type === "shorts";
    }
    get isHistory() {
      return this.id === YT_ACTIONS.HISTORY_BROWSE_ID;
    }
    get playlistId() {
      return this.isPlaylist && this.id ? this.id.substring(2) : "";
    }
    get isWatchLater() {
      return this.playlistId === "WL";
    }
    get isLikedVideos() {
      return this.playlistId === "LL";
    }
    get isFavorites() {
      return this.playlistId.startsWith("FL");
    }
    get canRemove() {
      return this.isEditable || this.isHistory || this.isWatchLater;
    }
    get canRemoveAny() {
      return this.canRemove || this.isLikedVideos;
    }
    get isNewLockupPlaylist() {
      return (
        this.isLikedVideos ||
        this.isFavorites ||
        (this.isPlaylist && !this.canRemove)
      );
    }
    get isFullyLoaded() {
      return (
        !this.getContinuationEndpoint() && !this.getDomContinuationElement()
      );
    }

    getDomContinuationElement() {
      const mainPage = qs(SELECTORS.MAIN_PAGE);
      return mainPage ? qs(DOM_CONTINUATION_SELECTOR, mainPage) : null;
    }

    getContinuationEndpoint() {
      const fromContents = getContinuationEndpoint(this.contents);
      if (fromContents) {
        return fromContents;
      }

      const domEl = this.getDomContinuationElement();
      if (!domEl) {
        return undefined;
      }
      return (
        extractContinuationFromObj(domEl.data) ||
        extractContinuationFromObj(domEl.componentProps?.data?.()) ||
        extractContinuationFromObj(domEl.componentProps?.data) ||
        extractContinuationFromObj(domEl.parentElement?.data)
      );
    }

    getTotalItemCount() {
      let text = "";
      if (this.isPlaylist) {
        const stat = getPlaylistPrimaryInfo(this.data)?.stats?.at(0);
        text =
          stat?.runs?.map((r) => r.text).join("") ||
          stat?.simpleText ||
          this.data?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel
            ?.metadata?.contentMetadataViewModel?.metadataRows?.[1]
            ?.metadataParts?.[0]?.text?.content ||
          "";
      } else if (this.isChannel) {
        text =
          this.data?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel
            ?.metadata?.contentMetadataViewModel?.metadataRows?.[1]
            ?.metadataParts?.[1]?.text?.content || "";
      }
      return parseInteger(text);
    }

    #applyPageData(data, type, pageId) {
      this.data = data;
      this.contents = resolvePageContents(this.data);
      this.type = type;
      this.id = pageId;
      const domEditable = Boolean(
        this.isPlaylist &&
          qs("ytd-playlist-video-list-renderer", qs(SELECTORS.MAIN_PAGE) || document)
            ?.data?.isEditable
      );
      this.isEditable =
        this.isFavorites || domEditable || detectEditablePlaylist(this.data);
      const hasInfoAlert = Boolean(
        this.data?.alerts?.some(
          (alert) =>
            alert.alertWithButtonRenderer?.type === "INFO" ||
            alert.alertRenderer?.type === "INFO"
        )
      );
      this.hasUnavailablesBanner =
        hasInfoAlert && hasUnavailableMenuToggle(this.data);
    }

    ensureSynced() {
      const urlList =
        location.pathname === "/playlist"
          ? new URLSearchParams(location.search).get("list") || ""
          : "";
      const playlistMismatch =
        Boolean(urlList) && (!this.isPlaylist || this.playlistId !== urlList);

      if (!this.data || playlistMismatch) {
        this.syncFromDom();
        return;
      }

      if (this.isPlaylist && !this.isEditable) {
        const domEditable = Boolean(
          qs(
            "ytd-playlist-video-list-renderer",
            qs(SELECTORS.MAIN_PAGE) || document
          )?.data?.isEditable
        );
        if (domEditable) {
          this.isEditable = true;
        }
      }
    }

    syncFromDom() {
      const mainPage = qs(SELECTORS.MAIN_PAGE);
      const data = mainPage?.data || window.ytInitialData || null;
      const subtype = mainPage?.getAttribute?.("page-subtype") || "";
      const params = new URLSearchParams(location.search);

      let type = "";
      let pageId = "";
      if (location.pathname === "/playlist" || subtype === "playlist") {
        type = "playlist";
        const list = params.get("list");
        pageId = list ? `VL${list}` : "";
      } else if (location.pathname.startsWith("/shorts/")) {
        type = "shorts";
        pageId = location.pathname.match(/\/shorts\/([\w-]{11})/)?.[1] || "";
      } else if (location.pathname === "/watch") {
        type = "watch";
        pageId = params.get("v") || "";
      } else if (location.pathname === "/feed/history" || subtype === "history") {
        type = "browse";
        pageId = YT_ACTIONS.HISTORY_BROWSE_ID;
      } else if (subtype === "channels") {
        type = "channel";
      } else if (subtype) {
        type = subtype;
      }

      this.#applyPageData(data, type, pageId);
    }

    updateFromNavigation(event) {
      const { endpoint, pageType, response } = event.detail || {};
      const pageId =
        endpoint?.browseEndpoint?.browseId ||
        endpoint?.reelWatchEndpoint?.videoId ||
        endpoint?.watchEndpoint?.videoId ||
        "";

      // Prefer navigation response over MAIN_PAGE.data, which can still hold the previous page during SPA transitions.
      const data =
        response?.response || qs(SELECTORS.MAIN_PAGE)?.data || null;
      this.#applyPageData(data, pageType || "", pageId);
    }
  }

  class ClipboardStore {
    #videos = undefined;

    static isValid(list) {
      return (
        Array.isArray(list) &&
        list.every((id) => typeof id === "string" && id.length === 11)
      );
    }

    get videos() {
      return this.#videos;
    }

    get count() {
      return ClipboardStore.isValid(this.#videos) ? this.#videos.length : 0;
    }

    get hasVideos() {
      return this.count > 0;
    }

    load() {
      try {
        const parsed = JSON.parse(
          window.localStorage.getItem(CLIPBOARD_STORAGE_KEY)
        )?.videos;
        this.#videos = ClipboardStore.isValid(parsed) ? parsed : undefined;
      } catch {
        this.#videos = undefined;
      }
    }

    set(videoIds) {
      if (videoIds !== undefined && !ClipboardStore.isValid(videoIds)) {
        return;
      }
      this.#videos = videoIds;
      try {
        if (videoIds === undefined) {
          window.localStorage.removeItem(CLIPBOARD_STORAGE_KEY);
        } else {
          window.localStorage.setItem(
            CLIPBOARD_STORAGE_KEY,
            JSON.stringify({ videos: videoIds })
          );
        }
      } catch {}
    }

    reset() {
      this.#videos = undefined;
    }

    onStorageEvent = (event) => {
      if (event.key === CLIPBOARD_STORAGE_KEY) {
        this.load();
      }
    };
  }

  class FocusTracker {
    current = undefined;
    previous = undefined;

    clear() {
      this.current = undefined;
      this.previous = undefined;
    }

    focus(element) {
      this.previous = this.current;
      element?.focus();
      this.current = document.activeElement;
      return this.current;
    }
  }

  ns.state = Object.freeze({
    PageState,
    ClipboardStore,
    FocusTracker,
  });
})();
