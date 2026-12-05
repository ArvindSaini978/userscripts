// ==UserScript==
// @name         DramaDay Suite — Shortlink Bypasser, Base64 Decoder & Anti-Ad Shield
// @namespace    https://github.com/ArvindSaini978/userscripts/
// @version      1.3.0
// @description  Fast automated bypasser for DramaDay, Exe.io, Exey, Cuty.io, Ouo.io, and Riviwi. Skips countdown timers, neutralizes ad popups/clickjacks, solves Turnstile, and decodes Base64 download links instantly.
// @author       ArvindSaini978
// @license      MIT
// @homepageURL  https://github.com/ArvindSaini978/userscripts
// @supportURL   https://github.com/ArvindSaini978/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/dramaday-suite/dramaday-suite.user.js
// @downloadURL  https://raw.githubusercontent.com/ArvindSaini978/userscripts/main/dramaday-suite/dramaday-suite.user.js
// @match        *://*.dramaday.me/*
// @match        *://dramaday.me/*
// @match        *://*.exe.io/*
// @match        *://*.exey.io/*
// @match        *://*.exeygo.com/*
// @match        *://*.cuty.io/*
// @match        *://*.cuttty.com/*
// @match        *://*.ouo.io/*
// @match        *://*.ouo.press/*
// @match        *://*.riviwi.com/*
// @match        *://riviwi.com/*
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

const host = window.location.hostname.toLowerCase();

/* =========================================================================
   1. DRAMADAY.ME — BASE64 REWRITER & HREF LOCK
   ========================================================================= */
