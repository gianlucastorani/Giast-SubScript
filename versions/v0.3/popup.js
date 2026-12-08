(() => {
  'use strict';

  // Link facilmente configurabili in un unico punto
  const LINKS = {
    authorWebsite: 'https://www.giast.com',
    donationPage: 'https://www.paypal.biz/gianlucastorani'
  };

  const STORAGE_KEY_TIMESTAMPS = 'includeTimestamps';

  document.addEventListener('DOMContentLoaded', () => {
    const versionBadge = document.getElementById('app-version');
    if (versionBadge && typeof chrome !== 'undefined' && chrome.runtime?.getManifest) {
      const { version } = chrome.runtime.getManifest();
      if (version) {
        versionBadge.textContent = `v${version}`;
      }
    }

    const authorLink = document.getElementById('author-link');
    if (authorLink) {
      authorLink.href = LINKS.authorWebsite;
    }

    const donationLink = document.getElementById('donation-link');
    if (donationLink) {
      donationLink.href = LINKS.donationPage;
    }

    const tsCheckbox = document.getElementById('include-timestamps');
    if (tsCheckbox && typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get({ [STORAGE_KEY_TIMESTAMPS]: false }, (result) => {
        tsCheckbox.checked = Boolean(result[STORAGE_KEY_TIMESTAMPS]);
      });

      tsCheckbox.addEventListener('change', () => {
        chrome.storage.local.set({
          [STORAGE_KEY_TIMESTAMPS]: tsCheckbox.checked
        });
      });
    }
  });
})();
