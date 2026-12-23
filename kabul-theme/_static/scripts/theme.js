/* kabul-sphinx-theme — Vanilla JS Interactive Behavior */

(function () {
  "use strict";

  var THEME_KEY = "kabul-theme";
  var SIDEBAR_COLLAPSE_KEY = "kabul-sidebar-collapsed";
  var GROUPS_KEY = "kabul-sidebar-groups";
  var MOBILE_QUERY = "(max-width: 960px)";
  var THEME_CHOICES = ["system", "light", "dark"];

  function getSystemTheme() {
    return window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function normalizeThemePreference(value) {
    return THEME_CHOICES.indexOf(value) !== -1 ? value : "system";
  }

  var themeTransitionTimer = null;

  function suppressThemeTransitions() {
    var root = document.documentElement;
    root.classList.add("kabul-theme-changing");
    if (themeTransitionTimer) window.clearTimeout(themeTransitionTimer);
    themeTransitionTimer = window.setTimeout(function () {
      root.classList.remove("kabul-theme-changing");
      themeTransitionTimer = null;
    }, 60);
  }

  function applyTheme(preference, persist) {
    var pref = normalizeThemePreference(preference);
    var resolved = pref === "system" ? getSystemTheme() : pref;
    var root = document.documentElement;

    if (
      root.dataset.theme !== resolved ||
      root.dataset.themePreference !== pref
    ) {
      // Avoid briefly animating dark text against a not-yet-updated background.
      suppressThemeTransitions();
    }

    root.dataset.theme = resolved;
    root.dataset.themePreference = pref;

    if (persist !== false) {
      try {
        localStorage.setItem(THEME_KEY, pref);
      } catch (e) {}
    }

    document
      .querySelectorAll("[data-kabul-theme-choice]")
      .forEach(function (btn) {
        var active = btn.getAttribute("data-kabul-theme-choice") === pref;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-checked", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
      });
  }

  function initThemeSwitcher() {
    var currentPref = normalizeThemePreference(
      document.documentElement.dataset.themePreference || "system"
    );
    applyTheme(currentPref, false);

    document
      .querySelectorAll("[data-kabul-theme-choice]")
      .forEach(function (btn) {
        btn.addEventListener("click", function () {
          applyTheme(btn.getAttribute("data-kabul-theme-choice"));
        });
      });

    document
      .querySelectorAll(".kabul-theme-segmented")
      .forEach(function (group) {
        group.addEventListener("keydown", function (event) {
          var buttons = Array.prototype.slice.call(
            group.querySelectorAll("[data-kabul-theme-choice]")
          );
          if (!buttons.length) return;

          var key = event.key;
          var activeIndex = buttons.indexOf(document.activeElement);
          if (activeIndex < 0) {
            activeIndex = buttons.findIndex(function (button) {
              return button.classList.contains("is-active");
            });
          }

          var nextIndex = activeIndex;
          if (key === "ArrowRight" || key === "ArrowDown") {
            nextIndex = (activeIndex + 1) % buttons.length;
          } else if (key === "ArrowLeft" || key === "ArrowUp") {
            nextIndex =
              (activeIndex - 1 + buttons.length) % buttons.length;
          } else if (key === "Home") {
            nextIndex = 0;
          } else if (key === "End") {
            nextIndex = buttons.length - 1;
          } else {
            return;
          }

          event.preventDefault();
          var nextButton = buttons[nextIndex];
          applyTheme(nextButton.getAttribute("data-kabul-theme-choice"));
          nextButton.focus();
        });
      });

    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function () {
        if (document.documentElement.dataset.themePreference === "system") {
          applyTheme("system");
        }
      };
      if (mq.addEventListener) {
        mq.addEventListener("change", onChange);
      } else if (mq.addListener) {
        mq.addListener(onChange);
      }
    }
  }

  function initSidebarCollapse() {
    var toggleBtn = document.querySelector("[data-kabul-sidebar-collapse]");
    if (!toggleBtn) return;

    var collapseLabel =
      toggleBtn.getAttribute("data-kabul-collapse-label") ||
      toggleBtn.getAttribute("aria-label") ||
      "Collapse sidebar";
    var expandLabel =
      toggleBtn.getAttribute("data-kabul-expand-label") ||
      toggleBtn.getAttribute("aria-label") ||
      "Expand sidebar";

    function syncAria() {
      var collapsed =
        document.documentElement.dataset.sidebarCollapsed === "true";
      toggleBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      toggleBtn.setAttribute("aria-label", collapsed ? expandLabel : collapseLabel);
      toggleBtn.setAttribute("title", collapsed ? expandLabel : collapseLabel);
    }

    syncAria();

    toggleBtn.addEventListener("click", function () {
      var isCollapsed =
        document.documentElement.dataset.sidebarCollapsed === "true";
      var next = !isCollapsed;
      document.documentElement.dataset.sidebarCollapsed = next
        ? "true"
        : "false";
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
      } catch (e) {}
      syncAria();
    });
  }

  function readSavedGroups() {
    try {
      var raw = localStorage.getItem(GROUPS_KEY);
      var parsed = raw ? JSON.parse(raw) : window.__KABUL_SIDEBAR_GROUPS__;
      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      ) {
        return parsed;
      }
    } catch (e) {}
    return {};
  }

  function initSidebarGroups() {
    var groupsState = readSavedGroups();
    var prepaint = document.getElementById("kabul-prepaint-groups");

    document.querySelectorAll("[data-kabul-group]").forEach(function (groupEl) {
      var gid = groupEl.getAttribute("data-kabul-group");
      var btn = groupEl.querySelector("[data-kabul-group-toggle]");
      if (!gid || !btn) return;

      var isExpanded = Object.prototype.hasOwnProperty.call(groupsState, gid)
        ? Boolean(groupsState[gid])
        : true;

      groupEl.setAttribute(
        "data-group-collapsed",
        isExpanded ? "false" : "true"
      );
      btn.setAttribute("aria-expanded", isExpanded ? "true" : "false");

      btn.addEventListener("click", function () {
        var currentlyCollapsed =
          groupEl.getAttribute("data-group-collapsed") === "true";
        var nextExpanded = currentlyCollapsed;
        groupEl.setAttribute(
          "data-group-collapsed",
          nextExpanded ? "false" : "true"
        );
        btn.setAttribute("aria-expanded", nextExpanded ? "true" : "false");
        groupsState[gid] = nextExpanded;
        try {
          localStorage.setItem(GROUPS_KEY, JSON.stringify(groupsState));
        } catch (e) {}
      });
    });

    // Remove the prepaint rules only after the real attributes are in place.
    if (prepaint) prepaint.remove();
  }

  function closeAllDropdowns(exceptContainer) {
    document.querySelectorAll("[data-kabul-dropdown]").forEach(function (dd) {
      if (exceptContainer && dd === exceptContainer) return;
      var menu = dd.querySelector("[data-kabul-dropdown-menu]");
      var trigger = dd.querySelector("[data-kabul-dropdown-trigger]");
      if (menu) menu.hidden = true;
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    });
  }

  function initDropdowns() {
    document.querySelectorAll("[data-kabul-dropdown]").forEach(function (dd) {
      var trigger = dd.querySelector("[data-kabul-dropdown-trigger]");
      var menu = dd.querySelector("[data-kabul-dropdown-menu]");
      if (!trigger || !menu) return;

      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        var willOpen = menu.hidden;
        closeAllDropdowns(dd);
        closeFooterPopover();
        menu.hidden = !willOpen;
        trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });
    });
  }

  function closeFooterPopover() {
    var popover = document.querySelector("[data-kabul-popover]");
    var trigger = document.querySelector("[data-kabul-popover-trigger]");
    if (popover) popover.hidden = true;
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  }

  function initFooterPopover() {
    var trigger = document.querySelector("[data-kabul-popover-trigger]");
    var popover = document.querySelector("[data-kabul-popover]");
    if (!trigger || !popover) return;

    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      var willOpen = popover.hidden;
      closeAllDropdowns();
      popover.hidden = !willOpen;
      trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    popover.addEventListener("click", function (e) {
      e.stopPropagation();
    });
  }

  function initMobileDrawer() {
    var triggers = document.querySelectorAll("[data-kabul-mobile-toggle]");
    var sidebar = document.getElementById("kabul-sidebar");
    var backdrop = document.querySelector("[data-kabul-sidebar-backdrop]");
    if (!triggers.length || !sidebar) return;

    var mq = window.matchMedia(MOBILE_QUERY);
    var lastTrigger = null;

    function isOpen() {
      return document.body.classList.contains("kabul-mobile-nav-open");
    }

    function syncState(open) {
      document.body.classList.toggle("kabul-mobile-nav-open", open);
      triggers.forEach(function (btn) {
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });

      var hiddenOffscreen = mq.matches && !open;
      if ("inert" in sidebar) sidebar.inert = hiddenOffscreen;
      if (hiddenOffscreen) {
        sidebar.setAttribute("aria-hidden", "true");
      } else {
        sidebar.removeAttribute("aria-hidden");
      }
    }

    function setOpen(open, options) {
      var wasOpen = isOpen();
      var settings = options || {};
      if (open && mq.matches && !wasOpen) {
        lastTrigger = document.activeElement;
      }

      syncState(open);

      if (open && mq.matches) {
        var closeButton = sidebar.querySelector("[data-kabul-mobile-close]");
        if (closeButton) closeButton.focus();
      } else if (
        !open &&
        wasOpen &&
        settings.restoreFocus &&
        lastTrigger &&
        typeof lastTrigger.focus === "function"
      ) {
        lastTrigger.focus();
        lastTrigger = null;
      }
    }

    triggers.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!mq.matches) return;
        var closing = isOpen();
        setOpen(!closing, { restoreFocus: closing });
      });
    });

    if (backdrop) {
      backdrop.addEventListener("click", function () {
        if (isOpen()) setOpen(false, { restoreFocus: true });
      });
    }

    sidebar.querySelectorAll(".kabul-nav-link").forEach(function (link) {
      link.addEventListener("click", function () {
        if (mq.matches && isOpen()) {
          setOpen(false);
        }
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen()) {
        setOpen(false, { restoreFocus: true });
      }
    });

    function onViewportChange() {
      syncState(mq.matches && isOpen());
    }

    if (mq.addEventListener) {
      mq.addEventListener("change", onViewportChange);
    } else if (mq.addListener) {
      mq.addListener(onViewportChange);
    }

    syncState(false);
  }

  function initSearchModal() {
    var modal = document.querySelector("[data-kabul-search-modal]");
    var input = document.querySelector("[data-kabul-search-input]");
    var triggers = document.querySelectorAll("[data-kabul-search-trigger]");
    var closers = document.querySelectorAll("[data-kabul-search-close]");
    if (!modal) return;
    var lastFocus = null;

    function getFocusable() {
      return Array.prototype.slice
        .call(
          modal.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        )
        .filter(function (el) {
          return el.getClientRects().length > 0;
        });
    }

    function openModal() {
      lastFocus = document.activeElement;
      closeAllDropdowns();
      closeFooterPopover();
      modal.hidden = false;
      if (input) {
        input.focus();
        input.select();
      }
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      if (lastFocus && document.contains(lastFocus)) {
        if (typeof lastFocus.focus === "function") lastFocus.focus();
      }
      lastFocus = null;
    }

    triggers.forEach(function (btn) {
      btn.addEventListener("click", openModal);
    });

    closers.forEach(function (el) {
      el.addEventListener("click", closeModal);
    });

    modal.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      var focusable = getFocusable();
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (modal.hidden) openModal();
        else closeModal();
      } else if (e.key === "Escape") {
        closeModal();
        closeFooterPopover();
        closeAllDropdowns();
      }
    });
  }

  function initRightTocScrollSpy() {
    var tocNav = document.querySelector("[data-kabul-toc-spy]");
    if (!tocNav) return;

    var links = Array.prototype.slice.call(
      tocNav.querySelectorAll("a[href^='#']")
    );
    if (!links.length) return;

    var targetMap = [];
    links.forEach(function (link) {
      var rawHref = link.getAttribute("href") || "#";
      var id = decodeURIComponent(rawHref.slice(1));
      var target = id ? document.getElementById(id) : null;
      if (target) targetMap.push({ link: link, target: target });
    });

    if (!targetMap.length) return;

    function setActive(activeLink) {
      links.forEach(function (l) {
        l.classList.toggle("is-active", l === activeLink);
      });
    }

    function getScrollOffset() {
      var header = document.querySelector(".kabul-header");
      var headerHeight = header ? header.getBoundingClientRect().height : 0;
      return headerHeight + 30;
    }

    function updateOnScroll() {
      var offset = getScrollOffset();
      var current = targetMap[0];
      for (var i = 0; i < targetMap.length; i++) {
        var rect = targetMap[i].target.getBoundingClientRect();
        if (rect.top <= offset) {
          current = targetMap[i];
        } else {
          break;
        }
      }
      if (current) setActive(current.link);
    }

    var ticking = false;
    function scheduleUpdate() {
      if (!ticking) {
        window.requestAnimationFrame(function () {
          updateOnScroll();
          ticking = false;
        });
        ticking = true;
      }
    }

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    updateOnScroll();
  }

  function initTableScroll() {
    var tables = document.querySelectorAll(".kabul-article table");
    if (!tables.length) return;

    var labelHost = document.querySelector("[data-kabul-table-label]");
    var tableLabel =
      (labelHost && labelHost.getAttribute("data-kabul-table-label")) ||
      "Scrollable table";

    tables.forEach(function (table) {
      if (
        table.parentElement &&
        table.parentElement.classList.contains("kabul-table-scroll")
      ) {
        return;
      }
      var wrapper = document.createElement("div");
      wrapper.className = "kabul-table-scroll";
      wrapper.tabIndex = 0;
      wrapper.setAttribute("role", "region");
      wrapper.setAttribute("aria-label", tableLabel);
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }

  function initCopyPage() {
    var btn = document.querySelector("[data-kabul-copy-page]");
    if (!btn) return;
    var labelEl = btn.querySelector("[data-kabul-copy-label]");
    var defaultIcon = btn.querySelector(".kabul-copy-icon-default");
    var doneIcon = btn.querySelector(".kabul-copy-icon-done");
    var defaultLabel = btn.getAttribute("data-kabul-copy-label-default") || "Copy page";
    var doneLabel = btn.getAttribute("data-kabul-copy-label-done") || "Copied";

    function showCopied() {
      if (labelEl) labelEl.textContent = doneLabel;
      if (defaultIcon) defaultIcon.hidden = true;
      if (doneIcon) doneIcon.hidden = false;
      window.setTimeout(function () {
        if (labelEl) labelEl.textContent = defaultLabel;
        if (defaultIcon) defaultIcon.hidden = false;
        if (doneIcon) doneIcon.hidden = true;
      }, 1800);
    }

    btn.addEventListener("click", function () {
      var article = document.querySelector(".kabul-article");
      var text = article ? article.innerText.trim() : document.title;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(showCopied, function () {});
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initThemeSwitcher();
    initSidebarCollapse();
    initSidebarGroups();
    initDropdowns();
    initFooterPopover();
    initMobileDrawer();
    initSearchModal();
    initRightTocScrollSpy();
    initTableScroll();
    initCopyPage();

    document.addEventListener("click", function () {
      closeAllDropdowns();
      closeFooterPopover();
    });
  });
})();