if (host.includes('dramaday.me')) {
    (function() {
        'use strict';

        const URL_PATTERN = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
        const SHORTENER_HOST = /(^|\.)(exe\.io|exey\.io|exeygo\.com|cuty\.io|cuttty\.com|ouo\.io|ouo\.press|riviwi\.com)$/i;

        function isCleanDecodedUrl(urlStr) {
            if (!urlStr || !URL_PATTERN.test(urlStr)) return false;
            try {
                const u = new URL(urlStr);
                return !SHORTENER_HOST.test(u.hostname);
            } catch (e) {
                return false;
            }
        }

        function tryDecode(encodedStr) {
            if (!encodedStr || typeof encodedStr !== 'string') return null;
            let str = encodedStr.trim();
            for (let i = 0; i < 3; i++) {
                try {
                    let cleaned = decodeURIComponent(str).trim().replace(/-/g, '+').replace(/_/g, '/');
                    while (cleaned.length % 4 !== 0) cleaned += '=';

                    const decoded = atob(cleaned).trim();
                    if (isCleanDecodedUrl(decoded)) return decoded;
                    str = decoded;
                } catch (e) {
                    break;
                }
            }
            return null;
        }

        function extractCleanUrl(urlStr) {
            if (!urlStr) return null;
            try {
                const parsed = new URL(urlStr, window.location.href);

                for (const param of ['url', 'link', 'dest', 'target', 'go', 'dl', 's']) {
                    const val = parsed.searchParams.get(param);
                    if (val) {
                        const decoded = tryDecode(val);
                        if (decoded) return decoded;
                    }
                }

                const candidatePool = `${parsed.search} ${parsed.pathname} ${parsed.hash}`;
                const matches = candidatePool.match(/[A-Za-z0-9+/=_-]{16,}/g);
                if (matches) {
                    for (const match of matches) {
                        const decoded = tryDecode(match);
                        if (decoded) return decoded;
                    }
                }
            } catch (e) {}
            return null;
        }

        function lockAnchorHref(a, cleanUrl) {
            a.dataset.b64Decoded = 'true';
            a.dataset.directUrl = cleanUrl;
            a.title = `Direct Target: ${cleanUrl}`;

            if (a.getAttribute('href') !== cleanUrl) {
                a.setAttribute('href', cleanUrl);
            }

            // Prevent Exe.io/Cuty full-page scripts on dramaday.me from overwriting a.href back
            if (!a.dataset.hrefLocked) {
                a.dataset.hrefLocked = 'true';
                try {
                    Object.defineProperty(a, 'href', {
                        get() { return a.dataset.directUrl || a.getAttribute('href') || ''; },
                        set(val) {
                            const direct = a.dataset.directUrl;
                            a.setAttribute('href', direct || val);
                        },
                        configurable: true
                    });
                } catch (e) {}
            }

            if (!a.dataset.b64Badge) {
                a.dataset.b64Badge = 'true';
                const badge = document.createElement('span');
                badge.textContent = ' ✓';
                badge.style.cssText = 'color:#4ade80;font-weight:bold;font-size:0.85em;margin-left:3px;';
                badge.title = 'Decoded direct link';
                a.appendChild(badge);
            }
        }

        function rewriteAnchors() {
            const anchors = document.querySelectorAll('a[href]');
            anchors.forEach(a => {
                const currentAttr = a.getAttribute('href');
                if (!currentAttr) return;

                // If a page script overwrote a previously decoded anchor, restore it immediately
                if (a.dataset.directUrl) {
                    if (currentAttr !== a.dataset.directUrl) {
                        a.setAttribute('href', a.dataset.directUrl);
                    }
                    return;
                }

                const cleanUrl = extractCleanUrl(currentAttr);
                if (cleanUrl) {
                    lockAnchorHref(a, cleanUrl);
                }
            });
        }

        const runRewrite = () => {
            rewriteAnchors();
            let debounceTimer = null;
            const observer = new MutationObserver(() => {
                if (debounceTimer) clearTimeout(debounceTimer);
                debounceTimer = setTimeout(rewriteAnchors, 120);
            });

            const root = document.body || document.documentElement;
            if (root) {
                observer.observe(root, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['href']
                });
            }
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', runRewrite);
        } else {
            runRewrite();
        }
        window.addEventListener('load', rewriteAnchors);

        // Ensure right-click ("Copy link address") and middle-click always see the clean URL
        const enforceDirectHref = (e) => {
            const a = e.target && typeof e.target.closest === 'function' ? e.target.closest('a') : null;
            if (!a) return;
            const cleanUrl = a.dataset.directUrl || extractCleanUrl(a.getAttribute('href'));
            if (cleanUrl) {
                lockAnchorHref(a, cleanUrl);
            }
        };

        window.addEventListener('mousedown', enforceDirectHref, true);
        window.addEventListener('contextmenu', enforceDirectHref, true);

        // Intercept clicks in capture phase so page scripts cannot hijack navigation
        window.addEventListener('click', (e) => {
            const a = e.target && typeof e.target.closest === 'function' ? e.target.closest('a') : null;
            if (!a) return;

            const cleanUrl = a.dataset.directUrl || extractCleanUrl(a.getAttribute('href'));
            if (cleanUrl) {
                lockAnchorHref(a, cleanUrl);
                e.preventDefault();
                e.stopImmediatePropagation();
                const target = (a.getAttribute('target') === '_blank' || e.ctrlKey || e.metaKey) ? '_blank' : '_self';
                window.open(cleanUrl, target, 'noopener,noreferrer');
            }
        }, true);
    })();
}

/* =========================================================================
   2. CUTY.IO & CUTTTY.COM — v1.3.0 RESILIENT ENGINE
   ========================================================================= */
