/* ==========================================================================
   mohtat-sphinx-theme — Interactive UI Controller
   ========================================================================== */
(function () {
  'use strict';

  var STORAGE_MODE_KEY = 'mohtat-theme-mode';
  var STORAGE_SIDEBAR_KEY = 'mohtat-sidebar-collapsed';
  var MOBILE_BREAKPOINT = '(max-width: 1100px)';

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function getMeta(name) {
    var el = qs('meta[name="' + name + '"]');
    return el ? el.getAttribute('content') || '' : '';
  }

  /* ------------------------------------------------------------------------
     1. Platform Keycap Label (Cmd vs Ctrl)
     ------------------------------------------------------------------------ */
  function initPlatformKeys() {
    var isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
    if (!isMac) {
      qsa('[data-mht-mod-key]').forEach(function (el) {
        el.textContent = 'Ctrl';
      });
      qsa('[data-mht-mod-plus]').forEach(function (el) {
        el.removeAttribute('hidden');
      });
      qsa('[data-mht-open-assistant]').forEach(function (el) {
        el.setAttribute('aria-label', 'Ask Assistant (Ctrl+I)');
        el.setAttribute('title', 'Ask Assistant (Ctrl+I)');
      });
    }
  }

  /* ------------------------------------------------------------------------
     2. Color Mode (Light / Dark / Auto)
     ------------------------------------------------------------------------ */
  function resolveTheme(mode) {
    if (mode === 'auto') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    return mode === 'dark' ? 'dark' : 'light';
  }

  function applyThemeMode(mode, persist) {
    if (mode !== 'light' && mode !== 'dark' && mode !== 'auto') {
      mode = 'auto';
    }
    var resolved = resolveTheme(mode);
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', mode);

    if (persist) {
      try {
        localStorage.setItem(STORAGE_MODE_KEY, mode);
      } catch (e) {}
    }

    var toggle = qs('#mht-theme-toggle');
    if (toggle) {
      var labelMap = {
        auto: 'Color mode: System (auto)',
        light: 'Color mode: Light',
        dark: 'Color mode: Dark'
      };
      toggle.setAttribute('data-theme-mode', mode);
      toggle.setAttribute('title', labelMap[mode]);
      toggle.setAttribute('aria-label', labelMap[mode] + ' — click to switch');
      qsa('[data-theme-icon]', toggle).forEach(function (icon) {
        var isCurrent = icon.getAttribute('data-theme-icon') === mode;
        icon.classList.toggle('is-active', isCurrent);
        if (isCurrent) {
          icon.removeAttribute('hidden');
        } else {
          icon.setAttribute('hidden', '');
        }
      });
    }
  }

  function initThemeToggle() {
    var toggle = qs('#mht-theme-toggle');
    var defaultMode = getMeta('mht-default-mode') || 'auto';
    var storedMode = null;
    try {
      storedMode = localStorage.getItem(STORAGE_MODE_KEY);
    } catch (e) {}
    var currentMode =
      (storedMode === 'light' || storedMode === 'dark' || storedMode === 'auto')
        ? storedMode
        : (document.documentElement.getAttribute('data-theme-mode') || defaultMode);
    applyThemeMode(currentMode, false);

    if (toggle) {
      toggle.addEventListener('click', function () {
        var cur = document.documentElement.getAttribute('data-theme-mode') || 'auto';
        var next = cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto';
        applyThemeMode(next, true);
        toggle.setAttribute('data-active-indicator', 'true');
        window.clearTimeout(toggle._mhtIndicatorTimer);
        toggle._mhtIndicatorTimer = window.setTimeout(function () {
          toggle.removeAttribute('data-active-indicator');
        }, 1400);
      });
    }

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () {
        var mode = document.documentElement.getAttribute('data-theme-mode') || 'auto';
        if (mode === 'auto') {
          applyThemeMode('auto', false);
        }
      };
      if (mq.addEventListener) {
        mq.addEventListener('change', onChange);
      } else if (mq.addListener) {
        mq.addListener(onChange);
      }
    }
  }

  /* ------------------------------------------------------------------------
     3. Desktop Sidebar Collapse + Mobile/Tablet Slide-Over Drawers
     ------------------------------------------------------------------------ */
  function initSidebarsAndDrawers() {
    var leftSidebar = qs('#mht-left-sidebar');
    var rightSidebar = qs('#mht-right-sidebar');
    var backdrop = qs('#mht-backdrop');
    var sidebarToggle = qs('#mht-sidebar-toggle');
    var tocToggle = qs('#mht-toc-toggle');
    var mq = window.matchMedia(MOBILE_BREAKPOINT);

    function isMobile() {
      return mq.matches;
    }

    function syncAriaStates() {
      if (sidebarToggle) {
        var expanded = isMobile()
          ? !!(leftSidebar && leftSidebar.classList.contains('is-open'))
          : !document.documentElement.classList.contains('mht-sidebar-is-collapsed');
        sidebarToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      }
      if (tocToggle) {
        var tocExpanded = !!(rightSidebar && rightSidebar.classList.contains('is-open'));
        tocToggle.setAttribute('aria-expanded', tocExpanded ? 'true' : 'false');
      }
    }

    function closeDrawers() {
      if (leftSidebar) leftSidebar.classList.remove('is-open');
      if (rightSidebar) rightSidebar.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-visible');
      document.body.classList.remove('mht-drawer-open');
      syncAriaStates();
    }

    function openDrawer(target) {
      closeDrawers();
      if (!target) return;
      target.classList.add('is-open');
      if (backdrop) backdrop.classList.add('is-visible');
      document.body.classList.add('mht-drawer-open');
      syncAriaStates();
    }

    if (sidebarToggle) {
      sidebarToggle.addEventListener('click', function () {
        if (isMobile()) {
          if (leftSidebar && leftSidebar.classList.contains('is-open')) {
            closeDrawers();
          } else {
            openDrawer(leftSidebar);
          }
        } else {
          var collapsed = document.documentElement.classList.toggle('mht-sidebar-is-collapsed');
          try {
            localStorage.setItem(STORAGE_SIDEBAR_KEY, collapsed ? 'true' : 'false');
          } catch (e) {}
          syncAriaStates();
        }
      });
    }

    if (tocToggle) {
      tocToggle.addEventListener('click', function () {
        if (rightSidebar && rightSidebar.classList.contains('is-open')) {
          closeDrawers();
        } else {
          openDrawer(rightSidebar);
        }
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeDrawers);
    }

    qsa('[data-mht-close-drawers]').forEach(function (btn) {
      btn.addEventListener('click', closeDrawers);
    });

    if (rightSidebar) {
      rightSidebar.addEventListener('click', function (e) {
        if (isMobile() && e.target.closest('a')) {
          closeDrawers();
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeDrawers();
      }
    });

    if (mq.addEventListener) {
      mq.addEventListener('change', function () {
        closeDrawers();
      });
    }

    syncAriaStates();
  }

  /* ------------------------------------------------------------------------
     4. Fullscreen / Wide Reading Mode
     ------------------------------------------------------------------------ */
  function initFullscreen() {
    var btn = qs('#mht-fullscreen-toggle');
    if (!btn) return;

    function syncState() {
      var active = !!(document.fullscreenElement || document.documentElement.classList.contains('mht-wide-mode'));
      document.documentElement.classList.toggle('mht-is-fullscreen', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    btn.addEventListener('click', function () {
      if (document.fullscreenElement) {
        document.documentElement.classList.remove('mht-wide-mode');
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        }
        syncState();
        return;
      }

      if (document.documentElement.requestFullscreen) {
        document.documentElement.classList.add('mht-wide-mode');
        document.documentElement.requestFullscreen().catch(function () {
          // Fallback to CSS wide-mode toggle if browser denies fullscreen
          syncState();
        });
      } else {
        document.documentElement.classList.toggle('mht-wide-mode');
      }
      syncState();
    });

    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement) {
        document.documentElement.classList.remove('mht-wide-mode');
      }
      syncState();
    });
  }

  /* ------------------------------------------------------------------------
     5. Left Navigation Tree (Expand / Collapse Chevrons)
     ------------------------------------------------------------------------ */
  function initNavTree() {
    var nav = qs('#mht-nav-tree');
    if (!nav) return;

    qsa('li', nav).forEach(function (li) {
      var directLink = null;
      var childList = null;
      for (var i = 0; i < li.children.length; i++) {
        var child = li.children[i];
        if (!directLink && child.tagName === 'A') {
          directLink = child;
        } else if (!childList && child.tagName === 'UL') {
          childList = child;
        }
      }

      if (!directLink) return;

      var row = document.createElement('div');
      row.className = 'mht-nav-row';
      li.insertBefore(row, directLink);
      row.appendChild(directLink);

      if (childList && childList.children.length > 0) {
        var hasCurrent = li.classList.contains('current') || !!qs('a.current', li);
        if (!hasCurrent) {
          li.classList.add('is-collapsed');
        }

        var toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'mht-nav-toggle';
        toggle.setAttribute('aria-expanded', hasCurrent ? 'true' : 'false');
        toggle.setAttribute('aria-label', 'Toggle submenu for ' + (directLink.textContent || '').trim());
        toggle.innerHTML =
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" ' +
          'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<polyline points="6 9 12 15 18 9"></polyline></svg>';

        toggle.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          var collapsed = li.classList.toggle('is-collapsed');
          toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        });

        row.appendChild(toggle);
      }
    });

    var activeLink = qs('a.current', nav);
    if (activeLink && activeLink.scrollIntoView) {
      window.requestAnimationFrame(function () {
        try {
          activeLink.scrollIntoView({ block: 'nearest' });
        } catch (e) {}
      });
    }
  }

  /* ------------------------------------------------------------------------
     6. Right Sidebar ScrollSpy
     ------------------------------------------------------------------------ */
  function initScrollSpy() {
    var tocNav = qs('#mht-toc-nav');
    if (!tocNav) return;

    // Hide redundant single outer page-title item if it wraps nested headings
    var topItems = qsa(':scope > ul > li', tocNav);
    if (topItems.length === 1) {
      var topLink = qs(':scope > a', topItems[0]);
      var nestedUl = qs(':scope > ul', topItems[0]);
      if (topLink && nestedUl) {
        topLink.classList.add('mht-toc-page-title');
      }
    }

    var links = qsa('a[href^="#"]', tocNav).filter(function (a) {
      return !a.classList.contains('mht-toc-page-title');
    });
    if (!links.length) return;

    var entries = [];
    links.forEach(function (link) {
      var id = decodeURIComponent(link.getAttribute('href').slice(1));
      if (!id) return;
      var target = document.getElementById(id);
      if (target) {
        entries.push({ link: link, target: target });
      }
    });
    if (!entries.length) return;

    var activeLink = null;
    function setActive(link) {
      if (activeLink === link) return;
      links.forEach(function (a) {
        a.classList.remove('is-active');
      });
      if (link) {
        link.classList.add('is-active');
        // Also highlight immediate parent section link if inside nested submenu
        var parentLi = link.closest('ul') && link.closest('ul').closest('li');
        if (parentLi) {
          var parentLink = qs(':scope > a', parentLi);
          if (parentLink && !parentLink.classList.contains('mht-toc-page-title')) {
            parentLink.classList.add('is-active');
          }
        }
      }
      activeLink = link;
    }

    function onScroll() {
      var offset = 120;
      var current = entries[0].link;
      for (var i = 0; i < entries.length; i++) {
        var rect = entries[i].target.getBoundingClientRect();
        if (rect.top <= offset) {
          current = entries[i].link;
        } else {
          break;
        }
      }
      setActive(current);
    }

    var ticking = false;
    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          window.requestAnimationFrame(function () {
            onScroll();
            ticking = false;
          });
          ticking = true;
        }
      },
      { passive: true }
    );

    onScroll();
  }

  /* ------------------------------------------------------------------------
     7. Sticky Toolbar Scrolled Border & Enhancements (Tables, Copy Code)
     ------------------------------------------------------------------------ */
  function initEnhancements() {
    var toolbar = qs('.mht-toolbar');
    if (toolbar) {
      var updateToolbar = function () {
        toolbar.classList.toggle('is-scrolled', window.scrollY > 8);
      };
      window.addEventListener('scroll', updateToolbar, { passive: true });
      updateToolbar();
    }

    // Wrap wide tables for clean mobile horizontal scroll
    qsa('.mht-article table.docutils').forEach(function (table) {
      if (table.parentElement && table.parentElement.classList.contains('mht-table-scroll')) return;
      var wrap = document.createElement('div');
      wrap.className = 'mht-table-scroll';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });

    // Add Copy button to code blocks
    qsa('.mht-article div.highlight').forEach(function (block) {
      var pre = qs('pre', block);
      if (!pre) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mht-copy-code-btn';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy code to clipboard');
      btn.addEventListener('click', function () {
        var text = pre.textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            btn.textContent = 'Copied';
            btn.classList.add('is-copied');
            window.setTimeout(function () {
              btn.textContent = 'Copy';
              btn.classList.remove('is-copied');
            }, 1500);
          });
        }
      });
      block.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     8. In-Page Tab Bar Component ([data-mht-tabs])
     ------------------------------------------------------------------------ */
  function initTabBars() {
    qsa('[data-mht-tabs]').forEach(function (container) {
      var buttons = qsa('.mht-tab-btn', container);
      var panels = qsa('.mht-tab-panel', container);
      if (!buttons.length || !panels.length) return;

      function activate(index) {
        buttons.forEach(function (btn, idx) {
          var selected = idx === index;
          btn.classList.toggle('is-active', selected);
          btn.setAttribute('aria-selected', selected ? 'true' : 'false');
          btn.setAttribute('tabindex', selected ? '0' : '-1');
        });
        panels.forEach(function (panel, idx) {
          var selected = idx === index;
          panel.classList.toggle('is-active', selected);
          if (selected) {
            panel.removeAttribute('hidden');
          } else {
            panel.setAttribute('hidden', '');
          }
        });
      }

      buttons.forEach(function (btn, idx) {
        btn.addEventListener('click', function () {
          activate(idx);
        });
        btn.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            var nextIdx = (idx + 1) % buttons.length;
            activate(nextIdx);
            buttons[nextIdx].focus();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            var prevIdx = (idx - 1 + buttons.length) % buttons.length;
            activate(prevIdx);
            buttons[prevIdx].focus();
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. Search Engine + Command-Palette Search Modal (Cmd+K / Ctrl+K)
     ------------------------------------------------------------------------ */
  var _searchIndexData = null;
  var _searchLoadingPromise = null;

  function resolveDocHref(docname) {
    var indexUrl = getMeta('mht-search-index') || 'searchindex.js';
    var prefix = indexUrl.replace(/searchindex\.js$/, '');
    return prefix + docname + '.html';
  }

  function loadSearchIndex() {
    if (_searchIndexData) return Promise.resolve(_searchIndexData);
    if (_searchLoadingPromise) return _searchLoadingPromise;

    _searchLoadingPromise = new Promise(function (resolve) {
      var indexUrl = getMeta('mht-search-index');
      if (!indexUrl) {
        resolve(null);
        return;
      }

      var prevSearch = window.Search;
      var prevSetIndex = prevSearch && prevSearch.setIndex;
      window.Search = window.Search || {};
      window.Search.setIndex = function (data) {
        _searchIndexData = data;
        if (typeof prevSetIndex === 'function') {
          try {
            prevSetIndex.call(prevSearch, data);
          } catch (e) {}
        }
        resolve(data);
      };

      var script = document.createElement('script');
      script.src = indexUrl;
      script.async = true;
      script.onerror = function () {
        resolve(null);
      };
      document.head.appendChild(script);
    });

    return _searchLoadingPromise;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function queryIndex(query) {
    if (!_searchIndexData) return [];
    var q = query.trim().toLowerCase();
    if (!q) return [];
    var words = q.split(/\s+/).filter(Boolean);
    var docnames = _searchIndexData.docnames || [];
    var titles = _searchIndexData.titles || [];
    var titleterms = _searchIndexData.titleterms || {};
    var terms = _searchIndexData.terms || {};
    var scores = {};

    function bump(docId, points) {
      scores[docId] = (scores[docId] || 0) + points;
    }

    for (var i = 0; i < titles.length; i++) {
      var t = (titles[i] || '').toLowerCase();
      if (t.indexOf(q) !== -1) {
        bump(i, 40);
      } else {
        for (var w = 0; w < words.length; w++) {
          if (t.indexOf(words[w]) !== -1) bump(i, 12);
        }
      }
    }

    words.forEach(function (word) {
      Object.keys(titleterms).forEach(function (key) {
        if (key.indexOf(word) !== -1) {
          var ids = titleterms[key];
          (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
            bump(id, 18);
          });
        }
      });
      Object.keys(terms).forEach(function (key) {
        if (key.indexOf(word) !== -1) {
          var ids = terms[key];
          (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
            bump(id, 4);
          });
        }
      });
    });

    return Object.keys(scores)
      .map(function (id) {
        var idx = parseInt(id, 10);
        return {
          docname: docnames[idx],
          title: titles[idx] || docnames[idx],
          score: scores[id]
        };
      })
      .filter(function (item) {
        return !!item.docname;
      })
      .sort(function (a, b) {
        return b.score - a.score;
      });
  }

  function initSearchModal() {
    var modal = qs('#mht-search-modal');
    var input = qs('#mht-search-modal-input');
    var resultsBox = qs('#mht-search-modal-results');
    var form = qs('#mht-search-modal-form');
    if (!modal || !input || !resultsBox) return;

    var selectedIdx = -1;

    function renderResults(query) {
      var trimmed = query.trim();
      selectedIdx = -1;

      if (!trimmed) {
        resultsBox.innerHTML = '';
        resultsBox.setAttribute('hidden', '');
        return;
      }

      var hits = queryIndex(trimmed).slice(0, 10);
      var searchPage = getMeta('mht-search-page') || 'search.html';
      if (searchPage === '#') searchPage = 'search.html';
      var fullSearchHref = searchPage + '?q=' + encodeURIComponent(trimmed);

      if (!hits.length) {
        resultsBox.innerHTML =
          '<div class="mht-search-empty">No instant matches for “' +
          escapeHtml(trimmed) +
          '”.</div>' +
          '<a class="mht-search-footer-action" href="' +
          escapeHtml(fullSearchHref) +
          '">Search all documentation pages →</a>';
        resultsBox.removeAttribute('hidden');
        return;
      }

      var itemsHtml = hits
        .map(function (hit) {
          var href = resolveDocHref(hit.docname);
          return (
            '<li><a class="mht-search-result-link" href="' +
            escapeHtml(href) +
            '">' +
            '<span class="mht-search-result-title">' +
            escapeHtml(hit.title) +
            '</span>' +
            '<span class="mht-search-result-snippet">' +
            escapeHtml(hit.docname) +
            '</span></a></li>'
          );
        })
        .join('');

      resultsBox.innerHTML =
        '<ul class="mht-search-result-list">' +
        itemsHtml +
        '</ul>' +
        '<a class="mht-search-footer-action" href="' +
        escapeHtml(fullSearchHref) +
        '">View all results for “' +
        escapeHtml(trimmed) +
        '” →</a>';
      resultsBox.removeAttribute('hidden');
    }

    function openModal() {
      modal.removeAttribute('hidden');
      document.body.classList.add('mht-modal-open');
      input.focus();
      input.select();
      loadSearchIndex().then(function () {
        if (input.value.trim()) {
          renderResults(input.value);
        }
      });
    }

    function closeModal() {
      modal.setAttribute('hidden', '');
      document.body.classList.remove('mht-modal-open');
      selectedIdx = -1;
    }

    qsa('[data-mht-open-search]').forEach(function (trigger) {
      trigger.addEventListener('click', openModal);
    });

    qsa('[data-mht-close-search]').forEach(function (closer) {
      closer.addEventListener('click', closeModal);
    });

    input.addEventListener('input', function () {
      if (_searchIndexData) {
        renderResults(input.value);
      } else {
        loadSearchIndex().then(function () {
          renderResults(input.value);
        });
      }
    });

    input.addEventListener('keydown', function (e) {
      var resultLinks = qsa('.mht-search-result-link', resultsBox);
      if (e.key === 'ArrowDown' && resultLinks.length) {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % resultLinks.length;
        resultLinks.forEach(function (el, idx) {
          el.classList.toggle('is-selected', idx === selectedIdx);
        });
        resultLinks[selectedIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp' && resultLinks.length) {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + resultLinks.length) % resultLinks.length;
        resultLinks.forEach(function (el, idx) {
          el.classList.toggle('is-selected', idx === selectedIdx);
        });
        resultLinks[selectedIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && selectedIdx >= 0 && resultLinks[selectedIdx]) {
        e.preventDefault();
        window.location.href = resultLinks[selectedIdx].getAttribute('href');
      }
    });

    if (form) {
      form.addEventListener('submit', function (e) {
        if (!input.value.trim()) {
          e.preventDefault();
          return;
        }
        if (form.getAttribute('action') === '#') {
          e.preventDefault();
          closeModal();
          var pageInput = qs('#mht-search-page-input');
          if (pageInput) {
            pageInput.value = input.value;
            pageInput.dispatchEvent(new Event('input'));
          }
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modal.hasAttribute('hidden')) {
          openModal();
        } else {
          closeModal();
        }
      } else if (e.key === 'Escape' && !modal.hasAttribute('hidden')) {
        e.preventDefault();
        closeModal();
      }
    });
  }

  function initSearchPage() {
    var page = qs('#mht-search-page');
    var form = qs('#mht-search-page-form');
    var input = qs('#mht-search-page-input');
    var container = qs('#search-results');
    if (!page || !input || !container) return;

    function renderPageResults(query) {
      var trimmed = query.trim();
      if (!trimmed) {
        container.innerHTML = '';
        return;
      }
      var hits = queryIndex(trimmed);
      if (!hits.length) {
        container.innerHTML =
          '<h2>Search Results</h2><p>No matching pages were found for “' +
          escapeHtml(trimmed) +
          '”.</p>';
        return;
      }
      var listHtml = hits
        .map(function (hit) {
          return (
            '<li><a href="' +
            escapeHtml(resolveDocHref(hit.docname)) +
            '">' +
            escapeHtml(hit.title) +
            '</a><p class="context">' +
            escapeHtml(hit.docname) +
            '</p></li>'
          );
        })
        .join('');
      container.innerHTML =
        '<h2>Search Results (' + hits.length + ')</h2><ul class="search">' + listHtml + '</ul>';
    }

    var params = new URLSearchParams(window.location.search || '');
    var initialQ = params.get('q') || '';
    if (initialQ) {
      input.value = initialQ;
      loadSearchIndex().then(function () {
        renderPageResults(initialQ);
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        loadSearchIndex().then(function () {
          renderPageResults(input.value);
        });
      });
    }

    input.addEventListener('input', function () {
      loadSearchIndex().then(function () {
        renderPageResults(input.value);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', function () {
    initPlatformKeys();
    initThemeToggle();
    initSidebarsAndDrawers();
    initFullscreen();
    initNavTree();
    initScrollSpy();
    initEnhancements();
    initTabBars();
    initSearchModal();
    initSearchPage();
  });
})();
