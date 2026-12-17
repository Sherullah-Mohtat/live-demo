/**
 * hamza-sphinx-theme - Main Interactive JavaScript
 */

document.addEventListener('DOMContentLoaded', () => {
  initMobileDrawer();
  initMobileMenuTray();
  initSidebarAccordions();
  initThemeControls();
  initRtlToggle();
  initCodeCopyButtons();
});

/**
 * 1. Mobile Sidebar Slide-Over Drawer
 */
function initMobileDrawer() {
  const sidebarToggle = document.getElementById('hamzaSidebarToggle');
  const sidebar = document.getElementById('hamzaSidebar');
  const backdrop = document.getElementById('hamzaDrawerBackdrop');

  if (!sidebarToggle || !sidebar || !backdrop) return;

  function openDrawer() {
    sidebar.classList.add('is-open');
    backdrop.classList.add('is-open');
    sidebarToggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    sidebar.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    sidebarToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  sidebarToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (sidebar.classList.contains('is-open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  });

  backdrop.addEventListener('click', closeDrawer);

  // Close drawer when an internal link is clicked (useful on mobile)
  sidebar.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.innerWidth < 992) {
        closeDrawer();
      }
    });
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('is-open')) {
      closeDrawer();
    }
  });
}

/**
 * 2. Mobile Top Nav Tray Toggle
 */
function initMobileMenuTray() {
  const mobileToggle = document.getElementById('hamzaMobileMenuToggle');
  const mobileTray = document.getElementById('hamzaMobileTray');

  if (!mobileToggle || !mobileTray) return;

  mobileToggle.addEventListener('click', () => {
    const isOpen = mobileTray.classList.toggle('is-open');
    mobileToggle.setAttribute('aria-expanded', String(isOpen));
  });
}

/**
 * 3. Sidebar Accordion Toggle Chevrons
 */
function initSidebarAccordions() {
  const sidebar = document.querySelector('.hamza-toctree-container');
  if (!sidebar) return;

  // Process all captions / top-level list items that have child lists
  const captions = sidebar.querySelectorAll('p.caption');
  captions.forEach((caption, index) => {
    const nextList = caption.nextElementSibling;
    if (nextList && (nextList.tagName === 'UL' || nextList.tagName === 'DIV')) {
      const storageKey = `hamza_acc_${index}`;
      const isSavedClosed = localStorage.getItem(storageKey) === 'closed';

      // Insert chevron indicator
      const chevron = document.createElement('span');
      chevron.className = 'hamza-chevron' + (isSavedClosed ? ' is-collapsed' : '');
      caption.appendChild(chevron);

      if (isSavedClosed) {
        nextList.style.display = 'none';
      }

      caption.addEventListener('click', () => {
        const isHidden = nextList.style.display === 'none';
        nextList.style.display = isHidden ? '' : 'none';
        chevron.classList.toggle('is-collapsed', !isHidden);
        localStorage.setItem(storageKey, isHidden ? 'open' : 'closed');
      });
    }
  });

  // Also support list items that have nested ULs
  const nestedItems = sidebar.querySelectorAll('li');
  nestedItems.forEach((item, index) => {
    const subUl = item.querySelector(':scope > ul');
    const itemLink = item.querySelector(':scope > a');
    if (subUl && itemLink) {
      // If current active item or ancestor of current, keep open
      const isCurrent = item.classList.contains('current') || item.querySelector('.current');
      
      const toggle = document.createElement('span');
      toggle.className = 'hamza-chevron' + (!isCurrent ? ' is-collapsed' : '');
      toggle.style.marginLeft = 'auto';

      itemLink.style.display = 'flex';
      itemLink.style.alignItems = 'center';
      itemLink.appendChild(toggle);

      if (!isCurrent) {
        subUl.style.display = 'none';
      }

      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isHidden = subUl.style.display === 'none';
        subUl.style.display = isHidden ? '' : 'none';
        toggle.classList.toggle('is-collapsed', !isHidden);
      });
    }
  });
}

/**
 * 4. Theme Controls (Color Presets & Dark Mode)
 */
