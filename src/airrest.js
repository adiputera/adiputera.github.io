/* Interactive controls for the AirREST product landing page */

document.addEventListener("DOMContentLoaded", () => {
    const announcer = document.getElementById("ar-announcer");
    const announce = (msg) => {
        if (announcer) announcer.textContent = msg;
    };

    // Theme toggle (synced with portfolio localStorage key)
    const themeToggle = document.getElementById("ar-theme-toggle");
    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-theme");
            const next = current === "dark" ? "light" : "dark";
            document.documentElement.setAttribute("data-theme", next);
            try {
                localStorage.setItem("theme", next);
            } catch (e) {}
            const meta = document.querySelector('meta[name="theme-color"]');
            if (meta) {
                meta.setAttribute("content", next === "dark" ? "#080d1a" : "#f8fafc");
            }
            const label = next === "dark"
                ? themeToggle.getAttribute("data-label-dark")
                : themeToggle.getAttribute("data-label-light");
            announce(label || next);
        });
    }

    // Mobile drawer toggle
    const menuToggle = document.getElementById("ar-menu-toggle");
    const drawer = document.getElementById("ar-mobile-drawer");
    if (menuToggle && drawer) {
        menuToggle.addEventListener("click", () => {
            const expanded = menuToggle.getAttribute("aria-expanded") === "true";
            menuToggle.setAttribute("aria-expanded", String(!expanded));
            drawer.hidden = expanded;
        });

        drawer.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                menuToggle.setAttribute("aria-expanded", "false");
                drawer.hidden = true;
            });
        });
    }

    // Accessible Tablists (roving tabindex + arrow keys + hidden="until-found" beforematch)
    document.querySelectorAll(".ar-tabs").forEach((tabRoot) => {
        const tablist = tabRoot.querySelector('[role="tablist"]');
        if (!tablist) return;
        const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
        const panels = Array.from(tabRoot.querySelectorAll('[role="tabpanel"]'));

        const activateTab = (nextTab, moveFocus = false) => {
            tabs.forEach((tab) => {
                const selected = tab === nextTab;
                tab.setAttribute("aria-selected", String(selected));
                tab.setAttribute("tabindex", selected ? "0" : "-1");
            });

            panels.forEach((panel) => {
                const match = panel.getAttribute("aria-labelledby") === nextTab.id;
                if (match) {
                    panel.removeAttribute("hidden");
                    panel.setAttribute("tabindex", "0");
                } else {
                    panel.setAttribute("hidden", "until-found");
                    panel.removeAttribute("tabindex");
                }
            });

            nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
            if (moveFocus) nextTab.focus();
        };

        tabs.forEach((tab, index) => {
            tab.addEventListener("click", () => activateTab(tab, false));

            tab.addEventListener("keydown", (event) => {
                let targetIndex = null;
                if (event.key === "ArrowRight") {
                    targetIndex = (index + 1) % tabs.length;
                } else if (event.key === "ArrowLeft") {
                    targetIndex = (index - 1 + tabs.length) % tabs.length;
                } else if (event.key === "Home") {
                    targetIndex = 0;
                } else if (event.key === "End") {
                    targetIndex = tabs.length - 1;
                }

                if (targetIndex !== null) {
                    event.preventDefault();
                    activateTab(tabs[targetIndex], true);
                }
            });
        });

        panels.forEach((panel) => {
            panel.addEventListener("beforematch", () => {
                const ownerId = panel.getAttribute("aria-labelledby");
                const ownerTab = tabs.find((t) => t.id === ownerId);
                if (ownerTab) activateTab(ownerTab, false);
            });
        });
    });

    // Interactive Request Preset Switcher inside Studio Preview
    const presetButtons = Array.from(document.querySelectorAll("[data-preset-id]"));
    const presetPanels = Array.from(document.querySelectorAll("[data-preset-panel]"));

    presetButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-preset-id");
            presetButtons.forEach((b) => {
                b.setAttribute("aria-pressed", String(b === btn));
            });
            presetPanels.forEach((panel) => {
                panel.hidden = panel.getAttribute("data-preset-panel") !== id;
            });
        });
    });

    // Copy snippet buttons
    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const targetId = btn.getAttribute("data-copy-target");
            const codeEl = targetId ? document.getElementById(targetId) : null;
            if (!codeEl || !navigator.clipboard) return;

            try {
                await navigator.clipboard.writeText(codeEl.textContent || "");
                const original = btn.textContent;
                btn.textContent = "Copied!";
                announce("Command copied to clipboard");
                setTimeout(() => {
                    btn.textContent = original;
                }, 1800);
            } catch (e) {}
        });
    });

    // OS-aware smart download buttons & GitHub latest release resolver
    const configEl = document.getElementById("ar-download-config");
    if (configEl) {
        initSmartDownloads(configEl);
    }

    // Native <dialog> lightbox for screenshots
    initScreenshotLightbox();
});

