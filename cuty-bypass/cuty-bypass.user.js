// ==UserScript==
// @name         Cuty.io & Cuttty Bypass — Fast, Anti-Ad & Auto Countdown
// @namespace    https://github.com/ArvindSaini978/userscripts/
// @version      1.3.0
// @description  Fast, safe automated bypass for cuty.io and cuttty.com shortlinks. Neutralizes clickjack ad overlays, accelerates the countdown timer safely, auto-submits Cloudflare Turnstile with manual fallback alerts, and updates tab titles with real-time progress.
// @author       ArvindSaini978
// @license      MIT
// @homepageURL  https://github.com/ArvindSaini978/userscripts
// @supportURL   https://github.com/ArvindSaini978/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/cuty-bypass/cuty-bypass.user.js
// @downloadURL  https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/cuty-bypass/cuty-bypass.user.js
// @match        *://*.cuty.io/*
// @match        *://*.cuttty.com/*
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

    if (window.top !== window.self) return;

    // --- CONFIG (Easy to tune if server timing changes) ---
    const CONFIG = {
        TIMER_TICK_MS: 750,          // ~6.0s for an 8s countdown (fastest safe speed before server rejects)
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
        'doubleclick.net'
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

    // --- 3. CLICK-THROUGH SHIELD ---
    const clickjackShield = document.createElement('style');
    clickjackShield.id = 'anti-clickjack-shield';
    clickjackShield.textContent = `
        html > div:not(#cuty-bypass-badge),
        html > iframe,
        div[style*="2147483647"]:not(#cuty-bypass-badge),
        .ad-element,
        .aspace,
        [id^="ad-"],
        [class*="ad-container"],
        .clever-core-ads-offerwall,
        .ads-core-ads-offerwall {
            pointer-events: none !important;
            opacity: 0 !important;
            display: none !important;
        }

        body,
        body *:not(.ad-element):not([class*="ad-container"]):not(.aspace):not(.clever-core-ads-offerwall):not(.ads-core-ads-offerwall) {
            pointer-events: auto !important;
        }

        #cuty-bypass-badge, #cuty-bypass-badge * {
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

    // --- 5. ANTI-POPUP DEFUSERS & EMBEDDED URL DECODER ---
    window.open = () => null;
    window.canRunAds = true;
    window.isAdBlockActive = false;
    window.adblock = false;
    window.adBlockerDetected = false;

    const TARGET_PATTERN = /(pixeldrain|filecrypt|dramaday|mega\.nz|drive\.google|mediafire|1fichier|krakenfiles|gofile|qiwi|rapidgator|ddownload|katfile|nitroflare|turbobit)/i;
    const AD_PATTERN = /(cuty\.io|cuttty|exe\.io|exey|adsterra|doubleclick|monetag|hilltopads)/i;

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

    // --- 6. STATUS HUD & TAB TITLE COMPONENT ---
    let lastHudMsg = '';
    let lastTabMsg = '';
    let lastDotColor = '';

    function setTabTitle(statusBadge) {
        if (statusBadge === lastTabMsg) return;
        lastTabMsg = statusBadge;
        document.title = `${statusBadge} • Auto Bypass | Cuty`;
    }

    function createHUD() {
        if (document.getElementById('cuty-bypass-badge')) return;
        const targetContainer = document.body || document.documentElement;
        if (!targetContainer) return;

        const hud = document.createElement('div');
        hud.id = 'cuty-bypass-badge';
        hud.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;">
                <span id="cuty-dot" style="width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 10px #22c55e;"></span>
                <span id="cuty-text">Detecting Step...</span>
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
        targetContainer.appendChild(hud);
    }

    function updateHUD(hudMsg, shortTabMsg, color) {
        createHUD();
        if (hudMsg !== lastHudMsg) {
            lastHudMsg = hudMsg;
            const txt = document.getElementById('cuty-text');
            if (txt) txt.textContent = hudMsg;
        }
        if (color && color !== lastDotColor) {
            lastDotColor = color;
            const dot = document.getElementById('cuty-dot');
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
        const host = window.location.hostname.toLowerCase();
        return host.includes('cuty.io') || host.includes('cuttty.com');
    }

    function findShortlinkContext() {
        const forms = Array.from(document.querySelectorAll(
            'form#free-submit-form, form#submit-form, [data-ladder-target] form, [data-ladder] form.submit-form, .link-container form'
        )).filter(form => !form.closest('.premium-option'));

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

        // Legacy fallback only if site stops using data-ladder-release entirely
        if (!btn.hasAttribute('data-ladder-release')) {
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

        const countdownEl = scope.querySelector('#countdown, .countdown') || document.getElementById('countdown');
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
        if (container && (container.hasAttribute('data-countdown') || container.querySelector('#countdown, #timer'))) return true;
        return false;
    }

    function attemptClick(btn, now) {
        const attempts = parseInt(btn.dataset.bypassAttempts || '0', 10);
        const lastClick = parseInt(btn.dataset.bypassLastClick || '0', 10);

        if (attempts >= CONFIG.MAX_CLICK_ATTEMPTS) return 'maxed';
        if (lastClick && (now - lastClick < CONFIG.RETRY_COOLDOWN_MS)) return 'cooldown';

        btn.dataset.bypassAttempts = String(attempts + 1);
        btn.dataset.bypassLastClick = String(now);
        btn.click();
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
                if (document.getElementById('cuty-bypass-badge')) {
                    updateHUD("Target Reached!", "✅ Done!", "#22c55e");
                }
                return;
            }

            const ctx = findShortlinkContext();
            if (!ctx) return; // Stay silent on non-shortlink pages (home, login, dashboard, etc.)

            const { container, form, btn } = ctx;
            const now = Date.now();

            // Reset per-step state if DOM replaced the button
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
                    updateHUD("Redirecting to link...", "🚀 Redirecting", "#22c55e");
                } else if (turnstile) {
                    updateHUD("Verifying Turnstile...", "⚡ Verifying", "#22c55e");
                } else {
                    updateHUD("Proceeding to next step...", "⚡ Loading", "#38bdf8");
                }
                return;
            }

            // STEP: CLOUDFLARE TURNSTILE (handles Captcha step, and even merged Captcha+Countdown steps)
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

                // Turnstile is solved — wait for site's hold.js/ladder to actually unlock the button
                if (!unlocked) {
                    updateHUD("Turnstile Solved! Unlocking...", "⚡ Unlocking", "#38bdf8");
                    return;
                }

                const res = attemptClick(btn, now);
                if (res === 'clicked') {
                    updateHUD("Turnstile Solved! Proceeding...", "⚡ Verifying", "#22c55e");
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
                        const res = attemptClick(btn, now);
                        if (res === 'clicked') {
                            updateHUD("Clicking 'Go'...", "🚀 Redirecting", "#22c55e");
                        } else if (res === 'maxed') {
                            updateHUD("Please click 'Go' manually!", "⚠️ Click Go", "#ef4444");
                        }
                    } else {
                        updateHUD("Unlocking link...", "⚡ Unlocking", "#38bdf8");
                    }
                    return;
                }

                // Reset settle timer if countdown is still running
                step3UnlockedAt = null;

                if (remaining !== null && remaining > 0) {
                    updateHUD(`Waiting for timer: ${remaining}s`, `⏳ ${remaining}s`, "#f59e0b");
                } else {
                    updateHUD("Unlocking link...", "⚡ Unlocking", "#38bdf8");
                }
                return;
            }

            // STEP: INITIAL "CONTINUE WITH ADS"
            if (!unlocked) {
                updateHUD("Preparing Step 1...", "⚡ Step 1", "#38bdf8");
                return;
            }

            const res = attemptClick(btn, now);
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
