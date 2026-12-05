// ==UserScript==
// @name         Exe.io & Exeygo Bypass — Fast, Anti-Ad & Auto Countdown
// @namespace    https://github.com/ArvindSaini978/userscripts/
// @version      1.3.0
// @description  Fast and safe automated bypass for exe.io, exey.io and exeygo.com. Blocks persistent clickjack overlays, accelerates the final countdown timer, auto-submits Cloudflare Turnstile with manual fallback, and updates tab titles with real-time progress.
// @author       ArvindSaini978
// @license      MIT
// @homepageURL  https://github.com/ArvindSaini978/userscripts
// @supportURL   https://github.com/ArvindSaini978/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/exe-bypass/exe-bypass.user.js
// @downloadURL  https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/exe-bypass/exe-bypass.user.js
// @match        *://*.exe.io/*
// @match        *://*.exey.io/*
// @match        *://*.exeygo.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/*
 * MIT License
 *
 * Copyright (c) 2026 Arvind Saini
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

(() => {
    'use strict';

    // Exit immediately if running inside an ad or captcha iframe
    if (window.top !== window.self) return;

    // --- CONFIG (Easy to tune if server timing changes) ---
    const CONFIG = {
        TIMER_TICK_MS: 650,          // ~3.9s for a 6s countdown (increase to 750 if server ever rejects)
        STEP3_SETTLE_MS: 150,        // Brief safety buffer after Step 3 button unlocks
        RETRY_COOLDOWN_MS: 1600,     // Retry interval if a click gets swallowed during JS init
        MAX_CLICK_ATTEMPTS: 5,       // Stop retrying after N attempts to avoid infinite loops
        TURNSTILE_ALERT_MS: 7500     // Prompt user if Turnstile stalls (e.g., in background tab)
    };

    // --- 1. SCRIPT KILLER (Neutralizes popunder & tracking ad networks safely) ---
    const AD_DOMAINS = [
        'vaudona.com',
        'wingsmob.com',
        'sads.adsboosters.xyz',
        'llvpn.com',
        'cleverwebserver.com',
        'abscloud.org',
        'doubleclick.net',
        'justkoalas.com',
        'sowve.com'
    ];
    const isBlockedAdUrl = (url) => AD_DOMAINS.some(d => String(url || '').includes(d));
    const originalCreateElement = document.createElement;
    const nativeScriptSrcDesc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src');

    document.createElement = function(tagName, options) {
        const el = originalCreateElement.call(document, tagName, options);
        if (tagName && tagName.toLowerCase() === 'script') {
            const originalSetAttribute = el.setAttribute;
            el.setAttribute = function(name, val) {
                if (String(name).toLowerCase() === 'src' && isBlockedAdUrl(val)) return;
                return originalSetAttribute.apply(this, arguments);
            };
            if (nativeScriptSrcDesc && nativeScriptSrcDesc.set && nativeScriptSrcDesc.get) {
                Object.defineProperty(el, 'src', {
                    set(url) {
                        if (isBlockedAdUrl(url)) return;
                        nativeScriptSrcDesc.set.call(this, url);
                    },
                    get() {
                        return nativeScriptSrcDesc.get.call(this);
                    },
                    configurable: true
                });
            }
        }
        return el;
    };

    // --- 2. SAFE TIMER ACCELERATOR ---
    const originalSetInterval = window.setInterval;
    window.setInterval = function(callback, delay, ...args) {
        if (typeof delay === 'number' && delay >= 900 && delay <= 1100) {
            delay = CONFIG.TIMER_TICK_MS;
        }
        return originalSetInterval.call(window, callback, delay, ...args);
    };

    // --- 3. CLICK-THROUGH SHIELD (Hides overlays via CSS without triggering data-allows-adblock="0") ---
    const clickjackShield = document.createElement('style');
    clickjackShield.id = 'anti-clickjack-shield';
    clickjackShield.textContent = `
        html > div:not(#exe-bypass-badge),
        html > iframe,
        body > iframe,
        div[style*="2147483647"]:not(#exe-bypass-badge),
        iframe[style*="2147483647"],
        iframe[id^="container-"],
        [data-centratag-tag],
        .ad-element,
        .aspace,
        [id^="ad-"],
        [class*="ad-container"],
        [class*="clever-core"],
        .ads-core-ads-offerwall {
            pointer-events: none !important;
            opacity: 0 !important;
            visibility: hidden !important;
            background: transparent !important;
        }

        body,
        body *:not([data-centratag-tag]):not(.ad-element):not([class*="ad-container"]):not([class*="clever-core"]):not([style*="2147483647"]) {
            pointer-events: auto !important;
        }

        #exe-bypass-badge, #exe-bypass-badge * {
            pointer-events: none !important;
        }
    `;
    (document.head || document.documentElement).appendChild(clickjackShield);

    const domObserver = new MutationObserver(() => {
        if (!document.getElementById('anti-clickjack-shield')) {
            (document.head || document.documentElement).appendChild(clickjackShield);
        }
    });
    domObserver.observe(document.documentElement, { childList: true, subtree: true });

    // --- 4. ANTI-SLEEP / BACKGROUND EXECUTION ---
    try {
        const nativeHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden') ||
                                 Object.getOwnPropertyDescriptor(document, 'hidden');
        const isActuallyHidden = () => nativeHiddenDesc && nativeHiddenDesc.get ? nativeHiddenDesc.get.call(document) : false;

        Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
        Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
        Object.defineProperty(document, 'webkitVisibilityState', { get: () => 'visible', configurable: true });
        document.hasFocus = () => true;

        window.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true);
        window.addEventListener('webkitvisibilitychange', e => e.stopImmediatePropagation(), true);
        window.addEventListener('blur', e => e.stopImmediatePropagation(), true);
        window.addEventListener('pagehide', e => e.stopImmediatePropagation(), true);

        // Keep requestAnimationFrame running when tab is in the background
        const nativeRAF = window.requestAnimationFrame;
        const nativeCAF = window.cancelAnimationFrame;
        window.requestAnimationFrame = function(callback) {
            if (isActuallyHidden()) {
                return window.setTimeout(() => callback(performance.now()), 16);
            }
            return nativeRAF.call(window, callback);
        };
        window.cancelAnimationFrame = function(id) {
            window.clearTimeout(id);
            return nativeCAF.call(window, id);
        };
    } catch (e) {}

    // --- 5. ANTI-POPUP DEFUSERS, BACK-BUTTON GUARD & EMBEDDED URL DECODER ---
    window.open = () => null;
    window.canRunAds = true;
    window.isAdBlockActive = false;
    window.adblock = false;
    window.adBlockerDetected = false;
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.loaded = true;

    const originalPushState = history.pushState;
    history.pushState = function(state, title, url) {
        if (url && isBlockedAdUrl(url)) return;
        return originalPushState.apply(this, arguments);
    };

    const TARGET_PATTERN = /(pixeldrain|filecrypt|dramaday|mega\.nz|drive\.google|mediafire|1fichier|krakenfiles|gofile|qiwi|rapidgator|ddownload|katfile|nitroflare|turbobit)/i;
    const AD_PATTERN = /(exe\.io|exey\.io|exeygo|cuty\.io|cuttty|adsterra|doubleclick|monetag|hilltopads|sowve\.com)/i;

    try {
        const params = new URLSearchParams(window.location.search);
        if (params.has('url')) {
            let cleaned = decodeURIComponent(params.get('url')).trim().replace(/-/g, '+').replace(/_/g, '/');
            while (cleaned.length % 4 !== 0) cleaned += '=';
            const decoded = atob(cleaned);
            if (TARGET_PATTERN.test(decoded) && !AD_PATTERN.test(decoded)) {
                window.location.replace(decoded);
                return;
            }
        }
    } catch (e) {}

    // Block rogue click hijacks outside legitimate controls
    document.addEventListener('click', (e) => {
        const t = e.target;
        if (!t || typeof t.closest !== 'function') return;
        const isLegit = t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'A' ||
                        t.closest('form') || t.closest('.cf-turnstile') || t.closest('#exe-bypass-badge');
        if (!isLegit) e.stopPropagation();
    }, true);

    // --- 6. STATUS HUD & TAB TITLE COMPONENT ---
    let lastHudMsg = '';
    let lastTabMsg = '';
    let lastDotColor = '';

    function setTabTitle(statusBadge) {
        if (statusBadge === lastTabMsg) return;
        lastTabMsg = statusBadge;
        document.title = `${statusBadge} • Auto Bypass | Exe`;
    }

    function createHUD() {
        if (document.getElementById('exe-bypass-badge')) return;
        const container = document.body || document.documentElement;
        if (!container) return;

        const hud = document.createElement('div');
        hud.id = 'exe-bypass-badge';
        hud.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;">
                <span id="exe-dot" style="width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 10px #22c55e;"></span>
                <span id="exe-text">Detecting Step...</span>
            </div>
        `;
        hud.style.cssText = `
            position: fixed !important;
            top: 24px !important;
            right: 24px !important;
            background: rgba(30, 41, 59, 0.88) !important;
            backdrop-filter: blur(10px) !important;
            -webkit-backdrop-filter: blur(10px) !important;
            color: #f1f5f9 !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
            font-size: 15px !important;
            font-weight: 600 !important;
            padding: 12px 20px !important;
            border-radius: 12px !important;
            border: 1px solid rgba(255, 255, 255, 0.16) !important;
            box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.35), 0 8px 12px -6px rgba(0, 0, 0, 0.2) !important;
            z-index: 2147483647 !important;
            letter-spacing: 0.35px !important;
            pointer-events: none !important;
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
        `;
        container.appendChild(hud);
    }

    function updateHUD(hudMsg, shortTabMsg, color) {
        createHUD();
        if (hudMsg !== lastHudMsg) {
            lastHudMsg = hudMsg;
            const txt = document.getElementById('exe-text');
            if (txt) txt.textContent = hudMsg;
        }
        if (color && color !== lastDotColor) {
            lastDotColor = color;
            const dot = document.getElementById('exe-dot');
            if (dot) {
                dot.style.background = color;
                dot.style.boxShadow = `0 0 10px ${color}`;
            }
        }
        if (shortTabMsg) setTabTitle(shortTabMsg);
    }

    // --- 7. RESILIENT DOM & STATE HELPERS ---
    const LOCKED_LADDER_STATES = new Set(['counting', 'waiting', 'holding', 'locked', 'busy']);

    function isShortlinkHost() {
        return /(exe\.io|exey\.io|exeygo\.com)/i.test(window.location.hostname);
    }

    function findShortlinkContext() {
        const forms = Array.from(document.querySelectorAll(
            'form#free-submit-form, form#submit-form, form[data-ladder-target], [data-ladder-target] form, [data-ladder] form, .link-container form, form.lp-free, form.submit-form'
        )).filter(form => !form.closest('.premium-option, .lp-plus, [data-upsell]'));

        for (const form of forms) {
            const btn = form.querySelector(
                'button[data-ladder-release], button#submit-button, button[data-ref], button[type="submit"], input[type="submit"]'
            );
            if (btn) {
                const container = form.closest('[data-ladder], .link-container') || form.parentElement;
                return { container, form, btn };
            }
        }
        return null;
    }

    function isButtonBusy(btn) {
        return btn.getAttribute('aria-busy') === 'true' ||
               btn.hasAttribute('data-busy-by');
    }

    function isButtonUnlocked(btn, container) {
        if (!btn || !btn.isConnected) return false;
        if (btn.disabled || btn.hasAttribute('disabled')) return false;
        if (btn.getAttribute('aria-disabled') === 'true') return false;
        if (isButtonBusy(btn)) return false;
        if (btn.hasAttribute('data-held-by')) return false;

        if (container) {
            const ladderState = (container.getAttribute('data-ladder-state') || '').trim().toLowerCase();
            if (ladderState && LOCKED_LADDER_STATES.has(ladderState)) {
                return false;
            }
        }

        // Legacy fallback if site ever reverts from data-ladder-release
        if (!btn.hasAttribute('data-ladder-release')) {
            const countdownEl = document.getElementById('countdown');
            if (countdownEl && countdownEl.hasAttribute('data-state') && countdownEl.getAttribute('data-state') !== 'done') {
                return false;
            }
            const visibleText = (btn.innerText || '').trim().toLowerCase();
            if (visibleText && visibleText.includes('please wait')) return false;
        }

        return true;
    }

    function getRemainingSeconds(container) {
        const scope = container || document;
        const timerEl = scope.querySelector('#timer') || document.getElementById('timer');
        if (timerEl) {
            const match = timerEl.textContent.trim().match(/\d+/);
            if (match) return parseInt(match[0], 10);
        }

        const countdownEl = scope.querySelector('#countdown, .countdown, .lp-ring') || document.getElementById('countdown');
        if (countdownEl) {
            const match = countdownEl.textContent.trim().match(/\d+/);
            if (match) return parseInt(match[0], 10);
        }

        return null;
    }

    function detectTurnstile(form, container) {
        const scope = form || container || document;
        const widget = scope.querySelector('.cf-turnstile, #turnstile-container, [data-captcha]') ||
                       document.getElementById('turnstile-container');
        const tokenInput = scope.querySelector('[name="cf-turnstile-response"]') ||
                           document.querySelector('[name="cf-turnstile-response"]');
        const isCaptchaRef = form && Boolean(form.querySelector('button[data-ref="captcha"]'));

        if (!widget && !tokenInput && !isCaptchaRef) return null;

        const tokenVal = tokenInput ? tokenInput.value.trim() : '';
        const captchaState = widget ? (widget.getAttribute('data-captcha') || '').trim().toLowerCase() : '';
        const isSolved = Boolean(tokenVal) || captchaState === 'solved';

        return { widget, tokenVal, captchaState, isSolved };
    }

    function isCountdownStep(form, container, btn) {
        if (btn && btn.getAttribute('data-ref') === 'show') return true;
        if (form && (form.id === 'submit-form' || form.querySelector('input[name="pass"]'))) return true;
        if (container && (container.hasAttribute('data-countdown') || container.querySelector('#countdown, #timer, .lp-ring'))) return true;
        return false;
    }

    function attemptClick(btn, form, now, allowFormSubmitFallback = false) {
        const attempts = parseInt(btn.dataset.bypassAttempts || '0', 10);
        const lastClick = parseInt(btn.dataset.bypassLastClick || '0', 10);

        if (attempts >= CONFIG.MAX_CLICK_ATTEMPTS) return 'maxed';
        if (lastClick && (now - lastClick < CONFIG.RETRY_COOLDOWN_MS)) return 'cooldown';

        const nextAttempt = attempts + 1;
        btn.dataset.bypassAttempts = String(nextAttempt);
        btn.dataset.bypassLastClick = String(now);

        if (allowFormSubmitFallback && nextAttempt >= 2 && form) {
            HTMLFormElement.prototype.submit.call(form);
        } else {
            btn.click();
        }
        return 'clicked';
    }

    // --- 8. AUTOMATION ENGINE ---
    function startEngine() {
        let turnstileStartTime = null;
        let step3UnlockedAt = null;
        let lastStepBtn = null;

        const loop = originalSetInterval(() => {
            if (!isShortlinkHost()) {
                clearInterval(loop);
                if (document.getElementById('exe-bypass-badge')) {
                    updateHUD("Target Reached!", "✅ Done!", "#22c55e");
                }
                return;
            }

            const ctx = findShortlinkContext();
            if (!ctx) return; // Stay silent on non-shortlink pages (home, login, dashboard, etc.)

            const { container, form, btn } = ctx;
            const now = Date.now();

            if (btn !== lastStepBtn) {
                lastStepBtn = btn;
                turnstileStartTime = null;
                step3UnlockedAt = null;
            }

            const turnstile = detectTurnstile(form, container);
            const hasCountdown = isCountdownStep(form, container, btn);
            const unlocked = isButtonUnlocked(btn, container);
            const busy = isButtonBusy(btn);
            const alreadyClicked = parseInt(btn.dataset.bypassAttempts || '0', 10) > 0;

            // If we already clicked and the site is actively submitting/loading, let it finish cleanly
            if (alreadyClicked && (busy || !unlocked)) {
                if (hasCountdown) {
                    updateHUD("Redirecting...", "🚀 Redirecting", "#22c55e");
                } else if (turnstile) {
                    updateHUD("Verifying Turnstile...", "⚡ Verifying", "#22c55e");
                } else {
                    updateHUD("Proceeding to next step...", "⚡ Loading", "#38bdf8");
                }
                return;
            }

            // STEP: CLOUDFLARE TURNSTILE
            if (turnstile) {
                if (!turnstileStartTime) turnstileStartTime = now;

                if (!turnstile.isSolved) {
                    const elapsed = now - turnstileStartTime;
                    if (elapsed > CONFIG.TURNSTILE_ALERT_MS) {
                        updateHUD("Please click the Captcha manually!", "⚠️ Solve Captcha", "#ef4444");
                        if (turnstile.widget && !turnstile.widget.dataset.scrolled) {
                            turnstile.widget.dataset.scrolled = 'true';
                            turnstile.widget.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                    } else {
                        updateHUD("Waiting for Cloudflare Turnstile...", "🛡️ Captcha", "#f59e0b");
                    }
                    return;
                }

                if (!unlocked) {
                    updateHUD("Turnstile Solved! Unlocking...", "⚡ Unlocking", "#38bdf8");
                    return;
                }

                const res = attemptClick(btn, form, now, true);
                if (res === 'clicked') {
                    updateHUD("Turnstile Solved! Instant Forward...", "⚡ Verifying", "#22c55e");
                } else if (res === 'maxed') {
                    updateHUD("Please click the button manually!", "⚠️ Click Button", "#ef4444");
                }
                return;
            }

            // STEP: COUNTDOWN & FINAL REDIRECT
            if (hasCountdown) {
                const remaining = getRemainingSeconds(container);

                if (unlocked && (remaining === null || remaining === 0)) {
                    if (!step3UnlockedAt) step3UnlockedAt = now;

                    if (now - step3UnlockedAt >= CONFIG.STEP3_SETTLE_MS) {
                        const res = attemptClick(btn, form, now, false);
                        if (res === 'clicked') {
                            updateHUD("Redirecting...", "🚀 Redirecting", "#22c55e");
                        } else if (res === 'maxed') {
                            updateHUD("Please click 'Go' manually!", "⚠️ Click Go", "#ef4444");
                        }
                    } else {
                        updateHUD("Finalizing Link...", "⚡ Unlocking", "#38bdf8");
                    }
                    return;
                }

                step3UnlockedAt = null;

                if (remaining !== null && remaining > 0) {
                    updateHUD(`Waiting for timer: ${remaining}s`, `⏳ ${remaining}s`, "#f59e0b");
                } else {
                    updateHUD("Finalizing Link...", "⚡ Unlocking", "#f59e0b");
                }
                return;
            }

            // STEP: INITIAL "CONTINUE WITH ADS"
            if (!unlocked) {
                updateHUD("Preparing Step 1...", "⚡ Step 1", "#38bdf8");
                return;
            }

            const res = attemptClick(btn, form, now, true);
            if (res === 'clicked') {
                updateHUD("Bypassing Initial Step...", "⚡ Step 1", "#38bdf8");
            } else if (res === 'maxed') {
                updateHUD("Please click 'Continue' manually!", "⚠️ Click Continue", "#ef4444");
            }
        }, 150);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startEngine, { once: true });
    } else {
        startEngine();
    }
})();