function initScreenshotLightbox() {
    const dialog = document.getElementById("ar-lightbox");
    const triggers = Array.from(document.querySelectorAll(".ar-shot-trigger"));
    if (!dialog || typeof dialog.showModal !== "function" || triggers.length === 0) return;

    const imgEl = document.getElementById("ar-lightbox-img");
    const titleEl = document.getElementById("ar-lightbox-title");
    const captionEl = document.getElementById("ar-lightbox-caption");
    const prevBtn = document.getElementById("ar-lightbox-prev");
    const nextBtn = document.getElementById("ar-lightbox-next");
    let currentIndex = 0;

    const showAt = (idx) => {
        currentIndex = (idx + triggers.length) % triggers.length;
        const trigger = triggers[currentIndex];
        if (imgEl) {
            imgEl.src = trigger.getAttribute("data-lightbox-src") || "";
            imgEl.alt = trigger.getAttribute("data-lightbox-alt") || "";
        }
        if (titleEl) {
            titleEl.textContent = trigger.getAttribute("data-lightbox-title") || "";
        }
        if (captionEl) {
            captionEl.textContent = trigger.getAttribute("data-lightbox-caption") || "";
        }
    };

    triggers.forEach((trigger, index) => {
        trigger.addEventListener("click", () => {
            showAt(index);
            dialog.showModal();
        });
    });

    if (prevBtn) prevBtn.addEventListener("click", () => showAt(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => showAt(currentIndex + 1));

    dialog.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft") {
            event.preventDefault();
            showAt(currentIndex - 1);
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            showAt(currentIndex + 1);
        }
    });

    dialog.addEventListener("close", () => {
        dialog.returnValue = "";
    });

    // Safari fallback for <dialog closedby="any"> light-dismiss
    if (!("closedBy" in HTMLDialogElement.prototype)) {
        const isOutside = (e) => {
            const r = dialog.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialog.addEventListener("pointerdown", (e) => {
            pressedOutside = isOutside(e);
        });
        dialog.addEventListener("pointerup", (e) => {
            if (pressedOutside && isOutside(e)) dialog.close();
        });
    }
}

async function detectDownloadTarget() {
    const ua = navigator.userAgent || "";
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    let arch = "";

    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === "function") {
        try {
            const hints = await navigator.userAgentData.getHighEntropyValues(["architecture"]);
            arch = (hints.architecture || "").toLowerCase();
        } catch (e) {}
    }

    const isIPadOS = platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (/iPhone|iPad|iPod/i.test(ua) || isIPadOS) {
        return { osKey: "unknown", assetKey: null, isDesktop: false };
    }

    if (/Android/i.test(ua)) {
        if (arch === "x86" || /x86_64|x64|amd64/i.test(ua)) {
            return { osKey: "android_x64", assetKey: "android_x64", isDesktop: false };
        }
        return { osKey: "android_arm64", assetKey: "android_arm64", isDesktop: false };
    }

    if (/Win/i.test(platform) || /Windows/i.test(ua)) {
        if (arch === "arm") {
            return { osKey: "unknown", assetKey: null, isDesktop: false };
        }
        return { osKey: "windows_x64", assetKey: "windows_exe", isDesktop: true };
    }

    if (/Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(ua)) {
        return { osKey: "unknown", assetKey: null, isDesktop: true, isLinuxX64: false, isMacOS: true };
    }

    if ((/Linux|X11/i.test(platform) || /Linux|X11/i.test(ua)) && !/CrOS/i.test(ua)) {
        if (arch === "arm" || /aarch64|arm64|armv/i.test(ua + " " + platform)) {
            return { osKey: "unknown", assetKey: null, isDesktop: false, isLinuxX64: false, isMacOS: false };
        }
        return { osKey: "unknown", assetKey: null, isDesktop: true, isLinuxX64: true, isMacOS: false };
    }

    return { osKey: "unknown", assetKey: null, isDesktop: false };
}

function formatAssetSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    const kb = bytes / 1024;
    return `${Math.round(kb)} KB`;
}

function mapReleaseAssets(assets) {
    const matchers = {
        windows_exe: /_x64-setup\.exe$/i,
        windows_msi: /_x64_en-US\.msi$/i,
        macos_arm64: /_aarch64\.dmg$/i,
        macos_x64: /_x64\.dmg$/i,
        linux_appimage: /_amd64\.AppImage$/i,
        linux_deb: /_amd64\.deb$/i,
        linux_rpm: /\.x86_64\.rpm$/i,
        android_arm64: /android-arm64\.apk$/i,
        android_x64: /android-x86_64\.apk$/i
    };

    const mapped = {};
    for (const asset of assets || []) {
        if (!asset || !asset.name || !asset.browser_download_url) continue;
        for (const [key, regex] of Object.entries(matchers)) {
            if (!mapped[key] && regex.test(asset.name)) {
                mapped[key] = {
                    url: asset.browser_download_url,
                    size: typeof asset.size === "number" ? asset.size : 0
                };
            }
        }
    }
    return mapped;
}

