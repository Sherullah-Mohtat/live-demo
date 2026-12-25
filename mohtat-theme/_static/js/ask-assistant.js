/* ==========================================================================
   mohtat-sphinx-theme — Ask Assistant Drawer & RAG Client
   ========================================================================== */
(function () {
  'use strict';

  var STORAGE_HISTORY_KEY = 'mohtat-assistant-history';
  var MAX_TEXTAREA_HEIGHT = 140;

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function isMacPlatform() {
    return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  }

  function isSafeUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return false;
    var trimmed = rawUrl.trim();
    if (!trimmed) return false;
    if (
      trimmed.charAt(0) === '#' ||
      trimmed.charAt(0) === '/' ||
      trimmed.indexOf('./') === 0 ||
      trimmed.indexOf('../') === 0
    ) {
      return !/^\/\//.test(trimmed);
    }
    var schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
    if (!schemeMatch) {
      return !/^\s*(javascript|data|vbscript):/i.test(trimmed);
    }
    var scheme = schemeMatch[1].toLowerCase();
    return scheme === 'http' || scheme === 'https';
  }

  function isExternalUrl(url) {
    return /^https?:\/\//i.test(url.trim());
  }

  function isEditableTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.isContentEditable) return true;
    return !!(el.closest && el.closest('[contenteditable="true"], [contenteditable=""]'));
  }

  function loadConfig() {
    var el = qs('#mht-assistant-config');
    var fallback = {
      enabled: true,
      title: 'Ask Assistant',
      placeholder: 'Ask a question about the docs...',
      endpoint: '',
      headers: {},
      starterPrompts: [],
      disclaimer: 'AI answers may be inaccurate. Verify with the documentation.',
      project: '',
      docsConfigUrl: ''
    };
    if (!el) return fallback;
    try {
      var parsed = JSON.parse(el.textContent || '{}');
      return Object.assign({}, fallback, parsed || {});
    } catch (e) {
      return fallback;
    }
  }

  function loadHistory() {
    try {
      var raw = sessionStorage.getItem(STORAGE_HISTORY_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) {
        return (
          item &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.content === 'string'
        );
      });
    } catch (e) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      sessionStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch (e) {}
  }

  function clearStoredHistory() {
    try {
      sessionStorage.removeItem(STORAGE_HISTORY_KEY);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------------
     Safe DOM Markdown Renderer (No innerHTML)
     ------------------------------------------------------------------------ */
  function appendInlineNodes(parent, text) {
    var tokenRegex = /(`[^`]+`)|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*([^*]+)\*\*)|(https?:\/\/[^\s<>()]+)/g;
    var lastIndex = 0;
    var match;

    while ((match = tokenRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      if (match[1]) {
        var code = document.createElement('code');
        code.textContent = match[1].slice(1, -1);
        parent.appendChild(code);
      } else if (match[2]) {
        var label = match[3];
        var href = match[4];
        if (isSafeUrl(href)) {
          var link = document.createElement('a');
          link.href = href;
          link.textContent = label;
          if (isExternalUrl(href)) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
          }
          parent.appendChild(link);
        } else {
          parent.appendChild(document.createTextNode(match[2]));
        }
      } else if (match[5]) {
        var strong = document.createElement('strong');
        strong.textContent = match[6];
        parent.appendChild(strong);
      } else if (match[7]) {
        var rawUrl = match[7];
        var trailing = '';
        while (/[.,;:!?]$/.test(rawUrl)) {
          trailing = rawUrl.slice(-1) + trailing;
          rawUrl = rawUrl.slice(0, -1);
        }
        if (isSafeUrl(rawUrl)) {
          var bareLink = document.createElement('a');
          bareLink.href = rawUrl;
          bareLink.textContent = rawUrl;
          bareLink.target = '_blank';
          bareLink.rel = 'noopener noreferrer';
          parent.appendChild(bareLink);
          if (trailing) {
            parent.appendChild(document.createTextNode(trailing));
          }
        } else {
          parent.appendChild(document.createTextNode(match[7]));
        }
      }

      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function createCodeBlockElement(lang, codeText) {
    var wrapper = document.createElement('div');
    wrapper.className = 'mht-assistant-code-block';

    var header = document.createElement('div');
    header.className = 'mht-assistant-code-header';

    var langLabel = document.createElement('span');
    langLabel.textContent = lang || 'code';

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'mht-assistant-code-copy';
    copyBtn.textContent = 'Copy';
    copyBtn.setAttribute('aria-label', 'Copy code to clipboard');
    copyBtn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(codeText).then(function () {
          copyBtn.textContent = 'Copied';
          copyBtn.classList.add('is-copied');
          window.setTimeout(function () {
            copyBtn.textContent = 'Copy';
            copyBtn.classList.remove('is-copied');
          }, 1500);
        }).catch(function () {});
      }
    });

    header.appendChild(langLabel);
    header.appendChild(copyBtn);

    var pre = document.createElement('pre');
    var code = document.createElement('code');
    code.textContent = codeText;
    pre.appendChild(code);

    wrapper.appendChild(header);
    wrapper.appendChild(pre);
    return wrapper;
  }

  function parseProseBlocks(lines) {
    var blocks = [];
    var currentParagraph = [];
    var currentList = null;

    function flushParagraph() {
      if (currentParagraph.length) {
        blocks.push({ type: 'paragraph', lines: currentParagraph.slice() });
        currentParagraph = [];
      }
    }

    function flushList() {
      if (currentList && currentList.length) {
        blocks.push({ type: 'list', items: currentList.slice() });
      }
      currentList = null;
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();
      var listMatch = line.match(/^\s*[-*+]\s+(.+)$/);

      if (!trimmed) {
        flushParagraph();
        flushList();
      } else if (listMatch) {
        flushParagraph();
        if (!currentList) currentList = [];
        currentList.push(listMatch[1]);
      } else {
        flushList();
        currentParagraph.push(line);
      }
    }

    flushParagraph();
    flushList();
    return blocks;
  }

  function renderMessageContent(container, text) {
    var normalized = String(text || '').replace(/\r\n?/g, '\n');
    var lines = normalized.split('\n');
    var segments = [];
    var proseLines = [];
    var inCode = false;
    var codeLang = '';
    var codeLines = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var fenceMatch = line.match(/^\s*```([a-zA-Z0-9_+-]*)\s*$/);
      if (fenceMatch && !inCode) {
        if (proseLines.length) {
          segments.push({ type: 'prose', lines: proseLines });
          proseLines = [];
        }
        inCode = true;
        codeLang = fenceMatch[1] || '';
        codeLines = [];
      } else if (inCode && /^\s*```\s*$/.test(line)) {
        segments.push({ type: 'code', lang: codeLang, code: codeLines.join('\n') });
        inCode = false;
        codeLang = '';
        codeLines = [];
      } else if (inCode) {
        codeLines.push(line);
      } else {
        proseLines.push(line);
      }
    }

    if (inCode) {
      segments.push({ type: 'code', lang: codeLang, code: codeLines.join('\n') });
    } else if (proseLines.length) {
      segments.push({ type: 'prose', lines: proseLines });
    }

    if (!segments.length) {
      var emptyP = document.createElement('p');
      emptyP.textContent = '';
      container.appendChild(emptyP);
      return;
    }

    segments.forEach(function (seg) {
      if (seg.type === 'code') {
        container.appendChild(createCodeBlockElement(seg.lang, seg.code));
        return;
      }
      var blocks = parseProseBlocks(seg.lines);
      blocks.forEach(function (block) {
        if (block.type === 'list') {
          var ul = document.createElement('ul');
          block.items.forEach(function (itemText) {
            var li = document.createElement('li');
            appendInlineNodes(li, itemText);
            ul.appendChild(li);
          });
          container.appendChild(ul);
        } else if (block.type === 'paragraph') {
          var p = document.createElement('p');
          block.lines.forEach(function (pLine, idx) {
            if (idx > 0) {
              p.appendChild(document.createElement('br'));
            }
            appendInlineNodes(p, pLine);
          });
          container.appendChild(p);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Controller
     ------------------------------------------------------------------------ */
  function initAskAssistant() {
    var drawer = qs('#mht-assistant-drawer');
    var backdrop = qs('#mht-assistant-backdrop');
    var messagesEl = qs('#mht-assistant-messages');
    var form = qs('#mht-assistant-form');
    var input = qs('#mht-assistant-input');
    var sendBtn = qs('#mht-assistant-send');
    var clearBtn = qs('#mht-assistant-clear');
    var triggers = qsa('[data-mht-open-assistant]');
    var closers = qsa('[data-mht-close-assistant]');

    if (!drawer || !messagesEl || !form || !input || !sendBtn) return;

    var config = loadConfig();
    var history = loadHistory();
    var isLoading = false;
    var activeAbortController = null;
    var lastFocusedBeforeOpen = null;

    function isConfigured() {
      return Boolean(
        (config.endpoint && config.endpoint.trim()) ||
          typeof window.MohtatAssistantAdapter === 'function'
      );
    }

    function isOpen() {
      return drawer.classList.contains('is-open');
    }

    function syncSendButton() {
      sendBtn.disabled = isLoading || !input.value.trim();
    }

    function syncClearButton() {
      if (!clearBtn) return;
      clearBtn.disabled = history.length === 0 && !isLoading;
    }

    function resizeInput() {
      input.style.height = 'auto';
      var nextHeight = Math.min(input.scrollHeight, MAX_TEXTAREA_HEIGHT);
      input.style.height = nextHeight + 'px';
    }

    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function closeConflictingOverlays() {
      var leftSidebar = qs('#mht-left-sidebar');
      var rightSidebar = qs('#mht-right-sidebar');
      var shellBackdrop = qs('#mht-backdrop');
      if (leftSidebar) leftSidebar.classList.remove('is-open');
      if (rightSidebar) rightSidebar.classList.remove('is-open');
      if (shellBackdrop) shellBackdrop.classList.remove('is-visible');
      document.body.classList.remove('mht-drawer-open');

      var searchModal = qs('#mht-search-modal');
      if (searchModal && !searchModal.hasAttribute('hidden')) {
        searchModal.setAttribute('hidden', '');
        document.body.classList.remove('mht-modal-open');
      }
    }

    function buildSetupGuideCard() {
      var card = document.createElement('div');
      card.className = 'mht-assistant-setup-card';

      var title = document.createElement('h3');
      title.className = 'mht-assistant-setup-title';
      title.textContent = 'Connect your AI or RAG backend';
      card.appendChild(title);

      var p1 = document.createElement('p');
      p1.appendChild(document.createTextNode('Set '));
      var c1 = document.createElement('code');
      c1.textContent = 'ask_assistant_endpoint';
      p1.appendChild(c1);
      p1.appendChild(document.createTextNode(' in '));
      var c2 = document.createElement('code');
      c2.textContent = 'conf.py';
      p1.appendChild(c2);
      p1.appendChild(document.createTextNode(' under '));
      var c3 = document.createElement('code');
      c3.textContent = 'html_theme_options';
      p1.appendChild(c3);
      p1.appendChild(document.createTextNode(' to POST queries to your RAG service.'));
      card.appendChild(p1);

      var p2 = document.createElement('p');
      p2.appendChild(document.createTextNode('Or define '));
      var c4 = document.createElement('code');
      c4.textContent = 'window.MohtatAssistantAdapter';
      p2.appendChild(c4);
      p2.appendChild(document.createTextNode(' in '));
      var c5 = document.createElement('code');
      c5.textContent = '_static/custom.js';
      p2.appendChild(c5);
      p2.appendChild(document.createTextNode(' to connect any custom client or proxy.'));
      card.appendChild(p2);

      if (config.docsConfigUrl && isSafeUrl(config.docsConfigUrl)) {
        var link = document.createElement('a');
        link.className = 'mht-assistant-setup-link';
        link.href = config.docsConfigUrl;
        link.textContent = 'Open Configuration docs →';
        card.appendChild(link);
      }

      return card;
    }

    function renderEmptyState() {
      var empty = document.createElement('div');
      empty.className = 'mht-assistant-empty';

      if (!isConfigured()) {
        empty.appendChild(buildSetupGuideCard());
      } else {
        var intro = document.createElement('p');
        intro.className = 'mht-assistant-empty-intro';
        intro.textContent = config.project
          ? 'Ask a question about ' + config.project + '.'
          : 'Ask a question about the documentation.';
        empty.appendChild(intro);
      }

      if (Array.isArray(config.starterPrompts) && config.starterPrompts.length > 0) {
        var label = document.createElement('p');
        label.className = 'mht-assistant-starters-label';
        label.textContent = 'Suggested prompts';
        empty.appendChild(label);

        var startersWrap = document.createElement('div');
        startersWrap.className = 'mht-assistant-starters';

        config.starterPrompts.forEach(function (promptText) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mht-assistant-starter-btn';
          btn.textContent = promptText;
          btn.addEventListener('click', function () {
            submitQuery(promptText);
          });
          startersWrap.appendChild(btn);
        });

        empty.appendChild(startersWrap);
      }

      messagesEl.appendChild(empty);
    }

    function createMessageElement(msg) {
      var wrapper = document.createElement('div');
      wrapper.className =
        'mht-assistant-msg ' +
        (msg.role === 'user' ? 'mht-assistant-msg-user' : 'mht-assistant-msg-assistant') +
        (msg.isError ? ' mht-assistant-msg-error' : '');

      var bubble = document.createElement('div');
      bubble.className = 'mht-assistant-bubble';
      renderMessageContent(bubble, msg.content);
      wrapper.appendChild(bubble);

      if (msg.role === 'assistant' && Array.isArray(msg.sources) && msg.sources.length > 0) {
        var sourcesWrap = document.createElement('div');
        sourcesWrap.className = 'mht-assistant-sources';
        sourcesWrap.setAttribute('aria-label', 'Sources');

        msg.sources.forEach(function (source) {
          if (!source) return;
          var label = String(source.title || source.url || '').trim();
          var url = String(source.url || '').trim();
          if (!label) return;

          if (url && isSafeUrl(url)) {
            var chip = document.createElement('a');
            chip.className = 'mht-assistant-source-chip';
            chip.href = url;
            chip.textContent = label;
            if (isExternalUrl(url)) {
              chip.target = '_blank';
              chip.rel = 'noopener noreferrer';
            }
            sourcesWrap.appendChild(chip);
          } else {
            var staticChip = document.createElement('span');
            staticChip.className = 'mht-assistant-source-chip';
            staticChip.textContent = label;
            sourcesWrap.appendChild(staticChip);
          }
        });

        if (sourcesWrap.childNodes.length > 0) {
          wrapper.appendChild(sourcesWrap);
        }
      }

      return wrapper;
    }

    function createLoadingElement() {
      var wrapper = document.createElement('div');
      wrapper.className = 'mht-assistant-msg mht-assistant-msg-assistant mht-assistant-msg-loading';
      wrapper.id = 'mht-assistant-loading';

      var bubble = document.createElement('div');
      bubble.className = 'mht-assistant-bubble';
      bubble.setAttribute('aria-label', 'Assistant is thinking');

      var dots = document.createElement('div');
      dots.className = 'mht-assistant-loading';
      for (var i = 0; i < 3; i++) {
        var dot = document.createElement('span');
        dot.className = 'mht-assistant-dot';
        dots.appendChild(dot);
      }

      bubble.appendChild(dots);
      wrapper.appendChild(bubble);
      return wrapper;
    }

    function renderMessages() {
      while (messagesEl.firstChild) {
        messagesEl.removeChild(messagesEl.firstChild);
      }

      if (!history.length && !isLoading) {
        renderEmptyState();
      } else {
        history.forEach(function (msg) {
          messagesEl.appendChild(createMessageElement(msg));
        });
        if (isLoading) {
          messagesEl.appendChild(createLoadingElement());
        }
      }

      syncClearButton();
      syncSendButton();
      scrollToBottom();
    }

    function openDrawer() {
      if (isOpen()) return;
      lastFocusedBeforeOpen =
        document.activeElement && document.activeElement !== document.body
          ? document.activeElement
          : triggers[0] || null;

      closeConflictingOverlays();

      if (!history.length && !isLoading) {
        renderMessages();
      }

      drawer.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      if (backdrop) {
        backdrop.classList.add('is-visible');
        backdrop.setAttribute('aria-hidden', 'false');
      }
      document.body.classList.add('mht-assistant-open');

      triggers.forEach(function (btn) {
        btn.setAttribute('aria-expanded', 'true');
      });

      window.requestAnimationFrame(function () {
        input.focus();
      });
    }

    function closeDrawer() {
      if (!isOpen()) return;
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      if (backdrop) {
        backdrop.classList.remove('is-visible');
        backdrop.setAttribute('aria-hidden', 'true');
      }
      document.body.classList.remove('mht-assistant-open');

      triggers.forEach(function (btn) {
        btn.setAttribute('aria-expanded', 'false');
      });

      var targetFocus =
        lastFocusedBeforeOpen && document.contains(lastFocusedBeforeOpen)
          ? lastFocusedBeforeOpen
          : triggers[0];
      if (targetFocus && typeof targetFocus.focus === 'function') {
        targetFocus.focus();
      }
      lastFocusedBeforeOpen = null;
    }

    function toggleDrawer() {
      if (isOpen()) {
        closeDrawer();
      } else {
        openDrawer();
      }
    }

    function normalizeSources(rawSources) {
      if (!Array.isArray(rawSources)) return [];
      return rawSources
        .map(function (s) {
          if (!s || typeof s !== 'object') return null;
          var title = String(s.title || s.url || '').trim();
          var url = String(s.url || '').trim();
          if (!title && !url) return null;
          return { title: title || url, url: url };
        })
        .filter(Boolean);
    }

    function callBackend(queryText, priorHistory, signal) {
      var contextPayload = {
        page_title: document.title || '',
        page_url: window.location.href,
        project: config.project || ''
      };

      var historyPayload = priorHistory
        .filter(function (item) {
          return !item.isError;
        })
        .map(function (item) {
          return { role: item.role, content: item.content };
        });

      if (typeof window.MohtatAssistantAdapter === 'function') {
        return Promise.resolve(
          window.MohtatAssistantAdapter({
            query: queryText,
            history: historyPayload,
            context: contextPayload,
            signal: signal
          })
        );
      }

      var endpoint = (config.endpoint || '').trim();
      var headers = Object.assign(
        {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        config.headers || {}
      );

      return fetch(endpoint, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          query: queryText,
          history: historyPayload,
          context: contextPayload
        }),
        signal: signal
      }).then(function (response) {
        if (!response.ok) {
          throw new Error(
            'HTTP ' + response.status + (response.statusText ? ' ' + response.statusText : '')
          );
        }
        return response.json();
      });
    }

    function submitQuery(rawText) {
      var text = String(rawText || '').trim();
      if (!text || isLoading) return;

      var priorHistory = history.slice();
      history.push({ role: 'user', content: text });
      saveHistory(history);

      input.value = '';
      resizeInput();

      if (!isConfigured()) {
        var guideMsg =
          'No assistant backend is configured yet. Set `ask_assistant_endpoint` in `conf.py` ' +
          'or define `window.MohtatAssistantAdapter` in `_static/custom.js`.';
        var guideSources =
          config.docsConfigUrl && isSafeUrl(config.docsConfigUrl)
            ? [{ title: 'Configuration Docs', url: config.docsConfigUrl }]
            : [];
        history.push({
          role: 'assistant',
          content: guideMsg,
          sources: guideSources
        });
        saveHistory(history);
        renderMessages();
        return;
      }

      isLoading = true;
      renderMessages();

      if (activeAbortController) {
        activeAbortController.abort();
      }
      activeAbortController = typeof AbortController === 'function' ? new AbortController() : null;
      var signal = activeAbortController ? activeAbortController.signal : undefined;

      callBackend(text, priorHistory, signal)
        .then(function (result) {
          isLoading = false;
          activeAbortController = null;

          var answerText = '';
          var sources = [];
          if (typeof result === 'string') {
            answerText = result;
          } else if (result && typeof result === 'object') {
            answerText =
              typeof result.answer === 'string'
                ? result.answer
                : result.answer != null
                  ? String(result.answer)
                  : '';
            sources = normalizeSources(result.sources);
          }

          if (!answerText.trim()) {
            answerText = 'No answer was returned by the assistant backend.';
          }

          history.push({
            role: 'assistant',
            content: answerText,
            sources: sources
          });
          saveHistory(history);
          renderMessages();
        })
        .catch(function (err) {
          isLoading = false;
          activeAbortController = null;
          if (err && err.name === 'AbortError') {
            renderMessages();
            return;
          }
          var detail = err && err.message ? err.message : 'Unable to reach assistant backend.';
          history.push({
            role: 'assistant',
            content: 'Sorry, the request failed: ' + detail,
            isError: true
          });
          saveHistory(history);
          renderMessages();
        });
    }

    function clearChat() {
      if (activeAbortController) {
        activeAbortController.abort();
        activeAbortController = null;
      }
      isLoading = false;
      history = [];
      clearStoredHistory();
      renderMessages();
      input.focus();
    }

    function getFocusableInDrawer() {
      return qsa(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        drawer
      ).filter(function (el) {
        return el.offsetParent !== null || el === document.activeElement;
      });
    }

    triggers.forEach(function (btn) {
      btn.addEventListener('click', toggleDrawer);
    });

    closers.forEach(function (btn) {
      btn.addEventListener('click', closeDrawer);
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', clearChat);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      submitQuery(input.value);
    });

    input.addEventListener('input', function () {
      resizeInput();
      syncSendButton();
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        submitQuery(input.value);
      }
    });

    document.addEventListener('keydown', function (e) {
      var mac = isMacPlatform();
      var isShortcut =
        e.key &&
        e.key.toLowerCase() === 'i' &&
        !e.altKey &&
        !e.shiftKey &&
        (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);

      if (isShortcut) {
        var editable = isEditableTarget(e.target);
        var insideAssistant = e.target === input || drawer.contains(e.target);
        if (editable && !insideAssistant) {
          return;
        }
        e.preventDefault();
        toggleDrawer();
        return;
      }

      if (e.key === 'Escape' && isOpen()) {
        var searchModal = qs('#mht-search-modal');
        if (searchModal && !searchModal.hasAttribute('hidden')) {
          return;
        }
        e.preventDefault();
        closeDrawer();
        return;
      }

      if (e.key === 'Tab' && isOpen() && drawer.contains(document.activeElement)) {
        var focusables = getFocusableInDrawer();
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    renderMessages();
    resizeInput();
    syncSendButton();
  }

  document.addEventListener('DOMContentLoaded', initAskAssistant);
})();