if (host.includes('cuty.io') || host.includes('cuttty.com')) {
    (() => {
        'use strict';

        if (window.top !== window.self) return;

        const CONFIG = {
            TIMER_TICK_MS: 750,
            STEP3_SETTLE_MS: 150,
            RETRY_COOLDOWN_MS: 1600,
            MAX_CLICK_ATTEMPTS: 5,
            TURNSTILE_ALERT_MS: 7500
        };

        const AD_DOMAINS = [
            'vaudona.com', 'wingsmob.com', 'sads.adsboosters.xyz',
            'llvpn.com', 'cleverwebserver.com', 'abscloud.org', 'doubleclick.net'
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
                        get() { return nativeScriptSrcDesc.get.call(this); },
                        configurable: true
                    });
                }
            }
            return el;
        };

        const originalSetInterval = window.setInterval;
        window.setInterval = function(callback, delay, ...args) {
            if (typeof delay === 'number' && delay >= 900 && delay <= 1100) {
                delay = CONFIG.TIMER_TICK_MS;
            }
            return originalSetInterval.call(window, callback, delay, ...args);
        };

        const clickjackShield = document.createElement('style');
        clickjackShield.id = 'anti-clickjack-shield';
        clickjackShield.textContent = `
            html > div:not(#cuty-bypass-badge),
            html > iframe,
            div[style*="2147483647"]:not(#cuty-bypass-badge),
            .ad-element, .aspace, [id^="ad-"], [class*="ad-container"],
            .clever-core-ads-offerwall, .ads-core-ads-offerwall {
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

        new MutationObserver(() => {
            if (!document.getElementById('anti-clickjack-shield')) {
                (document.head || document.documentElement).appendChild(clickjackShield);
            }
        }).observe(document.documentElement, { childList: true, subtree: true });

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

            const nativeRAF = window.requestAnimationFrame;
            const nativeCAF = window.cancelAnimationFrame;
            window.requestAnimationFrame = function(callback) {
                if (isActuallyHidden()) return window.setTimeout(() => callback(performance.now()), 16);
                return nativeRAF.call(window, callback);
            };
            window.cancelAnimationFrame = function(id) {
                window.clearTimeout(id);
                return nativeCAF.call(window, id);
            };
        } catch (e) {}

        window.open = () => null;
        window.canRunAds = true;
        window.isAdBlockActive = false;
        window.adblock = false;
        window.adBlockerDetected = false;

        const TARGET_PATTERN = /(pixeldrain|filecrypt|dramaday|nflf\.dramaday|mega\.nz|drive\.google|mediafire|1fichier|krakenfiles|gofile|qiwi|rapidgator|ddownload|katfile|nitroflare|turbobit)/i;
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
                position: fixed !important; top: 24px !important; right: 24px !important;
                background: rgba(30, 41, 59, 0.88) !important; backdrop-filter: blur(10px) !important;
                -webkit-backdrop-filter: blur(10px) !important; color: #f1f5f9 !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
                font-size: 15px !important; font-weight: 600 !important; padding: 12px 20px !important;
                border-radius: 12px !important; border: 1px solid rgba(255, 255, 255, 0.16) !important;
                box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.35), 0 8px 12px -6px rgba(0, 0, 0, 0.2) !important;
                z-index: 2147483647 !important; letter-spacing: 0.35px !important; pointer-events: none !important;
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

        const LOCKED_LADDER_STATES = new Set(['counting', 'waiting', 'holding', 'locked', 'busy']);

        function isShortlinkHost() {
            const h = window.location.hostname.toLowerCase();
            return h.includes('cuty.io') || h.includes('cuttty.com');
        }

        function findShortlinkContext() {
            const forms = Array.from(document.querySelectorAll(
                'form#free-submit-form, form#submit-form, form[data-ladder-target], [data-ladder-target] form, [data-ladder] form.submit-form, .link-container form'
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
            return btn.getAttribute('aria-busy') === 'true' || btn.hasAttribute('data-busy-by');
        }

        function isButtonUnlocked(btn, container) {
            if (!btn || !btn.isConnected) return false;
            if (btn.disabled || btn.hasAttribute('disabled')) return false;
            if (btn.getAttribute('aria-disabled') === 'true') return false;
            if (isButtonBusy(btn) || btn.hasAttribute('data-held-by')) return false;

            if (container) {
                const ladderState = (container.getAttribute('data-ladder-state') || '').trim().toLowerCase();
                if (ladderState && LOCKED_LADDER_STATES.has(ladderState)) return false;
            }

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
                if (!ctx) return;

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

                if (alreadyClicked && (busy || !unlocked)) {
                    if (hasCountdown) updateHUD("Redirecting to link...", "🚀 Redirecting", "#22c55e");
                    else if (turnstile) updateHUD("Verifying Turnstile...", "⚡ Verifying", "#22c55e");
                    else updateHUD("Proceeding to next step...", "⚡ Loading", "#38bdf8");
                    return;
                }

                if (turnstile) {
                    if (!turnstileStartTime) turnstileStartTime = now;

                    if (!turnstile.isSolved) {
                        if (now - turnstileStartTime > CONFIG.TURNSTILE_ALERT_MS) {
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

                    const res = attemptClick(btn, now);
                    if (res === 'clicked') updateHUD("Turnstile Solved! Proceeding...", "⚡ Verifying", "#22c55e");
                    else if (res === 'maxed') updateHUD("Please click the button manually!", "⚠️ Click Button", "#ef4444");
                    return;
                }

                if (hasCountdown) {
                    const remaining = getRemainingSeconds(container);

                    if (unlocked && (remaining === null || remaining === 0)) {
                        if (!step3UnlockedAt) step3UnlockedAt = now;

                        if (now - step3UnlockedAt >= CONFIG.STEP3_SETTLE_MS) {
                            const res = attemptClick(btn, now);
                            if (res === 'clicked') updateHUD("Clicking 'Go'...", "🚀 Redirecting", "#22c55e");
                            else if (res === 'maxed') updateHUD("Please click 'Go' manually!", "⚠️ Click Go", "#ef4444");
                        } else {
                            updateHUD("Unlocking link...", "⚡ Unlocking", "#38bdf8");
                        }
                        return;
                    }

                    step3UnlockedAt = null;
                    if (remaining !== null && remaining > 0) {
                        updateHUD(`Waiting for timer: ${remaining}s`, `⏳ ${remaining}s`, "#f59e0b");
                    } else {
                        updateHUD("Unlocking link...", "⚡ Unlocking", "#38bdf8");
                    }
                    return;
                }

                if (!unlocked) {
                    updateHUD("Preparing Step 1...", "⚡ Step 1", "#38bdf8");
                    return;
                }

                const res = attemptClick(btn, now);
                if (res === 'clicked') updateHUD("Bypassing Initial Step...", "⚡ Step 1", "#38bdf8");
                else if (res === 'maxed') updateHUD("Please click 'Continue' manually!", "⚠️ Click Continue", "#ef4444");
            }, 150);
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', startEngine, { once: true });
        } else {
            startEngine();
        }
    })();
}

/* =========================================================================
   3. EXE.IO, EXEY.IO, EXEYGO.COM — v1.3.0 RESILIENT ENGINE
   ========================================================================= */
if (host.includes('exe.io') || host.includes('exey.io') || host.includes('exeygo.com')) {
    (() => {
        'use strict';

        if (window.top !== window.self) return;

        const CONFIG = {
            TIMER_TICK_MS: 650,
            STEP3_SETTLE_MS: 150,
            RETRY_COOLDOWN_MS: 1600,
            MAX_CLICK_ATTEMPTS: 5,
            TURNSTILE_ALERT_MS: 7500
        };

        const AD_DOMAINS = [
            'vaudona.com', 'wingsmob.com', 'sads.adsboosters.xyz',
            'llvpn.com', 'cleverwebserver.com', 'abscloud.org',
            'doubleclick.net', 'justkoalas.com', 'sowve.com'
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
                        get() { return nativeScriptSrcDesc.get.call(this); },
                        configurable: true
                    });
                }
            }
            return el;
        };

        const originalSetInterval = window.setInterval;
        window.setInterval = function(callback, delay, ...args) {
            if (typeof delay === 'number' && delay >= 900 && delay <= 1100) {
                delay = CONFIG.TIMER_TICK_MS;
            }
            return originalSetInterval.call(window, callback, delay, ...args);
        };

        const clickjackShield = document.createElement('style');
        clickjackShield.id = 'anti-clickjack-shield';
        clickjackShield.textContent = `
            html > div:not(#exe-bypass-badge),
            html > iframe, body > iframe,
            div[style*="2147483647"]:not(#exe-bypass-badge),
            iframe[style*="2147483647"], iframe[id^="container-"],
            [data-centratag-tag], .ad-element, .aspace, [id^="ad-"],
            [class*="ad-container"], [class*="clever-core"], .ads-core-ads-offerwall {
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

        new MutationObserver(() => {
            if (!document.getElementById('anti-clickjack-shield')) {
                (document.head || document.documentElement).appendChild(clickjackShield);
            }
        }).observe(document.documentElement, { childList: true, subtree: true });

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

            const nativeRAF = window.requestAnimationFrame;
            const nativeCAF = window.cancelAnimationFrame;
            window.requestAnimationFrame = function(callback) {
                if (isActuallyHidden()) return window.setTimeout(() => callback(performance.now()), 16);
                return nativeRAF.call(window, callback);
            };
            window.cancelAnimationFrame = function(id) {
                window.clearTimeout(id);
                return nativeCAF.call(window, id);
            };
        } catch (e) {}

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

        const TARGET_PATTERN = /(pixeldrain|filecrypt|dramaday|nflf\.dramaday|mega\.nz|drive\.google|mediafire|1fichier|krakenfiles|gofile|qiwi|rapidgator|ddownload|katfile|nitroflare|turbobit)/i;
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

        document.addEventListener('click', (e) => {
            const t = e.target;
            if (!t || typeof t.closest !== 'function') return;
            const isLegit = t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'A' ||
                            t.closest('form') || t.closest('.cf-turnstile') || t.closest('#exe-bypass-badge');
            if (!isLegit) e.stopPropagation();
        }, true);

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
                position: fixed !important; top: 24px !important; right: 24px !important;
                background: rgba(30, 41, 59, 0.88) !important; backdrop-filter: blur(10px) !important;
                -webkit-backdrop-filter: blur(10px) !important; color: #f1f5f9 !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
                font-size: 15px !important; font-weight: 600 !important; padding: 12px 20px !important;
                border-radius: 12px !important; border: 1px solid rgba(255, 255, 255, 0.16) !important;
                box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.35), 0 8px 12px -6px rgba(0, 0, 0, 0.2) !important;
                z-index: 2147483647 !important; letter-spacing: 0.35px !important; pointer-events: none !important;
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
            return btn.getAttribute('aria-busy') === 'true' || btn.hasAttribute('data-busy-by');
        }

        function isButtonUnlocked(btn, container) {
            if (!btn || !btn.isConnected) return false;
            if (btn.disabled || btn.hasAttribute('disabled')) return false;
            if (btn.getAttribute('aria-disabled') === 'true') return false;
            if (isButtonBusy(btn) || btn.hasAttribute('data-held-by')) return false;

            if (container) {
                const ladderState = (container.getAttribute('data-ladder-state') || '').trim().toLowerCase();
                if (ladderState && LOCKED_LADDER_STATES.has(ladderState)) return false;
            }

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
                if (!ctx) return;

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

                if (alreadyClicked && (busy || !unlocked)) {
                    if (hasCountdown) updateHUD("Redirecting...", "🚀 Redirecting", "#22c55e");
                    else if (turnstile) updateHUD("Verifying Turnstile...", "⚡ Verifying", "#22c55e");
                    else updateHUD("Proceeding to next step...", "⚡ Loading", "#38bdf8");
                    return;
                }

                if (turnstile) {
                    if (!turnstileStartTime) turnstileStartTime = now;

                    if (!turnstile.isSolved) {
                        if (now - turnstileStartTime > CONFIG.TURNSTILE_ALERT_MS) {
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
                    if (res === 'clicked') updateHUD("Turnstile Solved! Instant Forward...", "⚡ Verifying", "#22c55e");
                    else if (res === 'maxed') updateHUD("Please click the button manually!", "⚠️ Click Button", "#ef4444");
                    return;
                }

                if (hasCountdown) {
                    const remaining = getRemainingSeconds(container);

                    if (unlocked && (remaining === null || remaining === 0)) {
                        if (!step3UnlockedAt) step3UnlockedAt = now;

                        if (now - step3UnlockedAt >= CONFIG.STEP3_SETTLE_MS) {
                            const res = attemptClick(btn, form, now, false);
                            if (res === 'clicked') updateHUD("Redirecting...", "🚀 Redirecting", "#22c55e");
                            else if (res === 'maxed') updateHUD("Please click 'Go' manually!", "⚠️ Click Go", "#ef4444");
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

                if (!unlocked) {
                    updateHUD("Preparing Step 1...", "⚡ Step 1", "#38bdf8");
                    return;
                }

                const res = attemptClick(btn, form, now, true);
                if (res === 'clicked') updateHUD("Bypassing Initial Step...", "⚡ Step 1", "#38bdf8");
                else if (res === 'maxed') updateHUD("Please click 'Continue' manually!", "⚠️ Click Continue", "#ef4444");
            }, 150);
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', startEngine, { once: true });
        } else {
            startEngine();
        }
    })();
}

