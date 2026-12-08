(() => {
  'use strict';

  const MENU_ID = 'giast-subscript-download-md';

  function setupContextMenu() {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: MENU_ID,
        title: 'Scarica trascrizione Substack (.md)',
        contexts: ['page', 'link']
      });
    });
  }

  chrome.runtime.onInstalled.addListener(setupContextMenu);
  chrome.runtime.onStartup.addListener(setupContextMenu);

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID || !tab?.id) return;

    chrome.tabs.sendMessage(
      tab.id,
      {
        type: 'GIAST_CONTEXT_MENU_DOWNLOAD',
        linkUrl: info.linkUrl || '',
        pageUrl: info.pageUrl || tab.url || ''
      },
      () => {
        // Ignora errori silenziosamente se la scheda è una pagina di sistema (es. chrome://)
        void chrome.runtime.lastError;
      }
    );
  });
})();
