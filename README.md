# YT Batch Actions

<img align="right" src="icons/128.png" width="76" height="76" alt="YT Batch Actions logo" />

**Select, reorder, clean up, copy, and manage multiple YouTube videos at once**

<p>
  <img src="https://img.shields.io/badge/Manifest-V3-282828?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/Chrome-121%2B-4285F4?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome 121+" />
  <img src="https://img.shields.io/badge/Firefox-140%2B-FF7139?style=flat-square&logo=firefoxbrowser&logoColor=white" alt="Firefox 140+" />
  <img src="https://img.shields.io/badge/Telemetry-Zero-2ea44f?style=flat-square" alt="Zero Telemetry" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
</p>

<br clear="right" />

<p align="center">
  <img src="img/1.png" alt="YT Batch Actions on YouTube Home with batch selection and action menu" width="900" />
</p>

Made to feel like a native part of YouTube itself.

> [!IMPORTANT]
> ⚠️ Disclaimer
>
> **No Affiliation**
>
> This project, and its contributors, are not affiliated with, authorized by, endorsed by, or in any way officially connected with Google LLC, YouTube, or any of their subsidiaries or affiliates. **This is an independent, non-profit, and unofficial extension**
>
> **Trademarks**
>
> The names "Google" and "YouTube", as well as related names, marks, emblems, and images, are registered trademarks of their respective owners. Any use of these trademarks is for identification and reference purposes only and does not imply any association with the trademark holder. I have no intention of infringing upon these trademarks or causing harm to the trademark holders.
>
> **Limitation of Liability**
>
> This application (extension) is provided "AS IS", and you use it at your own risk. In no event shall the developers or contributors be liable for any claim, damages, or other liability, including any legal consequences, arising from, out of, or in connection with the software or the use or other dealings in the software. The responsibility for any and all outcomes of using this software rests entirely with the user.

---

## 📦 Install
Publishing in extension stores is in progress. Right now you can install it manually from [Releases](../../releases/latest).

### Chromium browsers (Chrome, Vivaldi, Brave, Edge)
1. Download `yt-batch-actions-chrome-*.zip` from the [latest release](../../releases/latest) and extract it to a permanent folder.
2. Open `chrome://extensions`
3. Enable **Developer mode** in the top-right corner.
4. Drag the zip file onto the `chrome://extensions` page to install it.

### Firefox
Publishing in Firefox Add-ons is in progress.

---

## ✨ Features
- Free, open-source, no tracking, no donate buttons.
- Toggle batch mode anytime via the native button in the YouTube header or press **`Ctrl+M`**.
- Click cards to toggle, `Shift+Click` to select ranges, Select All / Deselect All (`Ctrl+A`), and see the total duration of selected videos by hovering over the counter.
- **Bulk playlist actions** - Add to queue, Save to Watch later, Save to playlist (including creating a new playlist), Mark as watched, or Remove from list.
- **Bulk reordering** - Move to top, Move to bottom, Move here (right-click any target video while in batch mode), and Reverse order for contiguous blocks.
- **Copy, Cut & Paste across playlists and tabs** - Copy (`Ctrl+C`), Cut (`Ctrl+X`), Paste (`Ctrl+V`) (plus `Ctrl+Insert` / `Shift+Insert`) to move or clone videos between playlists effortlessly.
- **Smart auto-selection**:
  - **Select duplicates** - automatically selects extra copies while leaving originals untouched for one-click cleanup (with an option to scan from the end).
  - **Select unavailable videos** - finds deleted and private videos in your playlists.
  - **Select fully watched** - selects 100% watched videos without touching partially watched ones.
- **Load entire playlist / history / page** - automatically loads all remaining items with an inline percentage indicator in the bottom bar (cancel anytime).
- **Works everywhere on YouTube** - Home, Subscriptions, Search, Channels, Playlists (including Courses & Albums), Watch Later, Liked Videos, Watch History, Watch recommendations, and Shorts.
- **Full keyboard navigation** - `Arrow` keys, `Tab`, `Home` / `End`, `Space` / `Enter`, `Shift+Arrows` for range selection, `Ctrl+Arrows` to jump between selected videos, and `Delete` / `Shift+Delete`.

<p align="center">
  <img src="img/3.png" alt="Playlist batch actions menu" width="44%" />
  <img src="img/5.png" alt="Floating bottom selection bar in a playlist" width="52%" />
</p>

### ⚡ Everyday YouTube Quality-of-Life Upgrades
These work seamlessly even **without** turning on batch mode:

- **Right-click any video card** to open YouTube's native `⋮` menu instantly. `Shift + Right-Click` whenever you want the browser's default context menu.
- **Mark as watched** - added directly to every video's `⋮` menu (Home, Playlists, Search, Channels, Watch sidebar, Watch `•••` menu, and Shorts). Updates your YouTube history and fills the red progress bar immediately.
- **Copy clean link** - copies a pure `https://www.youtube.com/watch?v=...` (with `&list=...` when in a playlist) or `https://www.youtube.com/shorts/...` URL without si, pp params.
- **Full Shorts context menu** - upgrades YouTube's Shorts menu with *Add to queue*, *Save to Watch later*, *Save to playlist*, *Mark as watched*, and *Copy link*.
- **Auto-open Shorts description** - automatically expands the description panel when opening Shorts.
- **Restore classic videos & Shorts per row** *(optional toggle)* - brings back YouTube's denser classic grid on Home/Channels/Subscriptions, fuller Shorts shelves, and compact thumbnails in the Watch sidebar.

<p align="center">
  <img src="img/6.png" alt="Enhanced native YouTube context menu with Mark as watched and Copy link" width="720" />
</p>

<p align="center">
  <img src="img/4.png" alt="Native YouTube header toggle button" height="220" />
  <img src="img/2.png" alt="Extension settings popup" height="280" />
</p>

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+M` | Toggle batch selection mode |
| `Ctrl+A` | Select all / Deselect all loaded videos |
| `Ctrl+C` / `Ctrl+Insert` | Copy selected videos |
| `Ctrl+X` / `Shift+Delete` | Cut selected videos |
| `Ctrl+V` / `Shift+Insert` | Paste copied videos into current playlist |
| `Delete` | Remove selected (or focused) video(s) from list |
| `Shift+Click` | Select / deselect a range of videos |
| `Arrow` keys / `Tab` / `Home` / `End` | Navigate video cards |
| `Shift+Arrows` / `Shift+Home` / `Shift+End` | Extend selection with keyboard |
| `Ctrl+Arrows` | Jump to previous / next selected video |
| `Space` / `Enter` | Toggle selection on focused video |
| `Shift + Right-Click` | Open the browser's default context menu on a video |

---

## 🌍 Translations

You can help translating extension to your language on Weblate: https://hosted.weblate.org/projects/yt-batch-actions/

[![Translation status](https://hosted.weblate.org/widget/yt-batch-actions/yt-batch-actions/multi-auto.svg)](https://hosted.weblate.org/engage/yt-batch-actions/)
