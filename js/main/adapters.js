"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { TAGS, ATTRS, CLASSES, SELECTORS } = ns.constants;
  const { TITLE_CHECK_INLINE_HTML, TITLE_CHECK_FLOATING_HTML } = ns.assets;
  const { toHTML, qs, qsa, parseDurationToSeconds, findAndMap } = ns.dom;

  const HIT_LAYER_HTML = toHTML(
    `<div class="${CLASSES.HIT_LAYER}" role="checkbox" aria-checked="false" tabindex="0"></div>`
  );
  const INLINE_CHECK_HTML = toHTML(TITLE_CHECK_INLINE_HTML);
  const FLOATING_CHECK_HTML = toHTML(TITLE_CHECK_FLOATING_HTML);

  const LOCKUP_PLAYLIST_DIV_SELECTOR = `yt-item-section-renderer > #contents > div:has(> ${TAGS.LOCKUP})`;
  const REEL_THUMB_CLASS = "reel-video-in-sequence-thumbnail";
  const VIDEO_ID_REGEX = /^[\w-]{11}$/;

  const TITLE_TEXT_SELECTORS = [
    "a.ytLockupMetadataViewModelTitle > span.ytAttributedStringHost",
    "h3.shortsLockupViewModelHostMetadataTitle a > span.ytAttributedStringHost",
    "yt-formatted-string#video-title",
    "a#video-title > yt-formatted-string",
    "span#video-title",
    "a#video-title",
  ];

  const DOM_DURATION_SELECTOR =
    "yt-thumbnail-badge-view-model .yt-badge-shape__text, .badge-shape-wiz__text, ytd-thumbnail-overlay-time-status-renderer #text";

  // Covers both <div id="menu"><ytd-menu-renderer> and <ytd-menu-renderer id="menu">.
  const MENU_BUTTON_SELECTORS = [
    ".ytLockupMetadataViewModelMenuButton button",
    ".shortsLockupViewModelHostOutsideMetadataMenu button",
    "ytd-menu-renderer yt-icon-button#button > button#button",
    "ytd-menu-renderer yt-icon-button#button",
    "ytd-menu-renderer button-view-model button",
    "ytd-menu-renderer #button-shape button",
    "ytd-menu-renderer button",
  ];
  const MENU_BUTTON_SELECTOR = MENU_BUTTON_SELECTORS.join(", ");

  const THUMBNAIL_CONTAINER_SELECTOR =
    "yt-thumbnail-view-model, ytd-thumbnail, a#thumbnail, .shortsLockupViewModelHostThumbnailContainer";

  const WATCHED_PROGRESS_SELECTOR =
    "ytd-thumbnail-overlay-resume-playback-renderer #progress, .ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment";

  const isExact100PercentWidth = (el) => {
    const w = el?.style?.width?.trim();
    if (!w) {
      return false;
    }
    return w === "100%" || (w.endsWith("%") && Number.parseFloat(w) === 100);
  };

  const getCardData = (card) =>
    card?.data ||
    getPropsDataFn(card) ||
    getPropsDataFn(qs(`:scope > ${TAGS.LOCKUP}`, card));

  const isVideoId = (id) => typeof id === "string" && VIDEO_ID_REGEX.test(id);

  const getListItemCommand = (item) =>
    item?.listItemViewModel?.rendererContext?.commandContext?.onTap
      ?.innertubeCommand;

  const getLockupMenuOnTap = (item) =>
    item?.metadata?.lockupMetadataViewModel?.menuButton?.buttonViewModel?.onTap;

  const getSheetListItems = (onTap) =>
    onTap?.innertubeCommand?.showSheetCommand?.panelLoadingStrategy
      ?.inlineContent?.sheetViewModel?.content?.listViewModel?.listItems;

  const getSheetFeedback = (onTap) =>
    findAndMap(
      getSheetListItems(onTap),
      (item) => getListItemCommand(item)?.feedbackEndpoint
    );

  const getSetVideoIdFromSheet = (onTap) =>
    findAndMap(
      getSheetListItems(onTap),
      (item) =>
        getListItemCommand(item)?.playlistEditEndpoint?.actions?.[0]?.setVideoId
    );

  const getLockupViewModel = (data) => data?.content?.lockupViewModel;
  const getShortsLockup = (data) => data?.content?.shortsLockupViewModel;
  const getShortsVideoId = (shorts) =>
    shorts?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
  const getRichVideoRenderer = (el) => el?.data?.content?.videoRenderer;
  const getPropsDataFn = (el) => el?.componentProps?.data?.();
  const getPropsData = (el) => el?.componentProps?.data;

  const extractDomVideoId = (el) => {
    const host = qs(".ytLockupViewModelHost", el) || el;
    if (host?.classList) {
      for (const cls of host.classList) {
        if (cls.startsWith("content-id-")) {
          const candidate = cls.slice(11);
          if (isVideoId(candidate)) {
            return candidate;
          }
        }
      }
    }

    const link = qs('a[href*="/watch?"], a[href*="/shorts/"]', el);
    const href = link?.getAttribute("href");
    if (!href) {
      return undefined;
    }

    const match =
      href.match(/[?&]v=([\w-]{11})/) || href.match(/\/shorts\/([\w-]{11})/);
    return match?.[1];
  };

  const getLockupDuration = (lockup) => {
    const overlay = lockup?.contentImage?.thumbnailViewModel?.overlays?.[0];
    const badge =
      overlay?.thumbnailBottomOverlayViewModel?.badges?.[0] ||
      overlay?.thumbnailOverlayBadgeViewModel?.thumbnailBadges?.[0];
    return parseDurationToSeconds(badge?.thumbnailBadgeViewModel?.text);
  };

  const extractDurationSeconds = (el) => {
    if (!el) {
      return 0;
    }
    if (el.localName === TAGS.SHORTS_LOCKUP) {
      return 60;
    }
    if (el.classList?.contains(REEL_THUMB_CLASS)) {
      return el.parentElement?.duration || 60;
    }

    const data =
      el.localName === TAGS.LOCKUP ? getPropsDataFn(el) : el.data;

    if (data) {
      if (data.lengthSeconds) {
        return +data.lengthSeconds || 0;
      }
      if (data.lengthText?.simpleText) {
        return parseDurationToSeconds(data.lengthText.simpleText);
      }

      const lockup = data.contentImage ? data : getLockupViewModel(data);
      if (lockup) {
        const sec = getLockupDuration(lockup);
        if (sec) {
          return sec;
        }
      }

      const video = getRichVideoRenderer(el) || data;
      const overlayTime = findAndMap(
        video.thumbnailOverlays,
        (overlay) =>
          overlay?.thumbnailOverlayTimeStatusRenderer?.text?.simpleText
      );
      if (overlayTime) {
        return parseDurationToSeconds(overlayTime);
      }

      if (getShortsLockup(data)) {
        return 60;
      }
    }

    const badgeText = qs(DOM_DURATION_SELECTOR, el)?.textContent?.trim();
    return badgeText ? parseDurationToSeconds(badgeText) : 0;
  };

  const findTitleElement = (card) => {
    for (const selector of TITLE_TEXT_SELECTORS) {
      const found = qs(selector, card);
      if (found) {
        return found;
      }
    }
    return null;
  };

  const decorateVideoCard = (el) => {
    if (
      !el ||
      el.hasAttribute(ATTRS.ITEM) ||
      el.offsetParent?.localName === "ytd-miniplayer" ||
      el.matches(SELECTORS.EXCLUDED_ITEM)
    ) {
      return;
    }

    el.setAttribute(ATTRS.ITEM, "");
    el.insertAdjacentHTML("beforeend", HIT_LAYER_HTML);

    if (!qs(`.${CLASSES.TITLE_CHECK}`, el)) {
      const titleEl = findTitleElement(el);
      if (titleEl) {
        titleEl.insertAdjacentHTML("afterbegin", INLINE_CHECK_HTML);
      } else {
        el.insertAdjacentHTML("beforeend", FLOATING_CHECK_HTML);
      }
    }
  };

  const VIDEO_CARD_RULES = [
    {
      tag: TAGS.VIDEO,
      getFeedbackEndpoint: (el) =>
        findAndMap(
          el.data?.menu?.menuRenderer?.items,
          (item) =>
            item?.menuServiceItemRenderer?.serviceEndpoint?.feedbackEndpoint
        ),
    },
    { tag: TAGS.COMPACT_VIDEO },
    { tag: TAGS.COMPACT_MOVIE },
    { tag: TAGS.GRID_VIDEO },
    { tag: TAGS.GRID_MOVIE },
    { tag: TAGS.PLAYLIST_PANEL_VIDEO },
    { tag: TAGS.PLAYLIST_VIDEO },
    {
      tag: TAGS.RICH_ITEM,
      getVideoId: (el) =>
        el.data?.videoId ||
        getRichVideoRenderer(el)?.videoId ||
        getLockupViewModel(el.data)?.contentId ||
        getShortsVideoId(getShortsLockup(el.data)) ||
        extractDomVideoId(el),
    },
    {
      tag: TAGS.LOCKUP,
      shouldSkip: (el) =>
        el.classList.contains(TAGS.RICH_ITEM) ||
        Boolean(el.parentElement?.matches?.(LOCKUP_PLAYLIST_DIV_SELECTOR)),
      getVideoId: (el) => {
        const id = getPropsDataFn(el)?.contentId || extractDomVideoId(el);
        return isVideoId(id) ? id : undefined;
      },
      getFeedbackEndpoint: (el) =>
        getSheetFeedback(getLockupMenuOnTap(getPropsDataFn(el))),
    },
    {
      tag: TAGS.SHORTS_LOCKUP,
      shouldSkip: (el) => el.classList.contains(TAGS.RICH_ITEM),
      getVideoId: (el) =>
        getShortsVideoId(getPropsData(el)) || extractDomVideoId(el),
      getFeedbackEndpoint: (el) =>
        getSheetFeedback(getPropsData(el)?.menuOnTap),
    },
    // YouTube attaches Shorts data only on the shelf; copy componentProps onto children so getVideoId works.
    {
      tag: TAGS.GRID_SHELF,
      onMatch: (shelf) => {
        const contents = getPropsDataFn(shelf)?.contents;
        qsa(TAGS.SHORTS_LOCKUP, shelf).forEach((el, idx) => {
          if (contents?.[idx]?.shortsLockupViewModel) {
            el.componentProps = { data: contents[idx].shortsLockupViewModel };
          }
          decorateVideoCard(el);
        });
      },
    },
    {
      selector: LOCKUP_PLAYLIST_DIV_SELECTOR,
      matchesElement: (el) =>
        el.localName === "div" && Boolean(qs(`:scope > ${TAGS.LOCKUP}`, el)),
      getVideoId: (el) => {
        const id = el.data?.contentId || extractDomVideoId(el);
        return isVideoId(id) ? id : undefined;
      },
      getFeedbackEndpoint: (el) =>
        getSheetFeedback(getLockupMenuOnTap(el.data)),
    },
    {
      selector: `.${REEL_THUMB_CLASS}`,
      matchesElement: (el) => el.classList.contains(REEL_THUMB_CLASS),
      getVideoId: (el) => el.__dataHost?.item?.videoId,
    },
  ];

  const defaultGetVideoId = (el) => {
    const id = el.data?.videoId || extractDomVideoId(el);
    return isVideoId(id) ? id : undefined;
  };
  const defaultGetFeedback = () => null;

  const RULES_BY_TAG = new Map();
  const SELECTOR_RULES = [];

  for (const rawRule of VIDEO_CARD_RULES) {
    const rule = {
      getVideoId: defaultGetVideoId,
      getFeedbackEndpoint: defaultGetFeedback,
      shouldSkip: null,
      onMatch: decorateVideoCard,
      ...rawRule,
    };
    if (rule.tag) {
      RULES_BY_TAG.set(rule.tag, rule);
    } else {
      SELECTOR_RULES.push(rule);
    }
  }

  const SCAN_SELECTOR = VIDEO_CARD_RULES.map((r) => r.tag || r.selector).join(
    ", "
  );

  class VideoAdapterRegistry {
    #observer = null;
    #observedRoot = null;
    #onCardsChanged = null;

    setChangeCallback(callback) {
      this.#onCardsChanged = callback;
    }

    find(el) {
      if (!el || el.nodeType !== Node.ELEMENT_NODE) {
        return undefined;
      }

      const byTag = RULES_BY_TAG.get(el.localName);
      if (byTag) {
        return byTag;
      }

      for (const rule of SELECTOR_RULES) {
        if (rule.matchesElement(el)) {
          return rule;
        }
      }

      return undefined;
    }

    getVideoId = (el) => this.find(el)?.getVideoId(el);

    getDurationSeconds = (el) => extractDurationSeconds(el);

    get menuButtonSelector() {
      return MENU_BUTTON_SELECTOR;
    }

    findVideoCard(target) {
      let node = target?.closest?.(SCAN_SELECTOR);
      while (node) {
        const rule = this.find(node);
        if (
          rule &&
          !rule.shouldSkip?.(node) &&
          node.localName !== TAGS.GRID_SHELF &&
          !node.matches(SELECTORS.EXCLUDED_ITEM)
        ) {
          return node;
        }
        node = node.parentElement?.closest?.(SCAN_SELECTOR) || null;
      }
      return null;
    }

    findMenuButton(card) {
      if (!card) {
        return null;
      }
      for (const sel of MENU_BUTTON_SELECTORS) {
        const btn = qs(sel, card);
        if (btn) {
          return btn;
        }
      }
      return null;
    }

    markCardAsWatchedVisually(card) {
      if (!card) {
        return;
      }
      const existingBar = qs(WATCHED_PROGRESS_SELECTOR, card);
      if (existingBar) {
        existingBar.style.width = "100%";
        return;
      }
      const thumb = qs(THUMBNAIL_CONTAINER_SELECTOR, card);
      if (thumb && !qs(`.${CLASSES.WATCHED_BAR}`, thumb)) {
        const bar = document.createElement("div");
        bar.className = CLASSES.WATCHED_BAR;
        thumb.appendChild(bar);
      }
    }

    getTotalDuration(elements) {
      let total = 0;
      for (const el of elements) {
        total += extractDurationSeconds(el);
      }
      return total;
    }

    getSetVideoId(hitLayerOrCard) {
      const card = hitLayerOrCard?.classList?.contains(CLASSES.HIT_LAYER)
        ? hitLayerOrCard.parentElement
        : hitLayerOrCard;
      if (!card) {
        return undefined;
      }

      const data = getCardData(card);
      if (!data) {
        return undefined;
      }

      return (
        data.setVideoId ||
        getSetVideoIdFromSheet(getLockupMenuOnTap(data)) ||
        getSetVideoIdFromSheet(getShortsLockup(data)?.menuOnTap)
      );
    }

    isUnavailableCard(card, isLikedVideos = false) {
      if (!card) {
        return false;
      }
      const data = getCardData(card);
      if (card.localName === TAGS.PLAYLIST_VIDEO) {
        return data ? !data.isPlayable : false;
      }
      if (
        isLikedVideos &&
        data?.metadata?.lockupMetadataViewModel?.image
          ?.decoratedAvatarViewModel?.rendererContext?.commandContext?.onTap
          ?.innertubeCommand?.browseEndpoint?.browseId === "UC"
      ) {
        return true;
      }
      const thumbSources =
        data?.contentImage?.thumbnailViewModel?.image?.sources ||
        getLockupViewModel(data)?.contentImage?.thumbnailViewModel?.image
          ?.sources;
      if (thumbSources?.some((s) => s.url?.includes("no_thumbnail"))) {
        return true;
      }
      return Boolean(qs('img[src*="no_thumbnail"]', card));
    }

    isFullyWatchedCard(card) {
      if (!card) {
        return false;
      }
      if (qs(`.${CLASSES.WATCHED_BAR}`, card)) {
        return true;
      }
      const progressEl = qs(WATCHED_PROGRESS_SELECTOR, card);
      if (progressEl) {
        return isExact100PercentWidth(progressEl);
      }

      const data = getCardData(card);
      if (!data) {
        return false;
      }
      const video = getRichVideoRenderer(card) || data;
      const resume = findAndMap(
        video.thumbnailOverlays,
        (overlay) => overlay?.thumbnailOverlayResumePlaybackRenderer
      );
      if (resume) {
        return resume.percentDurationWatched === 100;
      }

      const lockup = data.contentImage ? data : getLockupViewModel(data);
      const overlays = lockup?.contentImage?.thumbnailViewModel?.overlays;
      const barModel = findAndMap(
        overlays,
        (overlay) =>
          overlay?.thumbnailOverlayProgressBarViewModel ||
          overlay?.thumbnailBottomOverlayViewModel?.progressBar
            ?.thumbnailOverlayProgressBarViewModel
      );
      return barModel?.startPercent === 100;
    }

    #isOwnElement(node) {
      return (
        node.classList?.contains(CLASSES.HIT_LAYER) ||
        node.classList?.contains(CLASSES.TITLE_CHECK)
      );
    }

    #processNode(el) {
      const rule = this.find(el);
      if (rule && !rule.shouldSkip?.(el)) {
        rule.onMatch(el);
        return true;
      }
      return false;
    }

    scan(root = qs(SELECTORS.MAIN_PAGE)) {
      if (!root) {
        return;
      }
      for (const el of qsa(SCAN_SELECTOR, root)) {
        this.#processNode(el);
      }
    }

    watch() {
      const root = qs(SELECTORS.MAIN_PAGE);
      if (!root) {
        return;
      }

      if (this.#observedRoot !== root) {
        this.#observer?.disconnect();
        this.#observedRoot = root;
        this.#observer = new MutationObserver((mutations) => {
          let changed = false;
          for (const mutation of mutations) {
            if (!changed && mutation.removedNodes.length) {
              for (const node of mutation.removedNodes) {
                if (
                  node.nodeType === Node.ELEMENT_NODE &&
                  !this.#isOwnElement(node) &&
                  (node.hasAttribute(ATTRS.ITEM) || node.firstElementChild)
                ) {
                  changed = true;
                  break;
                }
              }
            }
            for (const node of mutation.addedNodes) {
              if (
                node.nodeType !== Node.ELEMENT_NODE ||
                this.#isOwnElement(node)
              ) {
                continue;
              }
              if (this.#processNode(node)) {
                changed = true;
              }
              if (node.firstElementChild) {
                for (const child of qsa(SCAN_SELECTOR, node)) {
                  if (this.#processNode(child)) {
                    changed = true;
                  }
                }
              }
            }
          }
          if (changed) {
            this.#onCardsChanged?.();
          }
        });
        this.#observer.observe(root, { childList: true, subtree: true });
      }

      this.scan(root);
    }

    unwatch() {
      this.#observer?.disconnect();
      this.#observer = null;
      this.#observedRoot = null;
      qsa(`.${CLASSES.HIT_LAYER}`).forEach((el) => el.remove());
      qsa(`.${CLASSES.TITLE_CHECK}`).forEach((el) => el.remove());
      qsa(`[${ATTRS.ITEM}]`).forEach((el) => {
        el.removeAttribute(ATTRS.ITEM);
        el.removeAttribute(ATTRS.SELECTED);
      });
    }

    destroy() {
      this.unwatch();
    }
  }

  ns.VideoAdapterRegistry = VideoAdapterRegistry;
})();
