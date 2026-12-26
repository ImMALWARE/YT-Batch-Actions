"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { TAGS, SELECTORS } = ns.constants;
  const { qs } = ns.dom;
  const UTF8_ENCODER = new TextEncoder();

  class YouTubeApi {
    #app = null;

    #getApp() {
      if (!this.#app?.isConnected) {
        this.#app = qs("ytd-app");
      }
      return this.#app;
    }

    attach(appElement) {
      this.#app = appElement;
    }

    get mastheadHeight() {
      return this.#getApp()?.mastheadHeight || 56;
    }

    #dispatchServiceRequest(command) {
      const app = this.#getApp();
      if (!app) {
        return undefined;
      }
      const fromMap = app.endpointHandlerActionMap?.["yt-service-request"]?.(
        app,
        command
      );
      if (fromMap) {
        return fromMap;
      }
      const returned = this.dispatchAction(
        "yt-service-request",
        [app, command],
        false
      );
      return returned[0];
    }

    sendServiceRequest(command) {
      const dispatched = this.#dispatchServiceRequest(command);
      if (dispatched?.ajaxPromise) {
        return dispatched.ajaxPromise;
      }

      const apiUrl = command?.commandMetadata?.webCommandMetadata?.apiUrl;
      const body =
        command?.playlistEditEndpoint ||
        command?.likeEndpoint ||
        command?.feedbackEndpoint;
      if (apiUrl && body) {
        return this.#fetchInnerTube(apiUrl, body).then((data) => ({ data }));
      }
      return undefined;
    }

    resolveCommand(command) {
      const app = this.#getApp();
      if (!app || !command) {
        return undefined;
      }
      if (typeof app.resolveCommand === "function") {
        return app.resolveCommand(command);
      }
      if (command.changeEngagementPanelVisibilityAction) {
        return this.dispatchAction(
          "yt-change-engagement-panel-visibility-action",
          [command.changeEngagementPanelVisibilityAction]
        );
      }

      // 2026 ytd-app removed .resolveCommand(); route via yt-service-request.
      const dispatched = this.#dispatchServiceRequest(command);
      if (dispatched) {
        dispatched.ajaxPromise?.catch?.(() => {});
        return dispatched;
      }

      if (command.playlistEditEndpoint) {
        const { playlistId } = command.playlistEditEndpoint;
        return this.#fetchInnerTube(
          "/youtubei/v1/browse/edit_playlist",
          command.playlistEditEndpoint
        )
          .then((data) => {
            if (playlistId && playlistId !== "WL") {
              this.navigateToPlaylist(playlistId);
            }
            return { data };
          })
          .catch(() => {});
      }
      return undefined;
    }

    dispatchAction(actionName, args = null, optionalAction = true) {
      const app = this.#getApp();
      if (!app || (args && args[0] === undefined)) {
        return [];
      }
      const returnValue = [];
      app.dispatchEvent(
        new CustomEvent("yt-action", {
          bubbles: true,
          composed: true,
          detail: {
            actionName,
            optionalAction,
            args,
            disableBroadcast: false,
            returnValue,
          },
        })
      );
      return returnValue;
    }

    buildPlaylistEdit(action, playlistId, ids, idField = "setVideoId") {
      const playlistEditEndpoint = {
        playlistId,
        actions: ids.map((id) => ({ [idField]: id, action })),
      };
      if (idField !== "addedVideoId") {
        playlistEditEndpoint.params = "CAFAAQ%3D%3D";
      }
      return {
        commandMetadata: {
          webCommandMetadata: {
            sendPost: true,
            apiUrl: "/youtubei/v1/browse/edit_playlist",
          },
        },
        playlistEditEndpoint,
      };
    }

    buildRemoveLike(videoId) {
      return {
        commandMetadata: {
          webCommandMetadata: {
            sendPost: true,
            apiUrl: "/youtubei/v1/like/removelike",
          },
        },
        likeEndpoint: {
          status: "INDIFFERENT",
          target: { videoId },
        },
      };
    }

    buildAddToQueue(videoIds) {
      const firstId = videoIds[0];
      return {
        commandMetadata: { webCommandMetadata: { sendPost: true } },
        signalServiceEndpoint: {
          signal: "CLIENT_SIGNAL",
          actions: [
            {
              addToPlaylistCommand: {
                videoIds,
                listType: "PLAYLIST_EDIT_LIST_TYPE_QUEUE",
                openMiniplayer: true,
                onCreateListCommand: {
                  createPlaylistServiceEndpoint: {
                    params: "CAQ%3D",
                    videoIds,
                  },
                  commandMetadata: {
                    webCommandMetadata: {
                      sendPost: true,
                      apiUrl: "/youtubei/v1/playlist/create",
                    },
                  },
                },
                videoCommand: {
                  commandMetadata: {
                    webCommandMetadata: {
                      url: `/watch?v=${firstId}`,
                      webPageType: "WEB_PAGE_TYPE_WATCH",
                      rootVe: 3832,
                    },
                  },
                  watchEndpoint: { videoId: firstId },
                },
              },
            },
          ],
        },
      };
    }

    navigateToPlaylist(playlistId) {
      const app = this.#getApp();
      if (!playlistId || !app) {
        return;
      }
      const url = `/playlist?list=${playlistId}`;
      const detail = {
        endpoint: {
          commandMetadata: {
            webCommandMetadata: {
              url,
              rootVe: 5754,
              webPageType: "WEB_PAGE_TYPE_PLAYLIST",
              apiUrl: "/youtubei/v1/browse",
            },
          },
          browseEndpoint: { browseId: `VL${playlistId}` },
        },
        pageType: "playlist",
        url,
        reload: false,
      };
      if (typeof app.onYtNavigate === "function") {
        app.onYtNavigate({ detail });
      } else {
        app.dispatchEvent(
          new CustomEvent("yt-navigate", {
            bubbles: true,
            composed: true,
            detail,
          })
        );
      }
    }

    getContinuationItems(response) {
      return response?.onResponseReceivedActions?.[0]
        ?.appendContinuationItemsAction?.continuationItems;
    }

    #getCookie(name) {
      const prefix = `${name}=`;
      for (const part of document.cookie.split(";")) {
        const trimmed = part.trim();
        if (trimmed.startsWith(prefix)) {
          return decodeURIComponent(trimmed.slice(prefix.length));
        }
      }
      return "";
    }

    async #buildSapisidAuthHeader() {
      const sapisid =
        this.#getCookie("__Secure-3PAPISID") || this.#getCookie("SAPISID");
      if (!sapisid || !globalThis.crypto?.subtle) {
        return "";
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const origin = location.origin;
      const payload = `${timestamp} ${sapisid} ${origin}`;
      const bytes = UTF8_ENCODER.encode(payload);
      const digest = await crypto.subtle.digest("SHA-1", bytes);
      const hash = [...new Uint8Array(digest)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      return `SAPISIDHASH ${timestamp}_${hash}`;
    }

    #generateCpn() {
      const alphabet =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      const random = new Uint8Array(16);
      crypto.getRandomValues(random);
      let cpn = "";
      for (let i = 0; i < random.length; i++) {
        cpn += alphabet[random[i] & 63];
      }
      return cpn;
    }

    async #fetchInnerTube(apiUrl, payload) {
      const ytcfg = window.ytcfg;
      const context =
        ytcfg?.get?.("INNERTUBE_CONTEXT") ||
        window.yt?.config_?.INNERTUBE_CONTEXT;
      if (!context) {
        throw new Error("YouTube client context unavailable");
      }

      const headers = {
        "Content-Type": "application/json",
        "X-Origin": location.origin,
        "X-Goog-AuthUser": String(ytcfg?.get?.("SESSION_INDEX") ?? "0"),
      };
      const auth = await this.#buildSapisidAuthHeader();
      if (auth) {
        headers.Authorization = auth;
      }
      const visitorId =
        ytcfg?.get?.("VISITOR_DATA") || context.client?.visitorData;
      if (visitorId) {
        headers["X-Goog-Visitor-Id"] = visitorId;
      }
      const clientName = ytcfg?.get?.("INNERTUBE_CONTEXT_CLIENT_NAME");
      const clientVersion = ytcfg?.get?.("INNERTUBE_CONTEXT_CLIENT_VERSION");
      if (clientName) {
        headers["X-Youtube-Client-Name"] = String(clientName);
      }
      if (clientVersion) {
        headers["X-Youtube-Client-Version"] = String(clientVersion);
      }

      const url = apiUrl.includes("?") ? apiUrl : `${apiUrl}?prettyPrint=false`;
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({ context, ...payload }),
      });
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      return res.json();
    }

    async markVideoAsWatched(videoId, fallbackDurationSec = 0) {
      const playerData = await this.#fetchInnerTube("/youtubei/v1/player", {
        videoId,
        contentCheckOk: true,
        racyCheckOk: true,
      });
      const tracking = playerData?.playbackTracking;
      const playbackBase = tracking?.videostatsPlaybackUrl?.baseUrl;
      const watchtimeBase = tracking?.videostatsWatchtimeUrl?.baseUrl;
      if (!playbackBase || !watchtimeBase) {
        throw new Error("Playback tracking unavailable for this video");
      }

      const lengthSec =
        Number(playerData?.videoDetails?.lengthSeconds) ||
        fallbackDurationSec ||
        60;
      const lenStr = String(lengthSec);
      const cpn = this.#generateCpn();
      const clientVer =
        window.ytcfg?.get?.("INNERTUBE_CONTEXT_CLIENT_VERSION") ||
        window.ytcfg?.get?.("INNERTUBE_CONTEXT")?.client?.clientVersion ||
        "2.20260101.00.00";

      const buildTrackingUrl = (rawUrl, extraParams) => {
        const url = new URL(rawUrl);
        // Same-origin rewrite (s.youtube.com -> www.youtube.com) preserves session cookies without CORS issues.
        url.protocol = location.protocol;
        url.host = location.host;
        for (const [key, value] of Object.entries(extraParams)) {
          url.searchParams.set(key, String(value));
        }
        return url.toString();
      };

      const common = {
        ver: "2",
        c: "WEB",
        cver: clientVer,
        cpn,
        len: lenStr,
        muted: "0",
        fs: "0",
      };

      const playbackUrl = buildTrackingUrl(playbackBase, {
        ...common,
        cmt: "0",
        rt: "0",
        final: "0",
      });
      const watchtimeUrl = buildTrackingUrl(watchtimeBase, {
        ...common,
        st: "0",
        et: lenStr,
        cmt: lenStr,
        rt: "10",
        rtn: "10",
        state: "paused",
        final: "1",
      });

      const pingOpts = { method: "GET", credentials: "include" };
      const pbRes = await fetch(playbackUrl, pingOpts);
      if (!pbRes.ok) {
        throw new Error(`Playback ping failed (${pbRes.status})`);
      }
      const wtRes = await fetch(watchtimeUrl, pingOpts);
      if (!wtRes.ok) {
        throw new Error(`Watchtime ping failed (${wtRes.status})`);
      }
      return true;
    }
  }

  class ShortsPlayerController {
    #container = null;
    #playerElement = null;
    #playerApi = null;
    #videoElement = null;
    #playingAbort = null;
    #wasMuted = false;
    #wasPaused = false;
    #descTimer = null;
    #lastOpenedShortId = null;

    #hideControls() {
      const reel = this.#videoElement?.closest(TAGS.REEL_VIDEO);
      if (reel) {
        reel.showPlayerControls = false;
      }
    }

    #pause() {
      this.#playerElement?.pause();
    }

    #onPlaying = () => {
      this.#hideControls();
      this.#pause();
    };

    #detachListener() {
      this.#playingAbort?.abort();
      this.#playingAbort = null;
    }

    #attachListener() {
      const video = qs("video", this.#playerElement);
      if (!video) {
        return;
      }
      if (this.#videoElement !== video) {
        this.#videoElement = video;
        this.#detachListener();
      }
      if (!this.#playingAbort) {
        this.#playingAbort = new AbortController();
        video.addEventListener("playing", this.#onPlaying, {
          signal: this.#playingAbort.signal,
        });
      }
    }

    sync(isShorts, isDocumentComplete, isBatchActive, reason) {
      if (!isShorts || !isDocumentComplete) {
        return;
      }
      if (reason === "navigate-finish" && this.#container?.isConnected) {
        return;
      }

      if (!this.#container?.isConnected) {
        this.#container = qs(`${TAGS.SHORTS}${SELECTORS.MAIN_PAGE}`);
        this.#playerElement = this.#container?.playerElement ?? null;
        if (!this.#playerElement) {
          return;
        }
      }

      if (isBatchActive) {
        this.#attachListener();
        this.#hideControls();
        if (!this.#playerApi && this.#videoElement) {
          this.#wasMuted = this.#videoElement.muted;
          this.#wasPaused = this.#videoElement.paused;
        }
        this.#playerApi = this.#playerElement.getPlayer?.() ?? null;
        this.#pause();
      } else {
        this.#detachListener();
        if (!this.#wasMuted) {
          this.#playerApi?.unMute();
        }
        if (!this.#wasPaused) {
          this.#playerApi?.playVideo();
        }
        this.#playerApi = null;
      }
    }

    #clearDescTimer() {
      clearTimeout(this.#descTimer);
      this.#descTimer = null;
    }

    #isAnyAnchoredPanelOpen() {
      return Boolean(
        qs(
          `${TAGS.SHORTS} #anchored-panel ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]`
        )
      );
    }

    #findDescriptionTrigger() {
      return (
        qs(
          `${TAGS.SHORTS} yt-shorts-video-title-view-model.ytShortsVideoTitleViewModelHostClickable h1`
        ) ||
        qs(`${TAGS.SHORTS} yt-shorts-video-title-view-model h1`) ||
        qs(`${TAGS.SHORTS} ytd-reel-video-renderer yt-shorts-video-title-view-model`)
      );
    }

    ensureDescriptionOpen(isShorts, isBatchActive, api) {
      const shortId = location.pathname.match(/\/shorts\/([\w-]{11})/)?.[1];
      if (!isShorts && !shortId) {
        this.#clearDescTimer();
        this.#lastOpenedShortId = null;
        return;
      }
      if (isBatchActive || !shortId || this.#lastOpenedShortId === shortId) {
        return;
      }

      this.#clearDescTimer();
      let attempts = 0;

      const tryOpen = () => {
        this.#descTimer = null;
        if (
          location.pathname.match(/\/shorts\/([\w-]{11})/)?.[1] !== shortId
        ) {
          return;
        }

        if (this.#isAnyAnchoredPanelOpen()) {
          this.#lastOpenedShortId = shortId;
          return;
        }

        const trigger = this.#findDescriptionTrigger();
        if (trigger) {
          trigger.click();
          if (this.#isAnyAnchoredPanelOpen()) {
            this.#lastOpenedShortId = shortId;
            return;
          }
          if (attempts < 12) {
            attempts++;
            this.#descTimer = setTimeout(() => {
              if (this.#isAnyAnchoredPanelOpen()) {
                this.#lastOpenedShortId = shortId;
              } else {
                tryOpen();
              }
            }, 250);
          } else {
            this.#lastOpenedShortId = shortId;
          }
          return;
        }

        if (attempts >= 6 && api) {
          api.resolveCommand({
            changeEngagementPanelVisibilityAction: {
              targetId: "engagement-panel-structured-description",
              visibility: "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED",
            },
          });
        }

        if (++attempts < 15) {
          this.#descTimer = setTimeout(tryOpen, 200);
        }
      };

      this.#descTimer = setTimeout(tryOpen, 150);
    }

    destroy() {
      this.#clearDescTimer();
      this.#lastOpenedShortId = null;
      this.#detachListener();
      this.#container = null;
      this.#playerElement = null;
      this.#playerApi = null;
      this.#videoElement = null;
    }
  }

  ns.youtubeApi = Object.freeze({
    YouTubeApi,
    ShortsPlayerController,
  });
})();
