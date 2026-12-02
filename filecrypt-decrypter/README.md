---

#### Filecrypt Instant Decrypter, Bypass & Auto-Resolver
A high-speed, automated link decrypter for Filecrypt containers. Built with native WebCrypto AES-CBC decryption for Click'n'Load (CNL) containers, multi-worker parallel queuing, early-abort network inspection, and isolated per-task retry logic.

---

> ### ⚠️ Script Limited — New Browser Extension Available
>
> Filecrypt's updated bot protection has broken manual link decryption for userscripts. Currently, **Instant Decryption** still works when a **Click'n'Load (CNL)** button is present on the page, but containers without CNL (such as `https://filecrypt.cc/Container/1BCF04A693.html`) will fail to resolve here.
>
> To fix this properly, I built a dedicated **Filecrypt Decryptor Browser Extension** that works on every Filecrypt page using native browser network APIs (invisible `1x–4x` parallel resolution, built-in ad & popup shield, hybrid CNL + manual fallback, offline-link skipping, auto-copy, and built-in GitHub update alerts).
>
> 👉 **[Download the Browser Extension & Setup Guide](https://github.com/ArvindSaini978/Filecrypt-Decryptor/blob/master/browser-extension/README.md)**
>
> **Important:** Please **disable or remove this userscript** after installing the extension—running both at the same time will cause them to conflict on Filecrypt pages.

---


### 📸 Preview

#### Before (Standard Filecrypt)
![Standard Filecrypt UI](https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/filecrypt-decrypter/screenshot-1.png)

#### After (With Instant Decrypter & Auto-Resolver)
![Enhanced Decrypted UI](https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/filecrypt-decrypter/screenshot-2.png)

---

### Features

* **Zero-Latency Click'n'Load (CNL) Engine:** Decrypts container packages entirely in-browser using native Web Crypto (`crypto.subtle` AES-CBC), unlocking links instantaneously with zero server requests.
* **4-Worker Multi-Threaded Queue:** Resolves fallback links via 4 parallel asynchronous workers, calibrated with randomized humanized jitter (`200ms–350ms`) to evade Cloudflare rate limits and HTTP 429 throttling.
* **Early-Abort Header Interception:** Intercepts HTTP `Location` headers at `readyState === 2` and aborts connections immediately, eliminating redundant HTML body downloads and reducing network overhead.
* **Isolated Per-Task Retry Pipeline:** Failed or throttled hops trigger an isolated 2-pass auto-retry cycle without blocking the main worker queue or triggering infinite loops.
* **Dynamic Host Grouping & Formatting:** Aggregates links by provider with color-coded tags and one-click bulk export, including native translation for Pixeldrain fast CDN mirrors (`cdn.pixeldrain.eu.cc`).
* **SPA & Cloudflare Resilient:** Features a self-polling DOM observer that initializes automatically once background security challenges or asynchronous table loads complete.

---

### Supported Domains

- `filecrypt.cc`
- `filecrypt.to`
- `filecrypt.co`
- `filecrypt.org`
- `filecrypt.is`

---

### Interface Controls

* **Mode Badge:** Real-time indicator of the script's current state (e.g., `Instant CNL`, `Auto-Retrying`, or `Ready`).
* **Batch Decrypt & Copy:** Select a specific host from the dropdown to decrypt only those links. Once resolved, 1-click copy exports them all (including pre-formatted Pixeldrain CDN links).
* **↻ Retry Failed:** Appears automatically to let you re-queue failed links without resetting your completed progress.
* **Individual Row Actions:** Use **⚡ Decrypt** or **📋 Copy** on specific rows for precision control, or click the main Download pill once it resolves.
* **Row Pinning:** Click anywhere on a row to highlight it for easy visual tracking across large lists.

---

### About & Maintenance

This is a personal hobby project that I originally built for my own day-to-day use. I decided to publish it on Greasy Fork so other users could benefit from it as well. 

Because it is a personal hobby project, updates will not follow a regular schedule. I will maintain and update it whenever I have free time or when changes affect my own usage.

---

### License

This userscript is distributed under the [MIT License](https://github.com/ArvindSaini978/userscripts/blob/main/LICENSE).
