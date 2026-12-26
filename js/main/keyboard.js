"use strict";

(() => {
  const ns = window[Symbol.for("yt-batch-actions.boot")];
  const { CLASSES } = ns.constants;
  const { stopEvent, isShiftOnly, isCtrlOnly, isTextInputFocused } = ns.dom;

  const ALIGN_TOLERANCE_PX = 10;
  const isAligned = (delta) => Math.abs(delta) < ALIGN_TOLERANCE_PX;

  class KeyboardController {
    #ctx;
    #abort = null;

    constructor(ctx) {
      this.#ctx = ctx;
    }

    setEnabled(enabled) {
      if (enabled) {
        if (!this.#abort) {
          this.#abort = new AbortController();
          document.addEventListener("keydown", this.#onKeydown, {
            capture: true,
            signal: this.#abort.signal,
          });
        }
      } else {
        this.#abort?.abort();
        this.#abort = null;
      }
    }

    #findSelected(layers, startIndex, step) {
      const { actions } = this.#ctx;
      for (let i = startIndex; i >= 0 && i < layers.length; i += step) {
        if (actions.isHitLayerSelected(layers[i])) {
          return layers[i];
        }
      }
      return undefined;
    }

    #getPrevious(layers, index, ctrlOnly) {
      return ctrlOnly
        ? this.#findSelected(layers, index - 1, -1)
        : layers.at(index - 1);
    }

    #getNext(layers, index, ctrlOnly) {
      return ctrlOnly
        ? this.#findSelected(layers, index + 1, 1) ||
            this.#findSelected(layers, 0, 1)
        : layers.at(index + 1) || layers.at(0);
    }

    #getAbove(layers, index, ctrlOnly) {
      const cur = layers[index].getBoundingClientRect();
      for (let i = index - 1; i >= 0; i--) {
        const rect = layers[i].getBoundingClientRect();
        if (
          rect.width &&
          rect.height &&
          cur.top >= rect.bottom &&
          (isAligned(rect.left - cur.left) ||
            isAligned(rect.right - cur.right) ||
            rect.left < cur.left)
        ) {
          return layers[i];
        }
      }
      return this.#getPrevious(layers, index, ctrlOnly);
    }

    #getBelow(layers, index, ctrlOnly) {
      const cur = layers[index].getBoundingClientRect();
      for (let i = index + 1; i < layers.length; i++) {
        const rect = layers[i].getBoundingClientRect();
        if (
          rect.width &&
          rect.height &&
          rect.top >= cur.bottom &&
          (isAligned(rect.left - cur.left) ||
            isAligned(rect.right - cur.right) ||
            rect.right > cur.right)
        ) {
          return layers[i];
        }
      }
      return this.#getNext(layers, index, ctrlOnly);
    }

    #toggleRange(layers, start, end) {
      const { actions, actionBar } = this.#ctx;
      const firstState = actions.isHitLayerSelected(layers.at(start));
      const [from, to] = start <= end ? [start, end] : [end, start];
      let targetState = !firstState;

      for (let i = from; i <= to; i++) {
        if (actions.isHitLayerSelected(layers[i]) !== firstState) {
          targetState = firstState;
          break;
        }
      }
      for (let i = from; i <= to; i++) {
        actions.setHitLayerSelected(layers[i], targetState);
      }
      actionBar.scheduleUpdateCounts();
    }

    #moveFocus(target, picker, toggleCurrent) {
      const { actions, focus, api, actionBar } = this.#ctx;
      const layers = [...actions.getAllHitLayers()];
      const index = layers.indexOf(target);

      if (index !== -1) {
        focus.focus(picker(layers, index));
        if (toggleCurrent && target) {
          actions.toggleHitLayer(target);
          actionBar.scheduleUpdateCounts();
        }
        return;
      }

      const masthead = api.mastheadHeight;
      const inViewport = (el) => {
        const rect = el.getBoundingClientRect();
        return rect.top >= masthead && rect.bottom <= window.innerHeight;
      };

      const fallback =
        (focus.current &&
          focus.current !== target &&
          layers.includes(focus.current) &&
          focus.current) ||
        layers.find(inViewport) ||
        layers.at(0);

      focus.focus(fallback);
    }

    #jumpToBoundary(target, boundaryIndex, shift) {
      const { actions, focus } = this.#ctx;
      const layers = [...actions.getAllHitLayers()];
      const boundary = layers.at(boundaryIndex);
      if (!boundary) {
        return;
      }

      focus.focus(boundary);
      boundary.scrollIntoView(
        boundaryIndex !== 0 ? { block: "center" } : false
      );

      if (shift) {
        const from = layers.indexOf(target);
        if (from !== -1) {
          this.#toggleRange(
            layers,
            from,
            boundaryIndex === 0 ? 0 : layers.length - 1
          );
        }
      }
    }

    #stopAndCloseMenu(event) {
      stopEvent(event);
      this.#ctx.actionMenu.close();
    }

    #onKeydown = (event) => {
      if (isTextInputFocused()) {
        return;
      }

      const { actions, actionBar, page, focus } = this.#ctx;
      const ctrl = isCtrlOnly(event);
      const shift = isShiftOnly(event);

      if (ctrl) {
        switch (event.code) {
          case "KeyA":
            this.#stopAndCloseMenu(event);
            if (actionBar.isAllSelected) {
              actions.deselectAll();
            } else {
              actions.selectAll();
            }
            return;

          case "KeyC":
            if (actions.hasSelection()) {
              this.#stopAndCloseMenu(event);
              actions.copy();
            }
            return;

          case "KeyV":
            if (actions.canPaste()) {
              this.#stopAndCloseMenu(event);
              actions.paste();
            }
            return;

          case "KeyX":
            if (actions.hasSelection() && page.canRemoveAny) {
              this.#stopAndCloseMenu(event);
              actions.confirmRemove(true);
            }
            return;
        }
      }

      switch (event.key) {
        case "Insert":
          if (ctrl && actions.hasSelection()) {
            this.#stopAndCloseMenu(event);
            actions.copy();
          } else if (shift && actions.canPaste()) {
            this.#stopAndCloseMenu(event);
            actions.paste();
          }
          return;

        case "Delete":
          if (page.canRemoveAny) {
            if (
              !actions.hasSelection() &&
              focus.current?.classList?.contains(CLASSES.HIT_LAYER)
            ) {
              actions.setHitLayerSelected(focus.current, true);
              actionBar.scheduleUpdateCounts();
            }
            if (actions.hasSelection()) {
              this.#stopAndCloseMenu(event);
              actions.confirmRemove(shift);
            }
          }
          return;
      }

      if (actionBar.hasFocus) {
        return;
      }

      if (
        (event.key === " " || event.key === "Enter") &&
        event.target?.classList?.contains(CLASSES.HIT_LAYER)
      ) {
        stopEvent(event);
        actions.toggleHitLayer(event.target);
        actionBar.updateCounts();
        return;
      }

      switch (event.key) {
        case "Tab":
          stopEvent(event);
          this.#moveFocus(
            event.target,
            (list, i) =>
              shift
                ? this.#getPrevious(list, i, ctrl)
                : this.#getNext(list, i, ctrl),
            false
          );
          break;
        case "ArrowUp":
          stopEvent(event);
          this.#moveFocus(
            event.target,
            (list, i) => this.#getAbove(list, i, ctrl),
            shift
          );
          break;
        case "ArrowDown":
          stopEvent(event);
          this.#moveFocus(
            event.target,
            (list, i) => this.#getBelow(list, i, ctrl),
            shift
          );
          break;
        case "ArrowLeft":
          stopEvent(event);
          this.#moveFocus(
            event.target,
            (list, i) => this.#getPrevious(list, i, ctrl),
            shift
          );
          break;
        case "ArrowRight":
          stopEvent(event);
          this.#moveFocus(
            event.target,
            (list, i) => this.#getNext(list, i, ctrl),
            shift
          );
          break;
        case "Home":
          stopEvent(event);
          this.#jumpToBoundary(event.target, 0, shift);
          break;
        case "End":
          stopEvent(event);
          this.#jumpToBoundary(event.target, -1, shift);
          break;
      }
    };
  }

  ns.KeyboardController = KeyboardController;
})();