/* =========================================================================
   4. OUO.IO & OUO.PRESS — EXACT PRODUCTION BLOCK
   ========================================================================= */
if (host.includes('ouo.io') || host.includes('ouo.press')) {
    (() => {
        'use strict';
        if (window.top !== window.self) return;

        try {
            Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
            Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
            Object.defineProperty(document, 'webkitVisibilityState', { get: () => 'visible', configurable: true });
            document.hasFocus = () => true;

            window.addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true);
            window.addEventListener('webkitvisibilitychange', (e) => e.stopImmediatePropagation(), true);
        } catch (e) {}

        function createHUD() {
            if (document.getElementById('ouo-bypass-badge')) return;

            const hud = document.createElement('div');
            hud.id = 'ouo-bypass-badge';
            hud.innerHTML = `
                <div style="display:flex;align-items:center;gap:10px;">
                    <span id="ouo-dot" style="width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 10px #22c55e;"></span>
                    <span id="ouo-text">Detecting Step...</span>
                </div>
            `;
            hud.style.cssText = `
                position: fixed !important; top: 24px !important; right: 24px !important;
                background: rgba(30, 41, 59, 0.88) !important; backdrop-filter: blur(10px) !important;
                -webkit-backdrop-filter: blur(10px) !important; color: #f1f5f9 !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
                font-size: 15px !important; font-weight: 600 !important; padding: 12px 20px !important;
                border-radius: 12px !important; border: 1px solid rgba(255, 255, 255, 0.16) !important;
                box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.35), 0 8px 12px -6px rgba(0, 0, 0, 0.2) !important;
                z-index: 2147483647 !important; letter-spacing: 0.35px !important; pointer-events: none !important;
                transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
            `;
            (document.body || document.documentElement).appendChild(hud);
        }

        function updateHUD(msg, color) {
            const txt = document.getElementById('ouo-text');
            const dot = document.getElementById('ouo-dot');
            if (txt) txt.textContent = msg;
            if (dot && color) {
                dot.style.background = color;
                dot.style.boxShadow = `0 0 10px ${color}`;
            }
        }

        const initOuo = () => {
            createHUD();

            let stepTriggered = false;
            let loop = null;

            function handleBypass() {
                if (stepTriggered) return;

                const formGo = document.getElementById('form-go');
                if (formGo) {
                    const btnGo = formGo.querySelector('button, input[type="submit"]') || document.getElementById('btn-main');
                    if (btnGo) {
                        stepTriggered = true;
                        if (loop) clearInterval(loop);
                        updateHUD("Step 2: Instant Redirecting...", "#22c55e");
                        btnGo.removeAttribute('disabled');
                        btnGo.click();
                    }
                    return;
                }

                const formCaptcha = document.getElementById('form-captcha');
                const btnMain = document.getElementById('btn-main');

                if (formCaptcha && btnMain) {
                    const turnstileWidget = formCaptcha.querySelector('.cf-turnstile iframe, iframe[src*="cloudflare"]');
                    const turnstileDiv = formCaptcha.querySelector('.cf-turnstile');

                    if (turnstileWidget || turnstileDiv) {
                        stepTriggered = true;
                        if (loop) clearInterval(loop);
                        updateHUD("Triggering Verification...", "#38bdf8");

                        setTimeout(() => {
                            btnMain.removeAttribute('disabled');
                            btnMain.click();
                        }, 250);
                    } else {
                        updateHUD("Awaiting Challenge Widget...", "#f59e0b");
                    }
                }
            }

            handleBypass();

            loop = setInterval(() => {
                if (stepTriggered) {
                    clearInterval(loop);
                    return;
                }
                handleBypass();
            }, 100);

            setTimeout(() => {
                if (loop) clearInterval(loop);
            }, 20000);
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initOuo);
        } else {
            initOuo();
        }
    })();
}