function initThemeControls() {
  const root = document.documentElement;
  const darkToggle = document.getElementById('hamzaDarkModeToggle');
  const colorDots = document.querySelectorAll('.hamza-color-dot, .hamza-theme-dot');

  // Load saved dark mode
  const savedTheme = localStorage.getItem('hamza_theme_mode');
  if (savedTheme) {
    root.setAttribute('data-theme', savedTheme);
  }

  // Load saved color preset
  const savedColor = localStorage.getItem('hamza_theme_color') || 'navy';
  root.setAttribute('data-theme-color', savedColor);
  updateActiveDot(savedColor);

  if (darkToggle) {
    darkToggle.addEventListener('click', () => {
      const current = root.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('hamza_theme_mode', next);
    });
  }

  const darkToggleMobile = document.getElementById('hamzaDarkModeToggleMobile');
  if (darkToggleMobile) {
    darkToggleMobile.addEventListener('click', () => {
      const current = root.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('hamza_theme_mode', next);
    });
  }

  colorDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const color = dot.getAttribute('data-theme-color');
      if (color) {
        root.setAttribute('data-theme-color', color);
        localStorage.setItem('hamza_theme_color', color);
        updateActiveDot(color);
      }
    });
  });

  function updateActiveDot(activeColor) {
    colorDots.forEach((d) => {
      d.classList.toggle('is-active', d.getAttribute('data-theme-color') === activeColor);
    });
  }
}

/**
 * 5. Code Block Copy Buttons
 */
function initCodeCopyButtons() {
  const codeBlocks = document.querySelectorAll('.highlight');

  codeBlocks.forEach((block) => {
    const button = document.createElement('button');
    button.className = 'hamza-copy-btn';
    button.type = 'button';
    button.textContent = 'Copy';
    button.setAttribute('aria-label', 'Copy code to clipboard');

    button.addEventListener('click', async () => {
      const code = block.querySelector('pre');
      if (!code) return;

      try {
        await navigator.clipboard.writeText(code.innerText);
        button.textContent = 'Copied!';
        setTimeout(() => {
          button.textContent = 'Copy';
        }, 2000);
      } catch (err) {
        console.error('Failed to copy text: ', err);
      }
    });

    block.appendChild(button);
  });
}

/**
 * 6. RTL (Right-to-Left) / LTR Toggle
 */
function initRtlToggle() {
  const rtlBtn = document.getElementById('hamzaRtlToggle');
  const rtlBtnMobile = document.getElementById('hamzaRtlToggleMobile');
  const rtlLabel = document.getElementById('hamzaRtlLabel');
  const rtlLabelMobile = document.getElementById('hamzaRtlLabelMobile');

  if (!rtlBtn && !rtlBtnMobile) return;

  function updateUi(dir) {
    const isRtl = dir === 'rtl';
    const nextLabel = isRtl ? 'LTR' : 'RTL';
    const nextTitle = isRtl ? 'Switch to Left-to-Right (LTR) layout' : 'Switch to Right-to-Left (RTL) layout';

    if (rtlLabel) rtlLabel.textContent = nextLabel;
    if (rtlLabelMobile) rtlLabelMobile.textContent = nextLabel;

    if (rtlBtn) {
      rtlBtn.setAttribute('title', nextTitle);
      rtlBtn.setAttribute('aria-label', nextTitle);
    }
    if (rtlBtnMobile) {
      rtlBtnMobile.setAttribute('title', nextTitle);
      rtlBtnMobile.setAttribute('aria-label', nextTitle);
    }
  }

  function setDirection(dir) {
    document.documentElement.setAttribute('dir', dir);
    localStorage.setItem('hamza-dir', dir);
    updateUi(dir);
  }

  const defaultDir = (rtlBtn && rtlBtn.getAttribute('data-default-dir')) || 'ltr';
  const currentDir = localStorage.getItem('hamza-dir') || document.documentElement.getAttribute('dir') || defaultDir;
  setDirection(currentDir);

  function toggleDirection() {
    const activeDir = document.documentElement.getAttribute('dir') || 'ltr';
    const targetDir = activeDir === 'rtl' ? 'ltr' : 'rtl';
    setDirection(targetDir);
  }

  if (rtlBtn) {
    rtlBtn.addEventListener('click', toggleDirection);
  }
  if (rtlBtnMobile) {
    rtlBtnMobile.addEventListener('click', toggleDirection);
  }
}