async function getLatestReleaseInfo(apiUrl) {
    const cacheKey = "airrest_latest_release_v2";
    const ttlMs = 10 * 60 * 1000;

    try {
        const cachedRaw = sessionStorage.getItem(cacheKey);
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached && Date.now() - cached.ts < ttlMs) {
                return cached.data;
            }
        }
    } catch (e) {}

    try {
        const res = await fetch(apiUrl, {
            headers: { Accept: "application/vnd.github+json" }
        });
        if (!res.ok) return null;
        const json = await res.json();
        const data = {
            tag: json.tag_name || "",
            htmlUrl: json.html_url || "",
            assets: mapReleaseAssets(json.assets)
        };
        try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }));
        } catch (e) {}
        return data;
    } catch (e) {
        return null;
    }
}

async function initSmartDownloads(configEl) {
    let config;
    try {
        config = JSON.parse(configEl.textContent || "{}");
    } catch (e) {
        return;
    }

    const osLabels = config.osLabels || {};
    const fallbackUrl = config.releasesLatestUrl || config.releasesUrl || "https://github.com/adiputera/AirREST/releases";

    const [target, release] = await Promise.all([
        detectDownloadTarget(),
        config.apiUrl ? getLatestReleaseInfo(config.apiUrl) : Promise.resolve(null)
    ]);

    const releasePageUrl = (release && release.htmlUrl) || fallbackUrl;
    const tagSuffix = release && release.tag ? ` · ${release.tag}` : "";

    if (release && release.tag) {
        document.querySelectorAll("[data-ar-release-tag], [data-ar-version]").forEach((el) => {
            el.textContent = release.tag;
        });
        document.querySelectorAll("[data-ar-version-template]").forEach((el) => {
            const tpl = el.getAttribute("data-ar-version-template");
            if (tpl) el.textContent = tpl.replace("{tag}", release.tag);
        });
    }

    const applyButton = (el, label, url) => {
        if (url) el.setAttribute("href", url);
        const labelEl = el.querySelector("[data-ar-download-label]") || el;
        if (label) labelEl.textContent = label;
    };

    const getAssetUrl = (key) => {
        const entry = release && release.assets && key ? release.assets[key] : null;
        if (!entry) return null;
        return typeof entry === "string" ? entry : entry.url || null;
    };

    const getAssetSize = (key) => {
        const entry = release && release.assets && key ? release.assets[key] : null;
        if (!entry || typeof entry !== "object") return "";
        return formatAssetSize(entry.size);
    };

    const autoUrl = (target.assetKey && getAssetUrl(target.assetKey)) || releasePageUrl;
    const autoLabel = (osLabels[target.osKey] || osLabels.unknown || "") + tagSuffix;

    const hasMultiButtons = target.isLinuxX64 || target.isMacOS;

    if (target.isLinuxX64) {
        document.querySelectorAll("[data-ar-linux-quick]").forEach((el) => {
            el.hidden = false;
        });
    }
    if (target.isMacOS) {
        document.querySelectorAll("[data-ar-macos-quick]").forEach((el) => {
            el.hidden = false;
        });
    }

    if (hasMultiButtons) {
        document.querySelectorAll('[data-ar-download="auto"], [data-ar-download="desktop"]').forEach((el) => {
            el.hidden = true;
        });
    } else {
        document.querySelectorAll('[data-ar-download="auto"]').forEach((el) => {
            applyButton(el, autoLabel, autoUrl);
        });

        document.querySelectorAll('[data-ar-download="desktop"]').forEach((el) => {
            if (target.isDesktop) {
                applyButton(el, autoLabel, autoUrl);
            } else {
                applyButton(el, (osLabels.desktop_fallback || osLabels.unknown || "") + tagSuffix, releasePageUrl);
            }
        });
    }

    document.querySelectorAll("[data-ar-asset]").forEach((link) => {
        const key = link.getAttribute("data-ar-asset");
        const directUrl = getAssetUrl(key);
        link.setAttribute("href", directUrl || releasePageUrl);
        const sizeEl = link.querySelector("[data-ar-asset-size]");
        if (sizeEl) {
            sizeEl.textContent = getAssetSize(key);
        }
    });

    document.querySelectorAll("[data-ar-release-link]").forEach((link) => {
        link.setAttribute("href", releasePageUrl);
    });

    document.querySelectorAll('[data-ar-download="nav"]').forEach((el) => {
        el.setAttribute("href", hasMultiButtons ? releasePageUrl : autoUrl);
    });

    document.querySelectorAll('[data-ar-download="android"]').forEach((el) => {
        const apkUrl = getAssetUrl("android_arm64");
        const labelEl = el.querySelector("[data-ar-download-label]") || el;
        const baseLabel = labelEl.textContent || osLabels.android_arm64 || "";
        applyButton(el, baseLabel + tagSuffix, apkUrl || releasePageUrl);
    });
}