/* =========================================================================
   5. RIVIWI.COM — EXACT PRODUCTION BLOCK
   ========================================================================= */
if (host.includes('riviwi.com')) {
    (function () {
        'use strict';

        if (window.top !== window.self) return;

        const style = document.createElement('style');
        style.textContent = `
            #lite-human-verif-wait, #lite-start-sora-wait, #lite-end-sora-wait {
                display: none !important;
            }
            #lite-human-verif-button, #lite-start-sora-a, #lite-end-sora-button {
                display: inline-block !important;
                visibility: visible !important;
                cursor: pointer !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);

        function createHUD() {
            if (document.getElementById('riviwi-bypass-badge')) return;

            const hud = document.createElement('div');
            hud.id = 'riviwi-bypass-badge';
            hud.innerHTML = `
                <div style="display:flex;align-items:center;gap:10px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 10px #22c55e;"></span>
                    <span>Automatic Bypass Enabled</span>
                </div>
            `;
            hud.style.cssText = `
                position: fixed !important; top: 24px !important; right: 24px !important;
                background: #1e293b !important; color: #f1f5f9 !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
                font-size: 15px !important; font-weight: 600 !important; padding: 12px 20px !important;
                border-radius: 12px !important; border: 1px solid rgba(255, 255, 255, 0.16) !important;
                box-shadow: 0 12px 28px -4px rgba(0, 0, 0, 0.35), 0 8px 12px -6px rgba(0, 0, 0, 0.2) !important;
                z-index: 2147483647 !important; letter-spacing: 0.35px !important; pointer-events: none !important;
                transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
            `;
            document.documentElement.appendChild(hud);
        }

        function isCaptchaUnsolved() {
            const cf = document.querySelector('[name="cf-turnstile-response"]');
            const rc = document.querySelector('[name="g-recaptcha-response"]');
            const hc = document.querySelector('[name="h-captcha-response"]');

            if (cf && !cf.value.trim()) return true;
            if (rc && !rc.value.trim()) return true;
            if (hc && !hc.value.trim()) return true;
            return false;
        }

        function zeroTimer(id) {
            const el = document.getElementById(id);
            if (!el) return;
            const spans = el.getElementsByTagName('span');
            for (let i = 0; i < spans.length; i++) {
                if (/second/i.test(spans[i].textContent) || /^\d+$/.test(spans[i].textContent.trim())) {
                    spans[i].textContent = '0 Seconds';
                }
            }
        }

        function fireClick(el) {
            if (!el) return;

            el.style.display = 'inline-block';
            el.style.visibility = 'visible';
            el.removeAttribute('disabled');

            const anchor = el.closest('a') || (el.tagName === 'A' ? el : null);
            if (anchor) {
                anchor.setAttribute('target', '_self');
                anchor.setAttribute('rel', 'noopener noreferrer');
            }

            const opts = { bubbles: true, cancelable: true, view: window };
            el.dispatchEvent(new MouseEvent('mousedown', opts));
            el.dispatchEvent(new MouseEvent('mouseup', opts));
            el.dispatchEvent(new MouseEvent('click', opts));
            if (typeof el.click === 'function') el.click();
        }

        const initRiviwi = () => {
            createHUD();

            let page1Handled = false;
            let page2Handled = false;
            let attempts = 0;

            const tracker = setInterval(() => {
                attempts++;

                if (!page1Handled) {
                    const btn1 = document.getElementById('lite-human-verif-button');
                    const wait1 = document.getElementById('lite-human-verif-wait');

                    if (btn1) {
                        if (isCaptchaUnsolved()) return;

                        page1Handled = true;
                        zeroTimer('soradodo');
                        zeroTimer('human-verif');
                        if (wait1) wait1.style.display = 'none';

                        fireClick(btn1);
                        return;
                    }
                }

                if (!page2Handled) {
                    const startBtn = document.getElementById('lite-start-sora-a');
                    const startWait = document.getElementById('lite-start-sora-wait');

                    if (startBtn) {
                        page2Handled = true;
                        if (startWait) startWait.style.display = 'none';

                        fireClick(startBtn);

                        const endBtn = document.getElementById('lite-end-sora-button');
                        const endWait = document.getElementById('lite-end-sora-wait');

                        if (endWait) endWait.style.display = 'none';
                        zeroTimer('soradodo-end');
                        zeroTimer('sorabottom');
                        zeroTimer('end-sora');

                        if (endBtn) {
                            clearInterval(tracker);
                            endBtn.style.display = 'inline-block';
                            fireClick(endBtn);

                            const parentLink = endBtn.closest('a');
                            if (parentLink) fireClick(parentLink);
                            return;
                        }
                    }
                }

                const endBtn = document.getElementById('lite-end-sora-button');
                const endWait = document.getElementById('lite-end-sora-wait');
                if (endBtn) {
                    clearInterval(tracker);
                    if (endWait) endWait.style.display = 'none';
                    zeroTimer('soradodo-end');
                    zeroTimer('sorabottom');
                    zeroTimer('end-sora');

                    fireClick(endBtn);
                    const parentLink = endBtn.closest('a');
                    if (parentLink) fireClick(parentLink);
                    return;
                }

                if (attempts > 120) {
                    clearInterval(tracker);
                }
            }, 60);
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initRiviwi);
        } else {
            initRiviwi();
        }
    })();
}
