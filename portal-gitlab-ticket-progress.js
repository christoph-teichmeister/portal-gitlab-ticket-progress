// ==UserScript==
// @name         Portal GitLab Ticket Progress
// @namespace    https://beyonder.de/
// @version      2026.12.10
// @description  Zeigt gebuchte Stunden aus dem Portal (konfigurierbare Base-URL) in GitLab-Issue-Boards an (nur bestimmte Spalten, z. B. WIP) als Progressbar, inkl. Debug-/Anzeigen-Toggles, Cache-Tools und Konfigurations-Toast.
// @author       christoph-teichmeister
// @match        https://gitlab.beyonder.de/*/-/*
// @icon         https://raw.githubusercontent.com/christoph-teichmeister/portal-gitlab-ticket-progress/refs/heads/main/icon.svg
// @grant        GM_xmlhttpRequest
// @grant        GM_info
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @connect      raw.githubusercontent.com
// @connect      portal.beyonder.de
// @updateURL    https://raw.githubusercontent.com/christoph-teichmeister/portal-gitlab-ticket-progress/refs/heads/main/portal-gitlab-ticket-progress.js
// @downloadURL  https://raw.githubusercontent.com/christoph-teichmeister/portal-gitlab-ticket-progress/refs/heads/main/portal-gitlab-ticket-progress.js
// ==/UserScript==

(function () {
  'use strict';

  /******************************************************************
   * Globale Settings / State
   ******************************************************************/

    // Host- / Projekt-Konfiguration
  const SCRIPT_VERSION = '2026.12.10';
  const TOOLBAR_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" role="img" aria-label="GitLab ticket icon"><g fill="none" stroke="currentColor" stroke-width="1.0" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h10v2a1 1 0 0 1 0 4v2h-10v-2a1 1 0 0 1 0 -4z"/><path d="M6 7h4"/><path d="M6 9h3"/></g></svg>';
  const TIMESHEET_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" class="gl-button-icon gl-icon s16" width="16" height="16" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M165.66,90.34a8,8,0,0,1,0,11.32l-64,64a8,8,0,0,1-11.32-11.32l64-64A8,8,0,0,1,165.66,90.34ZM215.6,40.4a56,56,0,0,0-79.2,0L106.34,70.45a8,8,0,0,0,11.32,11.32l30.06-30a40,40,0,0,1,56.57,56.56l-30.07,30.06a8,8,0,0,0,11.31,11.32L215.6,119.6a56,56,0,0,0,0-79.2ZM138.34,174.22l-30.06,30.06a40,40,0,1,1-56.56-56.57l30.05-30.05a8,8,0,0,0-11.32-11.32L40.4,136.4a56,56,0,0,0,79.2,79.2l30.06-30.07a8,8,0,0,0-11.32-11.31Z"></path></svg>';
  // Sprite-URL enthält einen Hash, der sich pro GitLab-Release ändert → zur Laufzeit von der Seite lesen
  const FALLBACK_ICON_SPRITE = '/assets/icons-5a3f88503a318f1eaf3b49d9d82c93cdde31fd5224ab8aeeb08534974b21f10c.svg';
  let gitlabIconSprite = null;

  function getGitLabIconSprite() {
    if (gitlabIconSprite) return gitlabIconSprite;
    const use = document.querySelector('svg use[href*="icons-"][href*=".svg#"]');
    const href = use && use.getAttribute('href');
    const match = href && href.match(/^([^#]+)#/);
    if (match) {
      gitlabIconSprite = match[1];
      return gitlabIconSprite;
    }
    return FALLBACK_ICON_SPRITE; // nicht cachen, falls die Seite noch nicht gerendert ist
  }

  function gitlabIconSvg(name, classes, testId) {
    return '<svg ' + (testId ? 'data-testid="' + testId + '" ' : '') + 'role="img" aria-hidden="true" class="' +
      classes + '"><use href="' + getGitLabIconSprite() + '#' + name + '"></use></svg>';
  }

  // Inline statt Sprite-<use>: in Firefox blieb das Sprite-Icon unsichtbar (Pfad aus GitLabs merge-request-Symbol)
  const MERGE_REQUEST_ICON_PATH = 'M10.34 1.22a.75.75 0 0 0-1.06 0L7.53 2.97 7 3.5l.53.53 1.75 1.75a.75.75 0 1 0 1.06-1.06l-.47-.47h.63c.69 0 1.25.56 1.25 1.25v4.614a2.501 2.501 0 1 0 1.5 0V5.5a2.75 2.75 0 0 0-2.75-2.75h-.63l.47-.47a.75.75 0 0 0 0-1.06zM13.5 12.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-9 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm1.5 0a2.5 2.5 0 1 1-3.25-2.386V5.886a2.501 2.501 0 1 1 1.5 0v4.228A2.501 2.501 0 0 1 6 12.5zm-1.5-9a1 1 0 1 1-2 0 1 1 0 0 1 2 0z';

  function mergeRequestIconSvg() {
    return '<svg data-testid="merge-request-icon" class="gl-button-icon gl-icon s16" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="' + MERGE_REQUEST_ICON_PATH + '"/></svg>';
  }

  function clockIconSvg() {
    return gitlabIconSvg('clock', 'gl-button-icon gl-icon s16 gl-fill-current', 'clock-icon');
  }

  // Eigene Inline-Icons, damit nichts vom Hash/Inhalt des GitLab-Sprites abhängt
  const KEBAB_ICON_SVG = '<svg class="gl-button-icon gl-icon s16" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>';
  const CHEVRON_DOWN_ICON_SVG = '<svg class="gl-button-icon gl-icon s16" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';

  const EXTERNAL_LINK_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" class="gl-button-icon gl-icon s16" width="16" height="16" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M224,104a8,8,0,0,1-16,0V59.32l-66.33,66.34a8,8,0,0,1-11.32-11.32L196.68,48H152a8,8,0,0,1,0-16h64a8,8,0,0,1,8,8Zm-40,24a8,8,0,0,0-8,8v72H48V80h72a8,8,0,0,0,0-16H48A16,16,0,0,0,32,80V208a16,16,0,0,0,16,16H176a16,16,0,0,0,16-16V136A8,8,0,0,0,184,128Z"></path></svg>';

  const NOT_FOUND_SENTINEL = { notFound: true };
  const NOT_FOUND_TTL_MS = 10 * 60 * 1000; // „keine Buchungen" nur kurz cachen, damit neue Buchungen bald auftauchen

  /******************************************************************
   * Inhalt (alles in einer Datei, Reihenfolge von oben nach unten)
   *  1. Globale Settings / State, Toast, Retry-Logik
   *  2. Utils: Storage, Versionen, Release-Check, Logging, Styles
   *  3. Theme-Erkennung, Parsing (Portal-HTML), Request-Helfer
   *  4. Rendering: Progress, MR-Badge, Verweildauer
   *  5. Requests & Board-/Detail-/MR-Scan
   *  6. Toolbar / Einstellungen, Init
   ******************************************************************/

  // Zentrale Selektoren: Komma-Listen sind Fallbacks, damit GitLab-UI-Änderungen an einer Stelle auffallen
  const SEL = {
    boardsApp: '.boards-app',
    boardList: 'div[data-testid="board-list"]',
    boardCard: 'li[data-testid="board-card"].board-card',
    boardListHeader: 'header[data-testid="board-list-header"]',
    boardListButtons: '.board-list-button-group',
    listTitleLabelText: '.board-title-text .gl-label-text',
    listTitle: '.board-title-text',
    listTitleLabel: '.board-title-text .gl-label',
    issueCountBadge: '[data-testid="issue-count-badge"]',
    cardNumber: '.board-card-number',
    cardNumberText: '.board-card-number span, .board-card-number',
    cardFooter: '.board-card-footer',
    cardBody: '.gl-p-4',
    cardTitleLink: '[data-testid="board-card-title-link"]',
    issueTitle: '[data-testid="work-item-title"], [data-testid="base-layout-sticky-header"] a.gl-font-bold',
    cardLabel: '.gl-label',
    detailWrapper: '.work-item-attributes-wrapper',
    detailAssignees: '[data-testid="work-item-assignees"]',
    mrTitle: 'h1[data-testid="title-content"]',
    mrStickyTitle: '.merge-request-sticky-title',
    mrAssigneeBlock: '[data-testid="assignee-block-container"]',
    breadcrumbsWrapper: '#js-vue-page-breadcrumbs-wrapper'
  };
  const TOOLBAR_TARGET_SELECTORS = [SEL.breadcrumbsWrapper, '.panel-header-inner-actions', '.top-bar-container', '.top-bar-fixed'];
  const warnedSelectors = {};

  function qs(root, key) {
    const el = (root || document).querySelector(SEL[key]);
    if (!el && debugEnabled && !warnedSelectors[key]) {
      warnedSelectors[key] = true;
      console.warn(LOG_PREFIX, 'Selektor ohne Treffer (GitLab-UI geändert?):', key, SEL[key]);
    }
    return el;
  }

  // Einmalig injiziertes Stylesheet für Dinge, die Inline-Styles nicht können (:focus-visible, Media Queries)
  function ensureStylesheet() {
    if (document.getElementById('ambient-progress-styles')) return;
    const style = document.createElement('style');
    style.id = 'ambient-progress-styles';
    style.textContent =
      '.ambient-btn{min-width:24px;min-height:24px;box-sizing:border-box}' +
      '#ambient-progress-toolbar button:focus-visible,#ambient-progress-toolbar summary:focus-visible,' +
      '#ambient-progress-toolbar input:focus-visible,#ambient-progress-toolbar textarea:focus-visible,' +
      '#ambient-progress-finance button:focus-visible,#ambient-progress-finance select:focus-visible,#ambient-progress-settings button:focus-visible,#ambient-progress-settings summary:focus-visible,' +
      '#ambient-progress-settings input:focus-visible,#ambient-progress-settings textarea:focus-visible,' +
      '.ambient-btn:focus-visible,.ambient-mr-badge:focus-visible,.ambient-progress-bar:focus-visible,' +
      '.board-card[data-ambient-hold]{opacity:.6;transition:opacity .15s}.board-card[data-ambient-hold]:hover{opacity:.85}' +
      '.ambient-progress-list-toggle:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}' +
      // Schalter: natives role=switch-Checkbox, ganze Zeile ist das Label
      '.ambient-setting-row{display:flex;align-items:center;gap:.75rem;padding:.6rem 1rem;min-height:52px;box-sizing:border-box}' +
      '.ambient-switch-row{cursor:pointer;margin:0;font-weight:400}' +
      '.ambient-switch-compact{gap:.6rem;padding:.3rem .5rem .3rem .8rem;min-height:36px;border-radius:999px;border:1px solid var(--gl-border-color-default,#4c4b51)}' +
      '.ambient-switch-elbow{display:flex;flex:0 0 auto;opacity:.6;margin-top:-.9rem}' +
      '.ambient-token-input{-webkit-text-security:disc;text-security:disc}' +
      '.ambient-switch-input{appearance:none;-webkit-appearance:none;position:relative;flex:0 0 auto;width:36px;height:20px;margin:0;border-radius:999px;background:#89888d;cursor:pointer;transition:background .2s ease}' +
      '.ambient-switch-input::before{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.35);transition:transform .2s ease}' +
      '.ambient-switch-input:checked{background:#1f75cb}' +
      '.ambient-switch-input:checked::before{transform:translateX(16px)}' +
      '.ambient-switch-input:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}' +
      '.gl-label[data-ambient-split="1"]{display:none !important}' +
      // Aktivitäts-Chip und Verlauf-Popover (Pseudo-Element und :focus-visible gehen nicht inline)
      '.ambient-activity-chip{display:inline-flex;align-items:center;gap:4px;height:24px;margin:0 -6px;padding:0 6px;border:0;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:default;transition:background .12s}' +
      '.ambient-activity-chip:hover,.ambient-activity-chip[aria-describedby]{background:var(--gl-background-color-strong,rgba(128,128,128,.22))}' +
      '.ambient-activity-chip:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}' +
      '.ambient-activity-icon{display:inline-flex;width:16px;height:16px}' +
      '#ambient-activity-pop{position:fixed;z-index:10000;box-sizing:border-box;padding:14px 16px 12px;border:1px solid var(--gl-border-color-default,#4c4b51);border-radius:10px;background:var(--gl-background-color-default,#2b2a30);color:var(--gl-text-color-default,inherit);box-shadow:0 8px 24px rgba(0,0,0,.4);font-size:13px;line-height:1.35;text-align:left}' +
      '#ambient-activity-pop::before{content:"";position:absolute;left:var(--cx,24px);width:10px;height:10px;background:var(--gl-background-color-default,#2b2a30);border:1px solid var(--gl-border-color-default,#4c4b51);transform:rotate(45deg)}' +
      '#ambient-activity-pop[data-placement="below"]::before{top:-6px;border-right:0;border-bottom:0}' +
      '#ambient-activity-pop[data-placement="above"]::before{bottom:-6px;border-left:0;border-top:0}' +
      '.ambient-activity-pop-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px}' +
      '.ambient-activity-pop-title{font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--gl-text-color-subtle,#89888d)}' +
      '.ambient-activity-pop-pill{font-size:12px;font-weight:600}' +
      '.ambient-activity-pop-msg{margin:8px 0 4px;color:var(--gl-text-color-subtle,#89888d)}' +
      '.ambient-activity-log{list-style:none;margin:0;padding:0}' +
      '.ambient-activity-log li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:10px;align-items:start;padding:9px 0;border-top:1px solid var(--gl-border-color-default,#4c4b51)}' +
      '.ambient-activity-log li:first-child{border-top:0}' +
      '.ambient-activity-ic{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--c)}' +
      '.ambient-activity-body{display:flex;flex-direction:column;min-width:0}' +
      '.ambient-activity-entry-title{font-weight:600;overflow-wrap:anywhere}' +
      '.ambient-activity-entry-sub{margin-top:2px;font-size:12px;color:var(--gl-text-color-subtle,#89888d);overflow-wrap:anywhere}' +
      '.ambient-activity-when{display:flex;flex-direction:column;align-items:flex-end;white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.ambient-activity-when time{font-size:12px;font-weight:600}' +
      '.ambient-activity-when small{margin-top:2px;font-size:11px;color:var(--gl-text-color-subtle,#89888d)}' +
      '.ambient-activity-pop-foot{display:flex;justify-content:flex-end;margin-top:6px;padding-top:10px;border-top:1px solid var(--gl-border-color-default,#4c4b51);font-size:12px;font-weight:600}' +
      '.ambient-activity-pop-foot a{white-space:nowrap}' +
      // wie GitLabs Entfernen-Button: beim Hover ein runder Kreis in Label-Farbe hinter dem „×"
      '.ambient-split-label-close:hover,.ambient-split-label-close:focus-visible{background:var(--ambient-close-hover-bg) !important;color:var(--ambient-close-hover-fg) !important}' +
      // Dropdown-Menü wie GitLabs Dropdowns (z. B. Assignee-Auswahl): Panel mit Kopfzeile, Trennlinie, großzügigen Zeilen
      '.ambient-dropdown-menu{position:fixed;z-index:10000;min-width:220px;max-width:360px;max-height:60vh;overflow-y:auto;' +
      'padding:0 0 4px;border-radius:8px;border:1px solid var(--gl-border-color-default,#dcdcde);font-size:14px;' +
      'background:var(--gl-dropdown-background-color,var(--gl-background-color-overlap,var(--gl-background-color-default,#fff)));' +
      'color:var(--gl-text-color-default,#333238);box-shadow:0 4px 12px rgba(0,0,0,.3)}' +
      '.ambient-dropdown-title{display:block;padding:10px 12px;margin-bottom:4px;font-weight:700;border-bottom:1px solid var(--gl-border-color-default,#dcdcde)}' +
      '.ambient-dropdown-list{padding:0 4px}' +
      '.ambient-dropdown-item{display:block;width:100%;padding:8px 12px;border:none;border-radius:4px;background:transparent;color:inherit;font-size:14px;line-height:1.4;text-align:left;cursor:pointer}' +
      '.ambient-dropdown-item>span{display:block}' +
      '.ambient-dropdown-item:hover,.ambient-dropdown-item:focus-visible{background:var(--gl-background-color-strong,rgba(128,128,128,.18)) !important;outline:none}' +
      '.ambient-dropdown-toggle:hover{background:var(--gl-background-color-strong,rgba(128,128,128,.18)) !important}' +
      '.ambient-card-actions svg,.ambient-progress-sort-toggle svg{pointer-events:none}' +
      '.ambient-btn:not(.btn):not(.ambient-btn-primary):hover:not(:disabled){background:#374151 !important;border-color:#9ca3af !important;color:#fff !important}' +
      '.ambient-btn.btn:not(.btn-confirm):hover{background:var(--gl-background-color-strong,rgba(128,128,128,.18)) !important}' +
      '.ambient-split-label{min-width:0;max-width:100%;flex:0 1 auto}' +
      // seit dem GitLab-Update ohne #js-injected-page-breadcrumbs: MR-Buttons und Toolbar in die Breadcrumb-Zeile holen;
      // bei schmalem Fenster kürzen sich die Breadcrumbs, unsere Buttons bleiben rechts
      '#js-vue-page-breadcrumbs-wrapper:has(>#js-my-mr-links,>#ambient-progress-toolbar){display:flex;align-items:center;gap:0}' +
      '#js-vue-page-breadcrumbs-wrapper:has(>#js-my-mr-links,>#ambient-progress-toolbar)>nav.gl-breadcrumbs{flex:1 1 auto;min-width:0}' +
      '#js-my-mr-links,#js-vue-page-breadcrumbs-wrapper>#ambient-progress-toolbar{flex:0 0 auto}' +
      '#js-my-mr-links{margin-left:auto}' +
      // Meilenstein-Chip direkt hinter den Breadcrumbs: Breadcrumbs wachsen nicht mehr, der Chip schiebt die Buttons nach rechts
      '#js-vue-page-breadcrumbs-wrapper:has(>#ambient-milestone-sp)>nav.gl-breadcrumbs{flex:0 1 auto}' +
      '#ambient-milestone-sp{display:flex;flex:1 1 auto;flex-wrap:wrap;align-items:center;gap:.4rem;min-width:0;margin-left:.5rem}' +
      '.ambient-milestone-sp-chip{display:inline-flex;align-items:stretch;overflow:hidden;border:1px solid var(--gl-border-color-default,#4c4b51);border-radius:999px;font-size:12px;font-weight:600;line-height:1.2;white-space:nowrap;cursor:pointer;color:var(--gl-text-color-subtle,#89888d);transition:background-color .15s ease,border-color .15s ease}' +
      '.ambient-milestone-sp-chip:hover{background:var(--gl-background-color-strong,rgba(255,255,255,.06))}' +
      '.ambient-ms-part{display:inline-flex;align-items:center;gap:.35rem;padding:.2rem .65rem}' +
      '.ambient-ms-part+.ambient-ms-part{border-left:1px solid var(--gl-border-color-default,#4c4b51)}' +
      '.ambient-ms-name{color:var(--gl-text-color-default,#ececef)}' +
      '.ambient-ms-persp{border-left:1px solid var(--gl-border-color-default,rgba(128,128,128,.35))}' +
      '.ambient-ms-persp.ambient-cost-ok{background:rgba(45,161,96,.16)}' +
      '.ambient-ms-persp.ambient-cost-tight{background:rgba(171,97,0,.2)}' +
      '.ambient-ms-persp.ambient-cost-over{background:rgba(221,43,14,.18)}' +
      '.ambient-ms-cost.ambient-cost-ok{background:rgba(45,161,96,.16)}' +
      '.ambient-ms-cost.ambient-cost-tight{background:rgba(171,97,0,.2)}' +
      '.ambient-ms-cost.ambient-cost-over{background:rgba(221,43,14,.18)}' +
      '.ambient-milestone-sp-chip.is-over{color:var(--gl-text-color-danger,#dd2b0e);border-color:currentColor}' +
      '.ambient-milestone-sp-chip.is-equal{color:var(--gl-text-color-success,#108548);border-color:currentColor}' +
      '.ambient-split-label>span:first-child{flex:0 0 auto}' +
      '.ambient-split-label>span:nth-child(2){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      // GitLabs h2 hat hier Standard-Abstände (20px oben / 10px unten) und sitzt dadurch ~5px unter den Icons
      '[data-testid="board-list-header"] .board-title-text{min-width:0;margin-top:0 !important;margin-bottom:0 !important}' +
      // Abstand zu Median/Σ SP, sonst stößt ein gekürztes Label direkt an „3d" (Pill setzt margin inline auf 0)
      '[data-testid="board-list-header"] .ambient-split-label{margin-right:.5rem !important}' +
      // Zähler mit Median/SP-Summe nie stauchen: lange Spalten-Labels kürzen sich (Ellipse) statt dass „Σ 13 SP" umbricht
      '[data-testid="board-list-header"] [data-testid="issue-count-badge"]:has(.ambient-column-sp,.ambient-column-avg){flex-shrink:0}' +
      '.ambient-column-sp{column-gap:.3em}' +
      // Header in zwei Zeilen: oben der volle Spaltenname, darunter Alter, Σ SP, Kosten, Zähler und Buttons (sonst bleibt vom Namen „PO…“ übrig)
      '.board:not(.is-collapsed) [data-testid="board-list-header"] .board-title:has(.ambient-column-sp,.ambient-column-avg){height:auto !important;min-height:2.25rem;flex-wrap:wrap;align-items:center;row-gap:.2rem !important;padding-top:.73rem !important;padding-bottom:.35rem !important}' +
      '.board:not(.is-collapsed) [data-testid="board-list-header"] .board-title:has(.ambient-column-sp,.ambient-column-avg) .board-title-text{flex:1 1 calc(100% - 2.25rem);min-height:1.5rem;display:flex;align-items:center}' +
      '.board:not(.is-collapsed) [data-testid="board-list-header"] .board-title:has(.ambient-column-sp,.ambient-column-avg) .issue-count-badge{margin-left:1.75rem}' +
      '.board:not(.is-collapsed) [data-testid="board-list-header"] .board-title:has(.ambient-column-sp,.ambient-column-avg) .issue-count-badge+*{margin-left:auto}' +
      // Eingeklappte Spalte (56 px breit): Alter (ohne Uhr-Icon) und Zähler zentriert unter dem senkrechten Namen (sonst „7d“ abgeschnitten)
      '.board.is-collapsed .ambient-column-avg{margin:0 !important;justify-content:center}' +
      '.board.is-collapsed .ambient-column-avg>:first-child{display:none}' +
      '.board.is-collapsed [data-testid="issue-count-badge"]:has(.ambient-column-avg){width:100%;padding:0;justify-content:center;flex-direction:column;align-items:center;gap:.5rem}' +
      // Titel füllt die Kartenbreite, damit der Schätzungs-Badge (float) ganz rechts steht – links von GitLabs
      // Verschiebe-Menü, das beim Hover in der reservierten rechten Ecke erscheint
      '.board-card-title:has(.ambient-estimate-badge){flex-grow:1;padding-bottom:.375rem}' +
      '.board-card .ambient-estimate-badge{cursor:pointer}' +
      // Bewegliche Spalten reservieren rechts 24px (gl-mr-6) für das Verschiebe-Menü, Closed nicht → Badge stand
      // unterschiedlich weit rechts. Menü liegt über der Ecke; der Badge hält den Platz immer frei (nicht erst beim Hover,
      // sonst bricht der Titel beim Hover um eine Zeile um und die Karte springt).
      '.board-card :has(> .board-card-title + .move-to-position){position:relative}' +
      '.board-card .board-card-title + .move-to-position{position:absolute;top:0;right:0}' +
      '.board-card .board-card-title:has(.ambient-estimate-badge):has(+ .move-to-position){margin-right:0 !important}' +
      '.board-card .ambient-estimate-badge{margin-right:28px}' +
      // Verschiebe-Menü (⋮) immer zeigen, nicht erst beim Hover: Badge-Abstand wirkt sonst wie ein Fehler
      '.board-card .move-to-position,.board-card .move-to-position *{opacity:1 !important;visibility:visible !important}' +
      // GitLab setzt für die geöffnete Karte hover:!gl-bg-neutral-100 ohne Dark-Variante → im Dark Mode wird sie beim Hover hellgrau/weiß
      'html.gl-dark .board-card.is-active:hover{background-color:var(--gl-color-neutral-700,#4c4b51) !important}' +
      // Hover für das MR-Badge: Fläche per box-shadow vergrößert, damit sich das Layout nicht verschiebt
      '.ambient-mr-badge:hover{background:var(--gl-background-color-strong,rgba(128,128,128,.22));box-shadow:0 0 0 3px var(--gl-background-color-strong,rgba(128,128,128,.22));border-radius:4px;text-decoration:underline !important}' +
      // Einstellungs-Panel: rechts angedockt, unter der Top-Bar (`top` setzt das Öffnen); hängt am body, damit kein
      // transformierter Vorfahre position: fixed bricht. Platz für den Scrollbalken immer reservieren (sonst springt die
      // Breite zwischen Reitern), horizontal abschneiden (Einschieben der Reiter). Geschlossen: aus Tab-Reihenfolge und
      // Screenreader-Baum (visibility), fährt nach rechts hinaus ohne Ausblenden.
      "#ambient-progress-settings,#ambient-progress-finance{position:fixed;top:49px;right:0;bottom:0;z-index:260;display:flex;flex-direction:column;" +
      "width:clamp(480px,42vw,720px);max-width:100vw;padding:0;font-size:14px;box-sizing:border-box;" +
      "background:" + THEME_BG + ";color:" + THEME_FG + ";border-left:1px solid var(--gl-border-color-default,#4c4b51);" +
      "border-radius:12px 0 0 0;box-shadow:-8px 0 24px rgba(15,23,42,.35);overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable;" +
      "transform:translateX(calc(100% + 32px));visibility:hidden;pointer-events:none;transition:transform .25s ease-in,visibility 0s linear .25s}" +
      // Panel offen: Board lässt sich um die Panelbreite weiter nach rechts scrollen, die letzte Spalte liegt dann nicht darunter
      "#ambient-progress-finance{width:clamp(560px,62vw,1180px)}" +
      "body:has(#ambient-progress-settings.ambient-open) .boards-list{padding-right:clamp(480px,42vw,720px) !important;transition:padding-right .25s ease}" +
      "body:has(#ambient-progress-finance.ambient-open) .boards-list{padding-right:clamp(560px,62vw,1180px) !important;transition:padding-right .25s ease}" +
      '#ambient-progress-settings.ambient-open,#ambient-progress-finance.ambient-open{transform:none;visibility:visible;pointer-events:auto;transition:transform .25s ease-out,visibility 0s}' +
      // Einstellungs-Panel: Trennlinien zwischen Zeilen einer Karte, Zeilen- und Tab-Hover
      '#ambient-progress-settings [role=alert]:empty{display:none}' +
      '#ambient-progress-settings .ambient-setting-list>*+*:not(.ambient-row-extra){border-top:1px solid var(--gl-border-color-default,#4c4b51)}' +
      '#ambient-progress-settings .ambient-switch-row:hover{background:var(--gl-background-color-strong,rgba(128,128,128,.14))}' +
      // Segment-Umschalter (Unterreiter, Sprache): gewählter Knopf per aria-pressed
      '.ambient-seg{display:flex;flex:0 0 auto;gap:2px;padding:3px;border-radius:8px;border:1px solid var(--gl-border-color-default,#4c4b51)}' +
      '.ambient-seg>button{min-height:32px;padding:.2rem .75rem;border:0;border-radius:6px;background:transparent;color:inherit;font-size:.85rem;font-weight:500;white-space:nowrap;cursor:pointer;opacity:.7}' +
      '.ambient-seg>button{transition:background-color .15s ease,opacity .15s ease}' +
      '.ambient-seg>button:hover{opacity:1;background:var(--gl-background-color-strong,rgba(128,128,128,.14))}' +
      '.ambient-seg>button[aria-pressed=true]:hover{background:var(--gl-control-background-color-hover,rgba(128,128,128,.24))}' +
      '.ambient-seg>button[aria-pressed=true]{background:var(--gl-background-color-strong,rgba(128,128,128,.14));opacity:1}' +
      '.ambient-seg-fill>button{flex:1 1 0;padding:.2rem .5rem}' +
      '#ambient-progress-settings .ambient-tab{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;padding:0 .75rem;border:0;border-radius:6px 6px 0 0;background:transparent;color:inherit;font-size:.9rem;white-space:nowrap;cursor:pointer;font-weight:400;opacity:.75}' +
      '#ambient-progress-settings .ambient-tab[aria-selected=true]{font-weight:600;opacity:1;box-shadow:inset 0 -2px 0 #1f75cb}' +
      '.ambient-tab-badge{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:999px;font-size:.7rem;font-weight:600;background:var(--gl-background-color-strong,rgba(128,128,128,.25))}' +
      '.ambient-tab-badge:empty{display:none}' +
      '.ambient-tab-badge-warning{background:#e9be74;color:#1f1e24}' +
      '#ambient-progress-settings .ambient-tab:hover{background:var(--gl-background-color-strong,rgba(128,128,128,.14))}' +
      '.ambient-changelog-summary{width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;font-weight:600;padding:.25rem .4rem;border-radius:4px;display:flex;align-items:center;gap:.5rem}' +
      '.ambient-changelog-summary::before{content:"";width:.45rem;height:.45rem;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .2s ease}' +
      '.ambient-changelog-release.is-open .ambient-changelog-summary::before{transform:rotate(45deg)}' +
      '.ambient-changelog-summary:hover{background:var(--gl-background-color-strong,rgba(128,128,128,.14))}' +
      '.ambient-changelog-release>.ambient-collapse{margin-top:0}' +
      '.ambient-changelog-release ul{margin:.25rem 0 .5rem;padding-left:1.25rem;display:flex;flex-direction:column;gap:.35rem;font-size:.85rem;line-height:1.45}' +
      '#ambient-progress-settings code{padding:0.1rem 0.4rem;border-radius:4px;background:var(--gl-background-color-strong,rgba(128,128,128,.14))}' +
      // Toast im GitLab-Stil (Pajamas): dunkle Fläche, 4px-Radius, unten rechts, Status als Icon-Punkt (info ist Standard)
      '#ambient-progress-toast{position:fixed;bottom:2rem;right:1.5rem;z-index:1050;display:flex;align-items:flex-start;gap:.75rem;' +
      'max-width:min(480px,calc(100vw - 3rem));padding:.875rem .75rem .875rem 1rem;border-radius:4px;' +
      'box-shadow:0 4px 16px rgba(0,0,0,.4);font-size:1rem;font-weight:400;line-height:1.5;' +
      'background:#333238;color:#fbfafd;transform:translateX(2rem);opacity:0;pointer-events:none;' +
      'transition:transform .25s ease,opacity .25s ease}' +
      '#ambient-progress-toast.ambient-toast-visible{transform:none;opacity:1;pointer-events:auto}' +
      '#ambient-progress-toast .ambient-toast-icon{flex:none;width:22px;height:22px;margin-top:1px;border-radius:50%;' +
      'background:#428fdc;color:#333238;font-size:14px;font-weight:700;line-height:22px;text-align:center}' +
      '#ambient-progress-toast .ambient-toast-icon::before{content:"i"}' +
      '#ambient-progress-toast[data-variant=success] .ambient-toast-icon{background:#2da160}' +
      '#ambient-progress-toast[data-variant=success] .ambient-toast-icon::before{content:"\\2713"}' +
      '#ambient-progress-toast[data-variant=warning] .ambient-toast-icon{background:#e9be74}' +
      '#ambient-progress-toast[data-variant=warning] .ambient-toast-icon::before{content:"!"}' +
      '#ambient-progress-toast .ambient-toast-text{flex:1;min-width:0;padding-top:.125rem;overflow-wrap:anywhere}' +
      '#ambient-progress-toast .ambient-toast-close{flex:none;width:24px;height:24px;padding:0;border:0;border-radius:4px;' +
      'background:transparent;color:inherit;font-size:16px;line-height:24px;cursor:pointer;opacity:.75}' +
      '#ambient-progress-toast .ambient-toast-close:hover,#ambient-progress-toast .ambient-toast-close:focus-visible{' +
      'opacity:1;background:rgba(255,255,255,.16)}' +
      // Fortschrittsbalken: Segmente nebeneinander (float), Text darübergelegt; Füll-Animation nur bei frisch geladenen Daten
      // flex:1 1 0 + min-width:0: Balken schrumpft mit der Zeile; Text bleibt einzeilig (Ellipsis), Label wird per Container Query kürzer
      '.ambient-bar{position:relative;height:16px;border-radius:999px;overflow:hidden;background:var(--gl-background-color-default,#18171d);flex:1 1 0;min-width:0;container-type:inline-size}' +
      '.ambient-bar-text span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}' +
      '.ambient-cost-warning{display:flex;flex-direction:column;gap:.25rem;padding:.5rem .7rem;border:1px solid var(--gl-text-color-danger,#dd2b0e);border-radius:6px;color:var(--gl-text-color-danger,#dd2b0e);font-size:.85rem;font-weight:500}' +
      '.ambient-cost-warning[hidden]{display:none}' +
      'input[aria-invalid="true"]{border-color:var(--gl-text-color-danger,#dd2b0e) !important;box-shadow:0 0 0 1px var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-collapse{display:grid;grid-template-rows:0fr;opacity:0;margin-top:-.8rem;visibility:hidden;transition:grid-template-rows .24s ease,opacity .2s ease,margin-top .24s ease,visibility 0s .24s}' +
      '.ambient-collapse[data-open]{grid-template-rows:1fr;opacity:1;margin-top:0;visibility:visible;transition:grid-template-rows .24s ease,opacity .2s ease .04s,margin-top .24s ease,visibility 0s}' +
      '.ambient-collapse-inner{overflow:hidden;min-height:0}' +
      '.ambient-limit-fill{position:absolute;top:0;bottom:0;left:0;z-index:1;opacity:.55;pointer-events:none;transition:width .3s ease}' +
      '.ambient-limit-fill.ambient-cost-ok{background:#2da160}.ambient-limit-fill.ambient-cost-tight{background:#c17d10}.ambient-limit-fill.ambient-cost-over{background:#dd2b0e}' +
      '.ambient-limit-warn{position:absolute;top:0;bottom:0;width:2px;background:var(--gl-text-color-default,#ececef);opacity:.45;z-index:2;pointer-events:none}' +
      '.ambient-quota-pill.ambient-cost-ok{color:var(--gl-text-color-success,#108548)}' +
      '.ambient-be-marker{position:absolute;top:0;bottom:0;width:2px;background:var(--gl-text-color-danger,#dd2b0e);z-index:2;pointer-events:none}' +
      '.ambient-be-marker.is-beyond{right:0;width:6px;background:repeating-linear-gradient(to bottom,var(--gl-text-color-danger,#dd2b0e) 0 3px,transparent 3px 6px)}' +
      '.ambient-bar-lossy{box-shadow:inset 0 0 0 2px var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-margin-pill{font-size:11px;font-weight:600;white-space:nowrap;padding:0 .4em;color:var(--gl-text-color-default,#ececef)}' +
      '.ambient-fin-loading{display:flex;flex-direction:column;align-items:center;gap:.75rem;padding:3rem 0;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-spinner{width:28px;height:28px;border:3px solid var(--gl-border-color-default,#4c4b51);border-top-color:#1f75cb;border-radius:50%;animation:ambient-spin .8s linear infinite}' +
      '@keyframes ambient-spin{to{transform:rotate(360deg)}}' +
      '.ambient-fin-steps{display:flex;flex-direction:column;gap:.9rem;width:min(22rem,100%)}' +
      '.ambient-fin-overall{width:min(22rem,100%);height:6px}' +
      '.ambient-fin-fill{transition:width .25s ease}' +
      '.ambient-fin-step{display:flex;align-items:flex-start;gap:.7rem;opacity:.5;transition:opacity .2s}' +
      '.ambient-fin-step[data-state=active],.ambient-fin-step[data-state=done]{opacity:1}' +
      '.ambient-fin-step-icon{flex:0 0 18px;height:18px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;line-height:1}' +
      '.ambient-fin-step[data-state=pending] .ambient-fin-step-icon::before{content:"";width:9px;height:9px;border:2px solid currentColor;border-radius:50%;opacity:.5}' +
      '.ambient-fin-step[data-state=done] .ambient-fin-step-icon::before{content:"✓";color:var(--gl-text-color-success,#108548);font-weight:700}' +
      '.ambient-fin-step[data-state=active] .ambient-fin-step-icon::before{content:"";width:14px;height:14px;border:2px solid var(--gl-border-color-default,#4c4b51);border-top-color:#1f75cb;border-radius:50%;animation:ambient-spin .8s linear infinite}' +
      '.ambient-fin-step-text{flex:1 1 auto;display:flex;flex-direction:column;gap:.35rem;min-width:0;text-align:left}' +
      '.ambient-fin-step-line{display:flex;justify-content:space-between;gap:1rem;font-size:.9rem}' +
      '.ambient-fin-step-line>:first-child{flex:1 1 auto;min-width:0}' +
      '.ambient-fin-roles-loader .ambient-fin-steps{flex:1 1 auto;width:auto}' +
      '.ambient-fin-step-count{flex:0 0 auto;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-step-track{height:4px;visibility:hidden}' +
      '.ambient-fin-step[data-state=active] .ambient-fin-step-track{visibility:visible}' +
      '.ambient-fin-loading.is-complete{animation:ambient-complete-out .3s ease .5s forwards}' +
      '.ambient-fin-loading.is-complete .ambient-fin-overall .ambient-fin-fill{background:var(--gl-status-success-icon-color,#2da160) !important;box-shadow:0 0 10px rgba(45,161,96,.7)}' +
      '.ambient-fin-loading.is-complete .ambient-fin-step-icon::before{animation:ambient-pop .4s ease}' +
      '@keyframes ambient-pop{0%{transform:scale(.3)}60%{transform:scale(1.5)}100%{transform:scale(1)}}' +
      '@keyframes ambient-complete-out{to{opacity:0;transform:scale(.96)}}' +
      '.ambient-fin-note.ambient-fin-roles-loader{display:flex;padding:.9rem 1.1rem;font-size:.9rem;border:1px solid var(--gl-border-color-default,#4c4b51);border-radius:8px;flex-direction:row;gap:1rem;align-items:center}' + // höhere Spezifität: .ambient-fin-note setzt sonst das Padding zurück
      '.ambient-fin-roles-loader .ambient-fin-overall{display:none}' +
      '.ambient-fin-tabs{display:flex;gap:.25rem;padding:.4rem 1.25rem 0;border-bottom:1px solid var(--gl-border-color-default,rgba(128,128,128,.35))}' +
      '.ambient-fin-tab{background:none;border:0;border-bottom:2px solid transparent;padding:.45rem .9rem;color:var(--gl-text-color-subtle,rgba(128,128,128,.95));cursor:pointer;font-weight:600}' +
      '.ambient-fin-tab[aria-selected=true]{color:var(--gl-text-color-default,inherit);border-bottom-color:var(--gl-border-color-strong,#1f75cb)}' +
      '.ambient-bu-wrap{display:flex;flex-direction:column;gap:.5rem}' +
      '.ambient-burnup{width:100%;height:auto;color:var(--gl-text-color-default,#ccc)}' +
      '.ambient-bu-grid{stroke:var(--gl-border-color-default,rgba(128,128,128,.35));stroke-width:1}' +
      '.ambient-bu-label{fill:var(--gl-text-color-subtle,rgba(128,128,128,.95));font-size:11px}' +
      '.ambient-bu-line{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}' +
      '.ambient-bu-actual{stroke:#2da160}' +
      '.ambient-bu-area{fill:rgba(45,161,96,.14);stroke:none}' +
      '.ambient-bu-forecast{stroke:#2da160;stroke-dasharray:6 4}' +
      '.ambient-bu-review{stroke:#ab6100}' +
      '.ambient-bu-review-fc{stroke-dasharray:6 4}' +
      '.ambient-bu-plan{stroke:currentColor;opacity:.55;stroke-dasharray:2 4}' +
      '.ambient-bu-scope{stroke:currentColor;opacity:.8;stroke-width:1.5}' +
      '.ambient-bu-target{stroke:currentColor;stroke-width:1.5}' +
      '.ambient-bu-budget{stroke:#dd2b0e;stroke-width:1.5;stroke-dasharray:6 4}' +
      '.ambient-bu-budget-total{stroke:#a02ec3;stroke-dasharray:2 3}' +
      '.ambient-bu-legend{display:flex;flex-wrap:wrap;gap:.25rem 1rem;font-size:.78rem;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.75rem}' +
      '.ambient-fin-summary-4{grid-template-columns:repeat(4,minmax(0,1fr))}' +
      '.ambient-fin-tile{display:flex;flex-direction:column;gap:.15rem;padding:.8rem 1rem;border:1px solid var(--gl-border-color-default,#4c4b51);border-radius:8px}' +
      '.ambient-fin-tile b{font-size:1.05rem;font-weight:600;white-space:nowrap}' +
      '.ambient-fin-tile b.ambient-fin-wrap{white-space:normal;font-size:.95rem}' +
      '.ambient-fin-tile{min-width:0}' +
      '.ambient-fin-sub{font-size:.72rem;line-height:1.3;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-label{font-size:.78rem;color:var(--gl-text-color-subtle,rgba(128,128,128,.95));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.ambient-fin-stack{position:relative;display:flex;height:24px;border-radius:999px;overflow:hidden;background:var(--gl-background-color-strong,rgba(128,128,128,.2))}' +
      '.ambient-fin-seg{height:100%;min-width:2px;box-shadow:inset -1px 0 0 var(--gl-background-color-default,#18171d)}' +
      '.ambient-fin-budget-mark{position:absolute;top:0;bottom:0;width:2px;background:var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-fin-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:.5rem}' +
      '.ambient-fin-track{height:10px;border-radius:999px;background:var(--gl-background-color-strong,rgba(128,128,128,.2));overflow:hidden}' +
      '.ambient-fin-fill{height:100%;border-radius:999px;background:#1f75cb}' +
      '.ambient-fin-track.ambient-cost-ok .ambient-fin-fill{background:var(--gl-text-color-success,#108548)}' +
      '.ambient-fin-track.ambient-cost-tight .ambient-fin-fill{background:#eab308}' +
      '.ambient-fin-track.ambient-cost-over .ambient-fin-fill{background:var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-fin-row{display:grid;grid-template-columns:minmax(0,1.5fr) 3.8rem 5.4rem 6.4rem minmax(5rem,1fr);align-items:center;gap:1rem;padding:.8rem 1.1rem;border-top:1px solid var(--gl-border-color-default,#4c4b51)}' +
      '.ambient-fin-row.is-head{border-top:0;padding-bottom:.6rem;font-size:.78rem;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-listbox{position:relative}' +
      '.ambient-listbox-btn{display:inline-flex;align-items:center;justify-content:space-between;gap:.6rem;min-width:11rem;text-align:left}' +
      '.ambient-listbox-text{flex:1 1 auto;white-space:nowrap}' +
      '.ambient-listbox-caret{width:.5rem;height:.5rem;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-25%) rotate(45deg);opacity:.7;transition:transform .15s ease}' +
      '.ambient-listbox-btn[aria-expanded="true"] .ambient-listbox-caret{transform:translateY(25%) rotate(-135deg)}' +
      '.ambient-listbox-btn:disabled{opacity:.5;cursor:not-allowed !important}' +
      '.ambient-listbox-menu{position:absolute;z-index:10;top:calc(100% + 4px);left:0;min-width:100%;max-height:16rem;overflow:auto;padding:.25rem;border:1px solid var(--gl-border-color-default,#4c4b51);border-radius:8px;background:var(--gl-background-color-overlay,var(--gl-dropdown-background-color,#2b2b2f));box-shadow:0 6px 18px rgba(0,0,0,.35)}' +
      '.ambient-listbox-menu[hidden]{display:none}' +
      '.ambient-multiselect{max-width:100%}.ambient-multiselect .ambient-listbox-btn{width:100%;max-width:26rem}.ambient-multiselect .ambient-listbox-text{overflow:hidden;text-overflow:ellipsis}.ambient-multiselect .ambient-listbox-menu{max-width:26rem}.ambient-listbox-item[aria-disabled=true]{opacity:.5}' +
      '.ambient-listbox-heading{display:block;margin:.35rem -.25rem 0;padding:.55rem .85rem .25rem;border-top:1px solid var(--gl-border-color-default,#4c4b51);font-size:.7rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--gl-text-color-subtle,#89888d);cursor:default}' +
      '.ambient-listbox-item{display:flex;align-items:center;gap:.5rem;padding:.4rem .6rem .4rem 1.6rem;border-radius:6px;white-space:nowrap;cursor:pointer;position:relative;outline:none}' +
      '.ambient-listbox-item:hover,.ambient-listbox-item:focus{background:var(--gl-background-color-strong,rgba(255,255,255,.08))}' +
      '.ambient-listbox-item[aria-selected="true"]{font-weight:600}' +
      '.ambient-listbox-item[aria-selected="true"]::before{content:"✓";position:absolute;left:.5rem;font-size:.85em}' +
      '#ambient-progress-finance select,#ambient-progress-finance label,#ambient-progress-finance button{cursor:pointer}' +
      '#ambient-progress-finance select:disabled{cursor:not-allowed}' +
      '#ambient-progress-finance .ambient-listbox-btn:focus-visible,#ambient-progress-finance .ambient-listbox-item:focus-visible{outline:2px solid var(--gl-focus-ring-outer-color,#428fdc);outline-offset:1px}' +
      '.ambient-fin-delta{display:grid;grid-template-columns:1.3em 1fr;align-items:center;font-variant-numeric:tabular-nums;font-size:.9rem;white-space:nowrap}' +
      '.ambient-fin-delta>:first-child{font-size:.7em;text-align:left}' +
      '.ambient-fin-delta .val{text-align:right}' +
      '.ambient-fin-tone.is-up{color:var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-fin-tone.is-down{color:var(--gl-text-color-success,#108548)}' +
      '.ambient-fin-delta.is-up{color:var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-fin-delta.is-down{color:var(--gl-text-color-success,#108548)}' +
      '.ambient-fin-delta.is-flat{color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-row>*{min-width:0}' +
      '.ambient-fin-link{margin-left:.4rem;color:var(--gl-text-color-subtle,#a1a1aa);text-decoration:none;opacity:.7}' +
      '.ambient-fin-hours-link{color:inherit;text-decoration:none}' +
      '.ambient-fin-hours-link:hover{color:var(--gl-text-color-link,#4da3ff);text-decoration:underline dotted}' +
      '.ambient-fin-link:hover{opacity:1;color:var(--gl-text-color-link,#4da3ff);text-decoration:none}' +
      '.ambient-fin-name{display:flex;align-items:center;min-width:0;white-space:nowrap}' +
      '.ambient-fin-name>.ambient-fin-dot,.ambient-fin-name>.ambient-fin-link{flex:0 0 auto}' +
      '.ambient-fin-card .ambient-fin-role{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.ambient-fin-row.is-month{grid-template-columns:minmax(0,1.5fr) 3.8rem 4.8rem 5.4rem 6.6rem 3.4rem}' +
      '.ambient-fin-row.is-compare{grid-template-columns:minmax(0,1.2fr) 3.8rem 5.4rem 6.6rem minmax(5rem,1.4fr)}' +
      '.ambient-fin-row.is-compare.has-sp{grid-template-columns:minmax(0,1.2fr) 3.8rem 5.4rem 6.6rem 4.6rem minmax(4rem,1.2fr)}' +
      '.ambient-fin-stack.is-mini{height:12px}' +
      '.ambient-fin-card{border:1px solid var(--gl-border-color-default,#4c4b51);border-radius:10px;padding:.35rem 0;overflow:hidden}' +
      '.ambient-fin-card .ambient-fin-role,.ambient-fin-card select{margin-top:.15rem}' +
      '.ambient-fin-row .num{text-align:right;font-variant-numeric:tabular-nums}' +
      '.ambient-fin-role{font-size:.78rem;color:var(--gl-text-color-subtle,rgba(128,128,128,.95));overflow-wrap:anywhere}' +
      '.ambient-fin-share{display:flex;flex-direction:column;gap:.15rem;font-size:.78rem}' +
      '.ambient-fin-calc{display:flex;flex-direction:column;gap:.35rem;font-size:.8rem}' +
      '.ambient-fin-calc-title{margin-top:.6rem;font-weight:600}' +
      '.ambient-fin-calc table{border-collapse:collapse;width:100%;max-width:42rem}' +
      '.ambient-fin-calc th,.ambient-fin-calc td{padding:.25rem .6rem;text-align:left;border-bottom:1px solid var(--gl-border-color-default,rgba(128,128,128,.3))}' +
      '.ambient-fin-calc th{font-weight:400;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-calc .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}' +
      '.ambient-fin-calc tr.sum td{font-weight:600;border-bottom:0}' +
      '.ambient-fin-calc-result{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem 1rem;margin:.3rem 0 .4rem;font-size:1.15rem;font-weight:700}' +
      '.ambient-fin-calc-rev{font-size:.8rem;font-weight:400;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-note{padding:0 .25rem;line-height:1.45;font-size:.8rem;color:var(--gl-text-color-subtle,rgba(128,128,128,.95))}' +
      '.ambient-fin-error{color:var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-header-btn[hidden]{display:none}' +
      '.ambient-panel-body{display:grid;grid-template-rows:1fr;opacity:1;transition:grid-template-rows .22s ease,opacity .18s ease}' +
      '.ambient-subsection{display:flex;flex-direction:column;gap:.6rem}' +
      '.ambient-subsection+.ambient-subsection{border-top:1px solid var(--gl-border-color-default,rgba(255,255,255,.14));padding-top:.9rem}' +
      '.ambient-subsection>h4{margin:0;font-size:.82rem;font-weight:600;color:var(--gl-text-color-subtle,#a09fa6)}' +
      '.ambient-panel-inner{display:flex;flex-direction:column;gap:.8rem;min-height:0}' +
      '.ambient-panel-head{cursor:pointer;transition:margin-bottom .22s ease}' +
      '.ambient-panel-card:not([data-collapsed])>.ambient-panel-head{margin-bottom:.8rem}' +
      '.ambient-panel-card[data-collapsed]{cursor:pointer}' +
      '.ambient-panel-card{transition:background-color .15s ease,border-color .15s ease}' +
      '.ambient-panel-card:has(>.ambient-panel-head:hover),.ambient-panel-card[data-collapsed]:hover{background-color:var(--gl-control-background-color-hover,rgba(255,255,255,.05)) !important;border-color:var(--gl-border-color-strong,rgba(255,255,255,.28)) !important}' +
      '.ambient-panel-card[data-collapsed] .ambient-panel-body{grid-template-rows:0fr;opacity:0;visibility:hidden;transition:grid-template-rows .22s ease,opacity .18s ease,visibility 0s .22s}' +
      '.ambient-panel-card[data-collapsed] .ambient-panel-inner,.ambient-panel-card[data-animating] .ambient-panel-inner{overflow:hidden}' +
      '.ambient-panel-toggle{display:flex;align-items:center;gap:.5rem;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}' +
      '.ambient-panel-chevron::before{content:"▸";display:inline-block;width:1em;font-size:.8em;transition:transform .2s ease;transform:rotate(90deg)}' +
      '.ambient-panel-card[data-collapsed] .ambient-panel-chevron::before{transform:none}' +
      '.ambient-cost-ok{color:var(--gl-text-color-success,#108548)}' +
      '.ambient-cost-tight{color:#eab308}' +
      '.ambient-cost-over{color:var(--gl-text-color-danger,#dd2b0e)}' +
      '.ambient-label-short{display:none}' +
      '@container (max-width:170px){.ambient-label-full{display:none}.ambient-label-short{display:inline}}' +
      '.ambient-bar-fill{height:100%;float:left}' +
      '.ambient-bar-spent:hover{background:var(--ambient-hover) !important}' +
      '.ambient-bar-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 8px;pointer-events:none;color:#000;z-index:3}' +
      '.ambient-bar-grow{animation:ambient-grow .7s cubic-bezier(.22,1,.36,1)}' +
      '.ambient-bar-shrink{animation:ambient-shrink .7s cubic-bezier(.22,1,.36,1)}' +
      '.ambient-bar-animate{animation:ambient-fade-in .4s ease .3s backwards}' +
      '@keyframes ambient-grow{from{width:0}}' +
      '@keyframes ambient-shrink{from{width:100%}}' +
      '.ambient-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;min-width:24px;height:24px;padding:0;flex:0 0 auto;position:relative;z-index:25}' +
      '.ambient-progress-row{display:flex;align-items:center;gap:6px}' +
      '.ambient-extra-row{margin-top:4px}' +
      '.ambient-progress-row-detail{gap:.35rem;font-size:12px;flex-wrap:wrap;width:100%}' +
      '.ambient-progress-detail-badge{margin-bottom:.6rem;padding:.45rem 0;border-radius:10px;background:' + THEME_BG + '}' +
      '.ambient-progress-mr-badge{padding:1rem 0;border-bottom:1px solid var(--gl-border-color-subtle);background:' + THEME_BG + '}' +
      '.ambient-mr-badge-merged{opacity:.6}.ambient-mr-badge-merged:hover{opacity:.8}' +
      // Karten-Footer bleibt einzeilig: Nummer, MR und Fälligkeit behalten ihre Breite, Sprint nur als Icon (Name im Tooltip), Uhr und Aktivität schrumpfen auf das Icon
      '.board-card-footer{flex-wrap:nowrap !important}' +
      '.board-card-footer>:not(.board-card-number-container){flex:0 0 auto}' +
      '.board-card-footer .board-card-number-container{flex:1 1 auto;min-width:0;flex-wrap:nowrap !important}' +
      '.board-card-footer .board-info-items{flex-wrap:nowrap !important;min-width:0;overflow:hidden}' +
      '.board-card-footer .board-info-items>*{flex:0 0 auto}' +
      // Meilenstein nur als Raute (Name im Tooltip): Uhr- und Aktivitätswerte haben Vorrang und bleiben sichtbar; feste Höhe + zentriert, damit alle Icons auf einer Linie sitzen
      '.board-card-footer .board-info-items>[data-testid="issue-milestone"]{flex:0 0 auto;height:20px;display:flex;align-items:center}' +
      '.board-card-footer .board-info-items>[data-testid="issue-milestone"] a{display:flex;align-items:center;height:20px}' +
      '.board-card-footer .board-info-items>[data-testid="issue-milestone"] .milestone-title{display:none}' +
      // Uhr und Aktivität schrumpfen zuerst und alles-oder-nichts: passt der Text nicht neben das Icon, bricht er in eine versteckte zweite Zeile um (kein angeschnittener Text)
      '.board-card-footer .board-info-items>.ambient-column-age{flex:0 1000 auto;min-width:14px;flex-wrap:wrap;column-gap:4px;row-gap:20px !important;overflow:hidden}' +
      // 4px Luft zum Assignee-Avatar, bezahlt aus den Margins von Uhr und Aktivität (Netto-Breite bleibt gleich)
      '.board-card-footer .board-info-items{padding-right:4px}' +
      '.board-card-footer .board-info-items>.ambient-column-age,.board-card-footer .board-info-items>.ambient-activity{margin-left:4px !important}' +
      '.board-card-footer .board-info-items>.ambient-activity{flex:0 1000 auto;min-width:16px}' +
      '.board-card-footer .ambient-activity-chip{flex:0 1 auto;min-width:28px;flex-wrap:wrap;column-gap:4px;row-gap:24px;overflow:hidden}' +
      // Buttons in der Breadcrumb-Zeile (Zahnrad, MR-Links) mit 20px-Icon und Punkt/Badge in der Ecke
      '.ambient-header-btn{padding:.35rem;display:inline-flex;align-items:center;justify-content:center;min-width:38px;min-height:38px;position:relative;overflow:visible;cursor:pointer;color:' + THEME_FG + '}' +
      '.ambient-header-icon{width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center}' +
      '.ambient-header-icon svg{width:20px;height:20px;display:block;fill:currentColor}' +
      '.ambient-header-dot{position:absolute;top:4px;width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px ' + THEME_BG + ';pointer-events:none}' +
      '.ambient-mr-link-badge{position:absolute;bottom:2px;right:2px;min-width:12px;height:12px;padding:0 2px;border-radius:6px;color:#fff;font-size:9px;font-weight:700;line-height:12px;text-align:center;box-shadow:0 0 0 2px ' + THEME_BG + ';pointer-events:none}' +
      '.ambient-mr-link{opacity:.85}.ambient-mr-link:hover{opacity:1}' +
      '.ambient-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}' +
      '.ambient-skeleton{border-radius:999px;animation:ambient-pulse 1.2s ease-in-out infinite}' +
      '@keyframes ambient-pulse{50%{opacity:.35}}' +
      // Geladene Werte blenden ein, statt hart aufzutauchen
      '@keyframes ambient-fade-in{from{opacity:0}}' +
      '.ambient-fade-in{animation:ambient-fade-in .35s ease-out}' +
      '@media (prefers-reduced-motion: reduce){.ambient-collapse{transition:none !important}#ambient-progress-toolbar *,#ambient-progress-settings,#ambient-progress-settings *,#ambient-progress-finance,#ambient-progress-finance *,#ambient-progress-toast{transition:none !important}.ambient-skeleton,.ambient-spinner,.ambient-fin-step-icon::before,.ambient-fin-loading.is-complete,.ambient-fade-in,.ambient-bar-grow,.ambient-bar-shrink,.ambient-bar-animate{animation:none}}';
    (document.head || document.documentElement).appendChild(style);
  }

  // Lokalisierung: Sprache der GitLab-Seite (Fallback de-DE)
  function uiLocale() {
    return (document.documentElement && document.documentElement.lang) || 'de-DE';
  }

  // Parallele Requests begrenzen (Portal und GitLab-API getrennt)
  function createLimiter(max) {
    let active = 0;
    const queue = [];

    function next() {
      while (active < max && queue.length) {
        const job = queue.shift();
        active += 1;
        Promise.resolve().then(job.fn).then(job.resolve, job.reject).then(function () {
          active -= 1;
          next();
        });
      }
    }

    return function (fn) {
      return new Promise(function (resolve, reject) {
        queue.push({fn: fn, resolve: resolve, reject: reject});
        next();
      });
    };
  }

  const MAX_PORTAL_CONCURRENCY = 5;
  const MAX_GITLAB_CONCURRENCY = 6;
  const portalLimiter = createLimiter(MAX_PORTAL_CONCURRENCY);
  const gitlabLimiter = createLimiter(MAX_GITLAB_CONCURRENCY);
  const inflightPortalRequests = {}; // url → Promise

  function isNumericId(value) {
    return /^\d+$/.test(String(value));
  }

  // Einziger Einstieg für GitLab-API-Calls: nur same-origin Pfade, CSRF-Token nur bei schreibenden Requests
  function glFetch(path, options) {
    if (typeof path !== 'string' || path.charAt(0) !== '/' || path.indexOf('//') === 0) {
      return Promise.reject(new Error('Ungültiger GitLab-Pfad'));
    }
    const opts = Object.assign({credentials: 'same-origin'}, options || {});
    const method = String(opts.method || 'GET').toUpperCase();
    if (method !== 'GET') {
      const token = getCsrfToken();
      if (!token) {
        return Promise.reject(new Error('CSRF-Token fehlt'));
      }
      opts.headers = Object.assign({'Content-Type': 'application/json', 'X-CSRF-Token': token}, opts.headers || {});
    }
    return fetch(path, opts);
  }

  // GitLab-REST unter /api/v4/projects/<Pfad>, durch den Limiter; prüft den Status, liefert JSON (leere Antwort → null)
  function glApi(projectPath, subPath, label, options) {
    return gitlabLimiter(function () {
      return glFetch('/api/v4/projects/' + encodeURIComponent(projectPath) + subPath, options);
    }).then(function (res) {
      if (!res.ok) throw new Error(label + ': HTTP ' + res.status);
      return res.text();
    }).then(function (text) {
      return text ? JSON.parse(text) : null;
    });
  }

  // Promise pro Schlüssel merken (ttlMs: wie lange; ohne = bis zum Neuladen). Fehlschläge werden vergessen.
  function memoPromise(cache, key, ttlMs, load) {
    const hit = cache[key];
    if (hit && (!ttlMs || Date.now() - hit.timestamp <= ttlMs)) return hit.promise;
    const promise = load().catch(function (err) {
      if (cache[key] && cache[key].promise === promise) delete cache[key];
      throw err;
    });
    cache[key] = {promise: promise, timestamp: Date.now()};
    return promise;
  }

  // Externe Links nur über https (Portal) oder same-origin (GitLab) öffnen
  function openExternal(url) {
    try {
      const parsed = new URL(url, window.location.href);
      if (parsed.protocol !== 'https:' && parsed.origin !== window.location.origin) return;
      window.open(parsed.href, '_blank', 'noopener,noreferrer');
    } catch (e) {
      // ungültige URL ignorieren
    }
  }

  // JSON-Storage: ein Ort für try/catch, Fehler (z. B. Quota) werden geloggt statt verschluckt
  // JSON aus localStorage; fehlt der Wert, ist er kaputt oder hat er nicht den Typ des Fallbacks (Objekt) → fallback
  function storageRead(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      const parsed = raw === null ? null : JSON.parse(raw);
      if (parsed === null || parsed === undefined) return fallback;
      if (fallback && typeof fallback === 'object' && typeof parsed !== 'object') return fallback;
      return parsed;
    } catch (e) {
      return fallback;
    }
  }

  function storageWrite(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      error('localStorage-Schreibfehler für', key, e);
      return false;
    }
  }

  function storageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (e) {
      // ignore
    }
  }

  function relativeLuminance(rgb) {
    return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  }

  const TOAST_DEFAULT_DURATION_MS = 5000;
  const PORTAL_WARNING_COOLDOWN_MS = 2 * 60 * 1000;
  let toastElement = null;
  let toastHideTimer = null;
  let lastPortalWarningAt = 0;
  const blockedProjectRequests = {};
  let projectIdInputElement = null;
  let portalUrlInputElement = null;
  let projectStatusElement = null;
  let portalStatusElement = null;
  let extraIdsInputElement = null;
  let extraIdsStatusElement = null;
  let lastRefreshLabelElement = null;
  let manualRefreshButtonElement = null;
  let ticketActionsInputElement = null;
  // GitLab rendert Seitenleisten verzögert: bis zu 3 erneute Scans im Abstand von 700 ms, bis das Ziel-Element da ist
  function createRetry(label, rescan) {
    let attempts = 0;
    let timer = null;
    return {
      reset: function () {
        attempts = 0;
        clearTimeout(timer);
        timer = null;
      },
      schedule: function () {
        if (timer || attempts >= 3) return;
        attempts += 1;
        timer = setTimeout(function () {
          timer = null;
          log(label + ' noch nicht vorhanden – erneuter Versuch #' + attempts);
          rescan();
        }, 700);
      }
    };
  }
  const detailRetry = createRetry('Detail-Teilnehmerbereich', function () {
    if (currentScanContext) scanIssueDetail(currentScanContext.projectSettings);
  });
  const mrRetry = createRetry('MR-Progress-Block', function () {
    if (currentScanContext) scanMergeRequestPage(currentScanContext.projectSettings);
  });

  // Debug / Anzeige – gesteuert über Toolbar, persistiert in localStorage
  const LS_KEY_LIST_SELECTIONS = 'ambientProgressListSelections';
  const LS_KEY_PROJECT_CONFIG = 'ambientProgressProjectConfigs';
  const LS_KEY_LAST_REFRESH = 'ambientProgressLastRefresh';
  const LS_KEY_PROGRESS_CACHE = 'ambientProgressCache';
  const LS_KEY_LAST_BOARD_ID = 'ambientProgressLastBoardId';
  const LS_KEY_RELEASE_INFO = 'ambientProgressReleaseInfo';
  const LS_KEY_RATE_LIMIT_WARNING = 'ambientProgressRateLimitWarning';
  const LS_KEY_AGE_HIGHLIGHT_LISTS = 'ambientProgressAgeHighlightLists';
  const LS_KEY_HOLD_LABELS = 'ambientProgressHoldLabels';

  // Globale Feature-Schalter (gelten für alle Boards), auch Anzeigen (show), Debug-Logs (debug) und MR-Buttons (mrLinks)
  const LS_KEY_FEATURES = 'ambientProgressFeatures';
  const FEATURE_PARENTS = {
    portalButtons: 'progress',
    mrAvatars: 'mrBadge',
    estimateStripTitle: 'estimateBadge',
    columnSp: 'estimateBadge',
    columnAvg: 'columnAge',
    issuePortalButtons: 'issueDetail',
    issueActions: 'issueDetail',
    mrPortalButtons: 'mrPageProgress',
    mrActions: 'mrPageProgress',
    milestoneCost: 'milestoneSp'
  };
  let features = readFeatures();
  let debugEnabled = features.debug === true; // Default: aus
  let showEnabled = features.show !== false; // Default: an
  let mrLinksEnabled = features.mrLinks !== false; // Default: an

  function readFeatures() {
    return storageRead(LS_KEY_FEATURES, {});
  }

  function saveFeature(key, value) {
    features[key] = value;
    storageWrite(LS_KEY_FEATURES, features);
  }

  // Default an; Unter-Features nur aktiv, wenn das Eltern-Feature aktiv ist
  // Vorschau im Anzeige-Tab: das gerade überfahrene, ausgeschaltete Feature (samt Eltern) wird nur zur Ansicht mitgezeichnet
  let previewForceKey = null;
  const FEATURE_NEEDS = {costPill: 'progress', costMarker: 'progress', costTooltip: 'progress', columnCost: 'columnSp'}; // Geld-Anzeigen hängen am Element, in dem sie stehen
  function inPreviewForce(key) {
    for (let k = previewForceKey; k; k = FEATURE_PARENTS[k] || FEATURE_NEEDS[k]) if (k === key) return true;
    return false;
  }

  function isFeatureOn(key) {
    if (previewForceKey && inPreviewForce(key)) return true;
    if (!showEnabled) return false; // „Anzeigen" ist Hauptschalter für alles
    // Board ohne Schätzungen (Tab „Dieses Board“): kein Badge, auch kein rotes „? SP“
    if (key === 'estimateBadge' && currentScanContext && currentScanContext.projectSettings.estimateEnabled === false) return false;
    const parent = FEATURE_PARENTS[key];
    return features[key] !== false && (!parent || isFeatureOn(parent));
  }

  // Experimente (noch nicht übernommene Ideen, standardmäßig aus) unter Zahnrad → Tab Experimente,
  // [Schlüssel, Label, Beschreibung]. Im selben Objekt liegen auch dauerhafte Einstellungen (Sprache, weitere Portal-Projekt-IDs).
  const LS_KEY_EXPERIMENTS = 'ambientProgressExperiments';
  const LS_KEY_ENTERED_AT = 'ambientProgressEnteredAt';
  const LS_KEY_SELFTEST_VERSION = 'ambientProgressSelftestVersion';
  const EXPERIMENT_MENU = [
    {title: 'Merge Requests', items: [
      ['expMrPipeline', 'Pipeline-Status am MR-Badge', 'Farbiger Punkt für den letzten Pipeline-Lauf']
    ]},
    {title: 'Betrieb', items: [
      ['expConfigLink', 'Konfiguration als Link teilen', 'Board-Setup per Link weitergeben, Empfänger bestätigt vor dem Übernehmen']
    ]}
  ];
  let experiments = readExperiments();

  function readExperiments() {
    const result = storageRead(LS_KEY_EXPERIMENTS, {});
    if (result.expEnglish !== undefined && result.english === undefined) result.english = result.expEnglish === true; // Migration
    return result;
  }

  function saveExperiment(key, value) {
    experiments[key] = value;
    storageWrite(LS_KEY_EXPERIMENTS, experiments);
  }

  function isExp(key) {
    return experiments[key] === true;
  }

  function expSetting(key, fallback) {
    return experiments[key] !== undefined && experiments[key] !== '' ? experiments[key] : fallback;
  }

  // Teil-Übersetzung (Einstellung „Sprache"): nur Texte, die hier stehen; alles andere bleibt Deutsch
  const EN_TEXTS = {
    'Board-Karten': 'Board cards',
    'Verweildauer': 'Time in column',
    'Fortschrittsbalken': 'Progress bar',
    'Portal- & Timesheet-Buttons': 'Portal & timesheet buttons',
    'MR-Badge': 'MR badge',
    'Assignee- & Reviewer-Avatare': 'Assignee & reviewer avatars',
    'Schätzung als Badge': 'Estimate badge',
    'Geteilte Scoped Labels': 'Split scoped labels',
    'Uhr im Karten-Footer': 'Clock in card footer',
    'Letzte Aktivität': 'Last activity',
    'Aktivitäts-Chip im Karten-Footer': 'Activity chip in card footer',
    'Wann zuletzt am Ticket oder MR etwas passiert ist; Hover zeigt den Verlauf': 'When something last happened on the ticket or MR; hover shows the history',
    'Letzte Aktivität vor ': 'Last activity: ',
    'vor ': '',
    'Verschoben nach ': 'Moved to ',
    'Kommentar von ': 'Comment by ',
    ' erstellt': ' created',
    ' aktualisiert': ' updated',
    'Lädt …': 'Loading …',
    'Buchung ': 'Booking ',
    'heute': 'today',
    'Keine Einträge gefunden': 'No entries found',
    'Verlauf konnte nicht geladen werden': 'History could not be loaded',
    'Ticket öffnen': 'Open ticket',
    'Median im Spalten-Header': 'Median in column header',
    'Fortschritt im Ticket': 'Progress in ticket',
    'Fortschritt im Merge Request': 'Progress in merge request',
    'Ticket-Assignee-Buttons': 'Ticket assignee buttons',
    'MR-Schnellzugriff': 'MR quick access',
    'Anzeige': 'Display',
    'Dieses Board': 'This board',
    'Global': 'Global',
    'Experimente': 'Experiments',
    'Aktiv': 'Active',
    'Pausiert': 'Paused',
    'Nicht gefunden': 'Not found',
    'Portal: nicht gefunden': 'Portal: not found',
    'Im Portal öffnen': 'Open in portal',
    'Timesheet erstellen': 'Create timesheet',
    'Daten neu laden': 'Reload data',
    'Cache geleert, aktualisiere…': 'Cache cleared, refreshing…',
    'In dieser Spalte seit ': 'In this column since ',
    ' (länger als der Spalten-Median)': ' (longer than the column median)',
    'Mich als Reviewer zuweisen': 'Assign me as reviewer',
    'Gemerged': 'Merged',
    'Ticket-Aktionen': 'Ticket actions',
    'Progress-Einstellungen': 'Progress settings',
    'Schließen': 'Close',
    'Unassigned nach oben': 'Unassigned first',
    'Nach Assignee gruppieren': 'Group by assignee',
    'Spalte sortieren': 'Sort column'
  };

  function t(de) {
    return experiments.english === true && EN_TEXTS[de] ? EN_TEXTS[de] : de;
  }

  const RELEASE_CHECK_INTERVAL_MS = 60 * 60 * 1000;
  const RAW_SCRIPT_URL =
    'https://raw.githubusercontent.com/christoph-teichmeister/portal-gitlab-ticket-progress/refs/heads/main/portal-gitlab-ticket-progress.js';

  let latestReleaseInfo = null;
  let releaseNotificationElements = {
    badge: null,
    messageRow: null,
    messageText: null
  };

  let rateLimitWarningActive = null; // null = noch nicht aus localStorage geladen
  let rateLimitNotificationElements = {
    badge: null,
    messageRow: null,
    messageText: null
  };
  let lastRateLimitToastAt = 0;

  const LOG_PREFIX = '[GitLab Progress]';
  const PROGRESS_CACHE_TTL_MS = 60 * 60 * 1000;
  // Stale-while-revalidate: abgelaufene Einträge bis zu 24 h behalten, um sie sofort anzuzeigen
  const STALE_MAX_MS = 24 * 60 * 60 * 1000;
  const MR_LIST_CACHE_TTL_MS = 5 * 60 * 1000; // in-memory, kein localStorage nötig
  const COLUMN_AGE_CACHE_TTL_MS = 5 * 60 * 1000;
  const SCAN_DEBOUNCE_MS = 150;
  const NEGATIVE_CACHE_MS = 30 * 1000; // nach Fehlern nicht sofort neu anfragen
  const MAX_FETCH_RETRIES = 3;
  const PORTAL_REQUEST_TIMEOUT_MS = 15 * 1000;
  const MAX_PORTAL_RESPONSE_CHARS = 2 * 1000 * 1000;
  const MAX_HOURS_VALUE = 100000;
  const REFRESH_MARK_THROTTLE_MS = 5 * 1000;
  const PROJECT_BLOCK_COOLDOWN_MS = 5 * 60 * 1000;
  const MAX_NEW_FETCHES_PER_SCAN = 80;
  const RATE_LIMIT_TOAST_COOLDOWN_MS = 2 * 60 * 1000;
  const RATE_LIMIT_WARNING_MIN_VISIBLE_MS = 60 * 1000;
  const progressCache = {}; // key: projectId + ':' + issueIid → {data, timestamp, ttl?}
  let progressCacheFlushTimer = null;

  function ensureToastElement() {
    if (toastElement) return toastElement;
    const el = document.createElement('div');
    el.id = 'ambient-progress-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    const icon = document.createElement('span');
    icon.className = 'ambient-toast-icon';
    icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'ambient-toast-text';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'ambient-toast-close';
    close.setAttribute('aria-label', 'Schließen');
    close.textContent = '\u00d7';
    close.addEventListener('click', hideToast);
    el.append(icon, label, close);
    document.body.appendChild(el);
    toastElement = el;
    return el;
  }

  function hideToast() {
    if (toastElement) toastElement.classList.remove('ambient-toast-visible');
  }

  function showToast(options) {
    if (!options || !options.text) return;
    const {
      text,
      variant = 'info',
      duration = TOAST_DEFAULT_DURATION_MS
    } = options;
    const el = ensureToastElement();
    el.dataset.variant = variant;
    const isAlert = variant === 'warning';
    el.setAttribute('role', isAlert ? 'alert' : 'status');
    el.setAttribute('aria-live', isAlert ? 'assertive' : 'polite');
    el.querySelector('.ambient-toast-text').textContent = text;
    void el.offsetWidth;
    el.classList.add('ambient-toast-visible');
    clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(hideToast, Math.max(duration, text.length * 60));
  }

  // Debug-Auslöser: je Klick die nächste Variante
  let toastDemoIndex = 0;
  function showToastDemo() {
    const variants = [
      ['info', 'Info: Cache geleert, aktualisiere…'],
      ['success', 'Erfolg: „Schließen“ auf #123 ausgeführt'],
      ['warning', 'Warnung: Portal-Requests blockiert (Status 403) – bitte Portal-Base URL prüfen.']
    ];
    const v = variants[toastDemoIndex++ % variants.length];
    showToast({text: v[1], variant: v[0]});
  }

  function showPortalWarningToast() {
    if (!showEnabled) {
      return;
    }
    const now = Date.now();
    if (now - lastPortalWarningAt < PORTAL_WARNING_COOLDOWN_MS) {
      return;
    }
    lastPortalWarningAt = now;
    showToast({
      text: 'Portal-URL fehlt oder ist ungültig (nur https) -> Zahnrad → „Dieses Board“ öffnen und' +
        ' eintragen.',
      variant: 'warning'
    });
  }

  function isProjectRequestBlocked(projectKey) {
    if (!projectKey) return false;
    const entry = blockedProjectRequests[projectKey];
    if (!entry) return false;
    if (entry.blockedAt && Date.now() - entry.blockedAt > PROJECT_BLOCK_COOLDOWN_MS) {
      delete blockedProjectRequests[projectKey];
      return false;
    }
    return true;
  }

  function blockProjectRequests(projectKey, status) {
    if (!projectKey || blockedProjectRequests[projectKey]) return;
    blockedProjectRequests[projectKey] = {
      status: status || null,
      blockedAt: Date.now()
    };
    showToast({
      text: Number(status) === 401
        ? 'Portal: nicht angemeldet – bitte im Portal einloggen und danach neu laden.'
        : 'Portal-Requests blockiert (Status ' + status + ') – bitte Portal-Base URL prüfen.',
      variant: 'warning'
    });
  }

  function clearProjectRequestBlock(projectKey) {
    if (projectKey) delete blockedProjectRequests[projectKey];
  }

  /******************************************************************
   * Utils
   ******************************************************************/

  function readListSelectionsState() {
    return storageRead(LS_KEY_LIST_SELECTIONS, {});
  }

  function writeListSelectionsState(state) {
    storageWrite(LS_KEY_LIST_SELECTIONS, state);
  }

  function readListSelectionEntry(projectKey) {
    if (!projectKey) return null;
    const state = readListSelectionsState();
    const entry = state[projectKey];
    if (!entry || typeof entry !== 'object') {
      return null;
    }
    const rawInclude =
      entry.include && typeof entry.include === 'object' ? entry.include : {};
    const include = {};
    Object.keys(rawInclude).forEach(function (key) {
      const normalizedKey = normalizeListNameForMatching(key);
      if (normalizedKey && rawInclude[key]) {
        include[normalizedKey] = true;
      }
    });
    return {
      include,
      explicit: Boolean(entry.explicit)
    };
  }

  // Spalten mit rotem Rahmen bei überdurchschnittlicher Verweildauer: {projectKey: {labelKey: true}}
  let ageHighlightProjectKey = null;
  let ageHighlightLookup = {};

  function loadAgeHighlightLookup(projectKey) {
    if (projectKey === ageHighlightProjectKey) return;
    ageHighlightProjectKey = projectKey;
    const state = storageRead(LS_KEY_AGE_HIGHLIGHT_LISTS, {});
    ageHighlightLookup = (state && state[projectKey]) || {};
  }

  function saveAgeHighlightLookup() {
    if (!ageHighlightProjectKey) return;
    const state = storageRead(LS_KEY_AGE_HIGHLIGHT_LISTS, {});
    state[ageHighlightProjectKey] = ageHighlightLookup;
    storageWrite(LS_KEY_AGE_HIGHLIGHT_LISTS, state);
  }

  // „On Hold“-Labels pro Projekt: {projectKey: {labelKey: true}}; ohne Eintrag gilt das Standard-Muster
  const HOLD_LABEL_DEFAULT = /\bon[\s-]?hold\b/;
  let holdProjectKey = null;
  let holdLookup = null;

  function loadHoldLookup(projectKey) {
    if (projectKey === holdProjectKey) return;
    holdProjectKey = projectKey;
    const state = storageRead(LS_KEY_HOLD_LABELS, {});
    holdLookup = (state && state[projectKey]) || null;
  }

  function saveHoldLookup() {
    if (!holdProjectKey) return;
    const state = storageRead(LS_KEY_HOLD_LABELS, {});
    state[holdProjectKey] = holdLookup;
    storageWrite(LS_KEY_HOLD_LABELS, state);
  }

  function isHoldLabelKey(key) {
    return holdLookup ? Boolean(holdLookup[key]) : HOLD_LABEL_DEFAULT.test(key);
  }

  // Karte ausgrauen, wenn sie ein On-Hold-Label trägt (Aus-Schalter oder kein Treffer: Markierung weg)
  function applyHoldDimming(cardElem) {
    const hold = isFeatureOn('onHold') && Array.prototype.some.call(cardElem.querySelectorAll(SEL.cardLabel), function (label) {
      return isHoldLabelKey(normalizeLabelNameForMatching(label.textContent));
    });
    if (hold) cardElem.setAttribute('data-ambient-hold', '1');
    else cardElem.removeAttribute('data-ambient-hold');
  }

  function writeListSelectionEntry(projectKey, includeLookup, explicit) {
    if (!projectKey) return;
    const state = readListSelectionsState();
    state[projectKey] = {
      include: includeLookup && typeof includeLookup === 'object' ? includeLookup : {},
      explicit: Boolean(explicit)
    };
    writeListSelectionsState(state);
  }

  function readReleaseInfoFromStorage() {
    const parsed = storageRead(LS_KEY_RELEASE_INFO, null);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const timestamp = Number(parsed.checkedAt);
    if (isNaN(timestamp)) {
      return null;
    }
    return {
      version: String(parsed.version || ''),
      checkedAt: timestamp,
      notes: typeof parsed.notes === 'string' ? parsed.notes : undefined
    };
  }

  function writeReleaseInfoToStorage(info) {
    if (!info || !info.version) {
      storageRemove(LS_KEY_RELEASE_INFO);
      return;
    }
    storageWrite(LS_KEY_RELEASE_INFO, info);
  }

  function getCachedReleaseInfo() {
    if (latestReleaseInfo !== null) {
      return latestReleaseInfo;
    }
    latestReleaseInfo = readReleaseInfoFromStorage();
    return latestReleaseInfo;
  }

  // CalVer „2026.10.3" → [2026, 10, 3]; nicht-numerische Segmente zählen als 0
  function parseVersionSegments(value) {
    return String(value || '').split('.').map(function (segment) {
      return parseInt(segment, 10) || 0;
    });
  }

  function isRemoteVersionGreater(remoteVersion, currentVersion) {
    log('Comparing versions: remote=', remoteVersion, 'current=', currentVersion);
    if (!remoteVersion) {
      return false;
    }
    const remoteParts = parseVersionSegments(remoteVersion);
    const currentParts = parseVersionSegments(currentVersion);
    const length = Math.max(remoteParts.length, currentParts.length);
    for (let i = 0; i < length; i += 1) {
      const remoteValue = remoteParts[i] || 0;
      const currentValue = currentParts[i] || 0;
      if (remoteValue > currentValue) {
        return true;
      }
      if (remoteValue < currentValue) {
        return false;
      }
    }
    return false;
  }

  let gearButtonElement = null;

  // Die roten Punkte am Zahnrad sind aria-hidden → Zustand zusätzlich im Label ansagen
  function updateGearLabel() {
    if (!gearButtonElement) return;
    const parts = ['Progress-Einstellungen'];
    if (releaseNotificationElements.badge && releaseNotificationElements.badge.style.display !== 'none') {
      parts.push('Update verfügbar');
    }
    if (rateLimitNotificationElements.badge && rateLimitNotificationElements.badge.style.display !== 'none') {
      parts.push('Rate-Limit-Warnung');
    }
    gearButtonElement.setAttribute('aria-label', parts[0] + (parts.length > 1 ? ' (' + parts.slice(1).join(', ') + ')' : ''));
  }

  function updateReleaseNotificationUI(info) {
    const elements = releaseNotificationElements;
    if (!elements.badge || !elements.messageRow || !elements.messageText) {
      return;
    }
    const hasRemoteUpdate =
      info &&
      typeof info.version === 'string' &&
      isRemoteVersionGreater(info.version, SCRIPT_VERSION);
    log('Release UI update: cachedVersion=', info && info.version ? info.version : '(none)', 'remoteNewer=', hasRemoteUpdate);
    if (hasRemoteUpdate) {
      elements.badge.style.display = 'block';
      elements.messageRow.style.display = 'flex';
      elements.messageText.textContent = '⚠️ Update verfügbar: ' + info.version;
      elements.messageNotes.textContent = info.notes || '';
      elements.messageNotes.style.display = info.notes ? 'block' : 'none';
    } else {
      elements.badge.style.display = 'none';
      elements.messageRow.style.display = 'none';
    }
    updateGearLabel();
  }

  function readRateLimitWarningFromStorage() {
    const parsed = storageRead(LS_KEY_RATE_LIMIT_WARNING, null);
    if (!parsed || typeof parsed !== 'object' || !parsed.active) {
      return null;
    }
    return {
      active: true,
      triggeredAt: Number(parsed.triggeredAt) || null,
      listCount: Number(parsed.listCount) || null
    };
  }

  function writeRateLimitWarningToStorage(state) {
    if (!state || !state.active) {
      storageRemove(LS_KEY_RATE_LIMIT_WARNING);
      return;
    }
    storageWrite(LS_KEY_RATE_LIMIT_WARNING, state);
  }

  function getCachedRateLimitWarning() {
    if (rateLimitWarningActive !== null) {
      return rateLimitWarningActive;
    }
    rateLimitWarningActive = readRateLimitWarningFromStorage();
    return rateLimitWarningActive;
  }

  function setRateLimitWarning(active, listCount) {
    const state = active ? { active: true, triggeredAt: Date.now(), listCount: listCount || null } : null;
    rateLimitWarningActive = state;
    writeRateLimitWarningToStorage(state);
    updateRateLimitWarningUI(state);
  }

  function updateRateLimitWarningUI(state) {
    const elements = rateLimitNotificationElements;
    if (!elements.badge || !elements.messageRow || !elements.messageText) {
      return;
    }
    const isActive = Boolean(state && state.active);
    if (isActive) {
      elements.badge.style.display = 'block';
      elements.messageRow.style.display = 'flex';
      elements.messageText.textContent =
        '⚠️ Rate-Limit erreicht (mehr als ' +
        MAX_NEW_FETCHES_PER_SCAN +
        ' Tickets gleichzeitig) – bitte Anzahl ausgewählter Board-Spalten reduzieren, damit alle Tickets zuverlässig geladen werden.';
    } else {
      elements.badge.style.display = 'none';
      elements.messageRow.style.display = 'none';
    }
    updateGearLabel();
  }

  function fetchLatestReleaseInfo() {
    try {
      GM_xmlhttpRequest({
        method: 'GET',
        url: RAW_SCRIPT_URL,
        timeout: 30 * 1000,
        onload: function (response) {
          if (response.status !== 200) {
            warn('Release-Check meldet HTTP ' + response.status);
            return;
          }
          const versionMatch = response.responseText.match(/\/\/\s*@version\s+(\S+)/);
          if (!versionMatch || versionMatch.length < 2) {
            warn('Release-Check konnte Version nicht finden');
            return;
          }
          latestReleaseInfo = {version: versionMatch[1], checkedAt: Date.now()};
          log('Release-Check: remote version', latestReleaseInfo.version);
          writeReleaseInfoToStorage(latestReleaseInfo);
          updateReleaseNotificationUI(latestReleaseInfo);
          if (isRemoteVersionGreater(latestReleaseInfo.version, SCRIPT_VERSION)) {
            fetchChangelogNotes(latestReleaseInfo);
          }
        },
        onerror: function () {
          warn('Release-Check konnte nicht ausgeführt werden (Netzwerkfehler).');
        }
      });
    } catch (e) {
      warn('Release-Check konnte nicht gestartet werden', e);
    }
  }

  // CHANGELOG.md → [{version, items: [Text]}], neueste zuerst; Aufzählungspunkte samt eingerückter Folgezeilen
  function parseChangelog(text) {
    const releases = [];
    String(text || '').split('\n').forEach(function (line) {
      const head = /^##\s+(\S.*?)\s*$/.exec(line);
      if (head) {
        releases.push({version: head[1], items: []});
        return;
      }
      const current = releases[releases.length - 1];
      if (!current) return;
      const bullet = /^[-*]\s+(.*)$/.exec(line);
      if (bullet) current.items.push(bullet[1]);
      else if (/^\s+\S/.test(line) && current.items.length) current.items[current.items.length - 1] += ' ' + line.trim();
    });
    return releases.filter(function (r) { return r.items.length; });
  }

  // Update-Hinweis: wenige Einträge, jeder an einer Wortgrenze mit „…“ gekürzt; der Rest steht unter „Was ist neu“
  function summarizeChangelogNotes(items, maxItems, maxLen) {
    const clean = function (text) { return String(text).replace(/[`*]/g, '').replace(/\s+/g, ' ').trim(); };
    const lines = (items || []).slice(0, maxItems).map(function (item) {
      const text = clean(item);
      if (text.length <= maxLen) return '• ' + text;
      const cut = text.slice(0, maxLen);
      return '• ' + cut.slice(0, Math.max(cut.lastIndexOf(' '), maxLen / 2)).replace(/[\s,;:.\-–]+$/, '') + '…';
    });
    const more = (items || []).length - lines.length;
    if (more > 0) lines.push('+ ' + more + ' weitere unter Zahnrad → Global → „Was ist neu“');
    return lines.join('\n');
  }

  let changelogPromise = null; // einmal je Seitenladung

  function loadChangelog() {
    if (!changelogPromise) {
      changelogPromise = new Promise(function (resolve, reject) {
        GM_xmlhttpRequest({
          method: 'GET',
          url: RAW_SCRIPT_URL.replace(/[^/]+$/, 'CHANGELOG.md'),
          timeout: 30 * 1000,
          onload: function (response) {
            if (response.status === 200) resolve(parseChangelog(response.responseText));
            else reject(new Error('HTTP ' + response.status));
          },
          onerror: function () { reject(new Error('Netzwerkfehler')); },
          ontimeout: function () { reject(new Error('Zeitüberschreitung')); }
        });
      });
      changelogPromise.catch(function () { changelogPromise = null; }); // nächster Versuch beim nächsten Öffnen
    }
    return changelogPromise;
  }

  // Update-Hinweis: oberster Abschnitt aus CHANGELOG.md (gleiche Raw-Domain wie das Script)
  function fetchChangelogNotes(info) {
    GM_xmlhttpRequest({
      method: 'GET',
      url: RAW_SCRIPT_URL.replace(/[^/]+$/, 'CHANGELOG.md'),
      timeout: 30 * 1000,
      onload: function (response) {
        if (response.status !== 200) return;
        const top = parseChangelog(response.responseText)[0];
        if (!top) return;
        info.notes = summarizeChangelogNotes(top.items, 4, 140);
        writeReleaseInfoToStorage(info);
        updateReleaseNotificationUI(info);
      },
      onerror: function () {
        warn('Changelog konnte nicht geladen werden.');
      }
    });
  }

  function scheduleReleaseCheck() {
    const cached = getCachedReleaseInfo();
    if (cached) {
      updateReleaseNotificationUI(cached);
      log('Release check: using cached version', cached.version, 'lastChecked=', cached.checkedAt);
      // Notizen fehlen, wenn der letzte Check lief, als die installierte Version noch nicht älter war
      if (!cached.notes && isRemoteVersionGreater(cached.version, SCRIPT_VERSION)) {
        fetchChangelogNotes(cached);
      }
    }
    if (cached && Date.now() - cached.checkedAt < RELEASE_CHECK_INTERVAL_MS) {
      return;
    }
    fetchLatestReleaseInfo();
  }

  function getLastRefreshStorageKey() {
    return LS_KEY_LAST_REFRESH + ':' + getCurrentBoardIdentifier();
  }

  function readLastRefreshTimestamp() {
    const value = storageRead(getLastRefreshStorageKey(), null);
    return typeof value === 'number' ? value : null;
  }

  function writeLastRefreshTimestamp(value) {
    if (value === null || value === undefined) {
      storageRemove(getLastRefreshStorageKey());
    } else {
      storageWrite(getLastRefreshStorageKey(), value);
    }
    updateLastRefreshLabel();
  }

  function updateLastRefreshLabel() {
    if (!lastRefreshLabelElement) {
      return;
    }
    const timestamp = readLastRefreshTimestamp();
    lastRefreshLabelElement.textContent = timestamp
      ? 'Daten geladen: ' + formatRefreshTimestamp(timestamp)
      : 'Daten geladen: -';
  }

  function formatRefreshTimestamp(value) {
    if (!value) {
      return '–';
    }
    try {
      const date = new Date(value);
      return date.toLocaleString('de-DE', {
        hour12: false
      });
    } catch (e) {
      return '–';
    }
  }

  let lastRefreshMarkAt = 0;

  // Höchstens alle paar Sekunden schreiben – bei vielen Karten kommen sonst dutzende Writes pro Scan
  function markPortalRefreshTimestamp() {
    const now = Date.now();
    if (now - lastRefreshMarkAt < REFRESH_MARK_THROTTLE_MS) return;
    lastRefreshMarkAt = now;
    writeLastRefreshTimestamp(now);
  }

  function readProjectConfigsState() {
    return storageRead(LS_KEY_PROJECT_CONFIG, {});
  }

  function writeProjectConfigsState(state) {
    storageWrite(LS_KEY_PROJECT_CONFIG, state);
  }

  function readProjectConfigEntry(projectKey) {
    if (!projectKey) return null;
    const state = readProjectConfigsState();
    const entry = state[projectKey];
    if (!entry || typeof entry !== 'object') {
      return null;
    }
    return Object.assign({}, entry);
  }

  function writeProjectConfigEntry(projectKey, data) {
    if (!projectKey) return;
    const state = readProjectConfigsState();
    state[projectKey] = Object.assign({}, state[projectKey] || {}, data || {});
    writeProjectConfigsState(state);
  }

  function readProgressCacheState() {
    return storageRead(LS_KEY_PROGRESS_CACHE, null);
  }

  function isCacheEntryFresh(entry) {
    const timestamp = Number(entry && entry.timestamp);
    if (!timestamp) return false;
    return Date.now() - timestamp <= (Number(entry.ttl) || PROGRESS_CACHE_TTL_MS);
  }

  function isCacheEntryAlive(entry) {
    if (isCacheEntryFresh(entry)) return true;
    const timestamp = Number(entry && entry.timestamp);
    return Boolean(timestamp) && Date.now() - timestamp <= STALE_MAX_MS;
  }

  // merge: Einträge anderer Tabs übernehmen (neuere gewinnen), statt sie zu überschreiben
  function writeProgressCacheState(state, merge) {
    const snapshot = {};
    const stored = merge ? readProgressCacheState() : null;
    if (stored) {
      Object.keys(stored).forEach(function (key) {
        if (isCacheEntryAlive(stored[key]) && stored[key].data) {
          snapshot[key] = stored[key];
        }
      });
    }
    for (const key in state) {
      if (!Object.prototype.hasOwnProperty.call(state, key)) continue;
      const entry = state[key];
      if (!entry || typeof entry !== 'object') continue;
      const timestamp = Number(entry.timestamp);
      if (!timestamp || !entry.data) continue;
      if (snapshot[key] && Number(snapshot[key].timestamp) > timestamp) continue;
      snapshot[key] = {
        timestamp,
        ttl: entry.ttl || undefined,
        data: entry.data
      };
    }
    storageWrite(LS_KEY_PROGRESS_CACHE, snapshot);
  }

  // Persistierung bündeln: ein Write pro ~0,5 s statt einem pro Karte
  function scheduleProgressCachePersist() {
    if (progressCacheFlushTimer) return;
    progressCacheFlushTimer = setTimeout(flushProgressCache, 500);
  }

  function flushProgressCache() {
    if (progressCacheFlushTimer) {
      clearTimeout(progressCacheFlushTimer);
      progressCacheFlushTimer = null;
    }
    writeProgressCacheState(progressCache, true);
  }

  function readLastBoardIdentifierFromStorage() {
    const value = storageRead(LS_KEY_LAST_BOARD_ID, null);
    return value === null ? null : String(value);
  }

  function writeLastBoardIdentifierToStorage(value) {
    storageWrite(LS_KEY_LAST_BOARD_ID, value);
  }

  function getBoardIdentifierFromPath() {
    const match = window.location.pathname.match(/\/-\/boards\/([^/?]+)/);
    if (match && match[1]) {
      return match[1];
    }
    return null;
  }

  function isBoardView() {
    return window.location.pathname.indexOf('/-/boards') !== -1;
  }

  function isIssueDetailView() {
    return window.location.pathname.indexOf('/-/issues') !== -1;
  }

  // läuft pro Cache-Key jeder Karte: localStorage nur bei Wechsel anfassen
  let lastBoardIdentifier;
  function getCurrentBoardIdentifier() {
    if (lastBoardIdentifier === undefined) {
      lastBoardIdentifier = readLastBoardIdentifierFromStorage();
    }
    const fromPath = getBoardIdentifierFromPath();
    if (fromPath && fromPath !== lastBoardIdentifier) {
      lastBoardIdentifier = fromPath;
      writeLastBoardIdentifierToStorage(fromPath);
    }
    return lastBoardIdentifier || 'default';
  }

  function buildProgressCacheKey(projectSettings, issueIid, cacheKeySuffix) {
    if (!projectSettings || !issueIid) {
      return null;
    }
    const projectIdentifier = projectSettings.projectKey || projectSettings.projectPath;
    if (!projectIdentifier) {
      return null;
    }
    const boardId = getCurrentBoardIdentifier();
    const normalizedBoardId = boardId ? boardId : 'default';
    const suffix = cacheKeySuffix ? '|' + cacheKeySuffix : '';
    return 'board:' + normalizedBoardId + '|' + projectIdentifier + suffix + ':' + String(issueIid);
  }

  function hydrateProgressCacheFromStorage() {
    const stored = readProgressCacheState();
    if (!stored) return;
    let dropped = false;
    for (const key in stored) {
      if (!Object.prototype.hasOwnProperty.call(stored, key)) continue;
      const entry = stored[key];
      if (!entry || typeof entry !== 'object') continue;
      if (!isCacheEntryAlive(entry)) {
        dropped = true;
        continue;
      }
      progressCache[key] = {
        data: entry.data,
        timestamp: Number(entry.timestamp),
        ttl: entry.ttl
      };
    }
    if (dropped) {
      scheduleProgressCachePersist();
    }
  }

  function log(...args) {
    if (!debugEnabled) return;
    console.log(LOG_PREFIX, ...args);
  }

  function warn(...args) {
    if (!debugEnabled) return;
    console.warn(LOG_PREFIX, ...args);
  }

  function error(...args) {
    console.error(LOG_PREFIX, ...args);
  }

  function applyStyles(element, styles) {
    if (!element || !styles) return;
    for (const key in styles) {
      if (Object.prototype.hasOwnProperty.call(styles, key)) {
        element.style[key] = styles[key];
      }
    }
  }

  function createTextSpan(text, styles) {
    const span = document.createElement('span');
    span.textContent = text;
    applyStyles(span, styles);
    return span;
  }

  const BAR_COLORS = {
    spent: '#6FBF73',
    spentHover: '#57A55D',
    neutral: '#D9D4C7',
    bookedFallback: '#9db8e0',
    over: '#dc3545'
  };
  const WARN_PCT = 80; // Balken wird gelb, sobald so viel Prozent der Stunden verbraucht sind
  const WARN_COLORS = {spent: '#eab308', spentHover: '#ca8a04'};
  const EXTRA_BAR_COLORS = [
    {spent: '#a855f7', spentHover: '#9333ea'},
    {spent: '#14b8a6', spentHover: '#0d9488'},
    {spent: '#ec4899', spentHover: '#db2777'}
  ];
  
  // Text-Alternative für Screenreader und Tooltip (Farben allein tragen keine Information)
  function describeBar(barOuter, label) {
    barOuter.classList.add('ambient-progress-bar');
    barOuter.setAttribute('role', 'img');
    barOuter.setAttribute('aria-label', 'Portal-Stunden: ' + label);
    barOuter.title = label;
  }

  // Statische Optik in .ambient-bar* im Stylesheet; inline nur Breiten, Farben und Overrides aus customStyles
  function createProgressBarElements(progressData, customStyles) {
    if (!progressData) return null;
    const styles = customStyles || {};
    const colors = Object.assign({}, BAR_COLORS, styles.colors);
    const animate = Boolean(styles.animate);

    const barOuter = document.createElement('div');
    barOuter.className = 'ambient-bar';
    applyStyles(barOuter, styles.bar);

    const textLayer = document.createElement('div');
    textLayer.className = 'ambient-bar-text' + (animate ? ' ambient-bar-animate' : '');
    applyStyles(textLayer, styles.textLayer);

    // „Füllt sich auf": CSS-Animation von 0 (grow) bzw. 100 % (shrink) auf die gesetzte Breite
    const addFill = function (width, color, animation) {
      const fill = document.createElement('div');
      fill.className = 'ambient-bar-fill' + (animate ? ' ambient-bar-' + animation : '');
      applyStyles(fill, {width: width + '%', background: color});
      barOuter.appendChild(fill);
      return fill;
    };
    const appendCenterText = function (text) {
      textLayer.style.justifyContent = 'center';
      textLayer.appendChild(createTextSpan(text, Object.assign({fontWeight: '600'}, styles.centerLabel)));
    };

    let ariaLabel = '';
    if (progressData.notFound) {
      addFill(100, colors.neutral, 'grow');
      appendCenterText(t('Nicht gefunden'));
      ariaLabel = t('Portal: nicht gefunden');
    } else if (progressData.booked && !progressData.spent && !progressData.remaining && !progressData.over) {
      const bookedLabel = progressData.bookedLabel || 'Booked Hours';
      const bookedText = bookedLabel + ': ' + progressData.booked;
      addFill(100, colors.bookedFallback || colors.neutral, 'grow');
      appendCenterText(bookedText);
      // schmale Balken: „Geb.: 3.5h" statt „Gebuchte Stunden: 3.5h"
      const bookedSpan = textLayer.lastChild;
      bookedSpan.textContent = '';
      [['ambient-label-full', bookedLabel], ['ambient-label-short', bookedLabel === 'Gebuchte Stunden' ? 'Geb.' : 'Booked']].forEach(function (part) {
        const label = document.createElement('span');
        label.className = part[0];
        label.textContent = part[1];
        bookedSpan.appendChild(label);
      });
      bookedSpan.appendChild(document.createTextNode(': ' + progressData.booked));
      ariaLabel = bookedText;
    } else if (progressData.over) {
      addFill(100, colors.over, 'grow');
      let centerText = '\u26A0\uFE0F Over: ' + progressData.over; // Symbol, damit „über Budget" nicht nur über die Farbe erkennbar ist
      if (progressData.booked) {
        const bookedHours = extractHourNumber(progressData.booked);
        const overHours = extractHourNumber(progressData.over);
        const diffText = bookedHours !== null && overHours !== null ? formatBookedHoursDisplay(bookedHours - overHours) : null;
        centerText += ' (' + progressData.booked + (diffText ? '/' + diffText : '') + ')';
      }
      appendCenterText(centerText);
      ariaLabel = centerText;
    } else {
      const spentNum = extractHourNumber(progressData.spent);
      const remainingNum = extractHourNumber(progressData.remaining);
      const total = spentNum !== null && remainingNum !== null ? spentNum + remainingNum : null;

      const showSpentBar = spentNum !== null && spentNum > 0;
      let spentWidth = 0;
      let remainingWidth = 100;
      if (showSpentBar && total > 0) {
        spentWidth = Math.max(5, Math.min(95, (spentNum / total) * 100));
        remainingWidth = Math.max(5, 100 - spentWidth);
      }

      // Warnschwelle – Farbe allein trägt keine Information, deshalb steht der Prozentwert im Label
      const usedPct = total > 0 && spentNum !== null ? Math.round((spentNum / total) * 100) : null;
      const warnActive = Boolean(styles.warnPct) && usedPct !== null && usedPct >= styles.warnPct;

      if (showSpentBar) {
        const spentBar = addFill(spentWidth, warnActive ? WARN_COLORS.spent : colors.spent, 'grow');
        spentBar.classList.add('ambient-bar-spent');
        spentBar.style.setProperty('--ambient-hover', warnActive ? WARN_COLORS.spentHover : colors.spentHover);
      }
      // schrumpft, während die Bar sich füllt
      addFill(remainingWidth, colors.neutral, showSpentBar ? 'shrink' : '');

      const labelStyle = {fontWeight: '500'};
      textLayer.appendChild(createTextSpan(progressData.spent || '—', Object.assign({}, labelStyle, styles.spentLabel)));
      textLayer.appendChild(createTextSpan(progressData.remaining || '—', Object.assign({}, labelStyle, styles.remainingLabel)));
      ariaLabel = 'Gebucht ' + (progressData.spent || '—') + ', verbleibend ' + (progressData.remaining || '—');
      if (warnActive) ariaLabel += ' – ' + usedPct + ' % verbraucht (Schwelle ' + styles.warnPct + ' %)';
    }

    barOuter.appendChild(textLayer);
    const costInfo = progressData.costInfo;
    describeBar(barOuter, ariaLabel + (isFeatureOn('costTooltip') ? costTooltipSuffix(costInfo, costInfo && costInfo.sp) : ''));
    if (costInfo && costInfo.breakEvenHours !== null && isFeatureOn('costMarker')) {
      const scale = extractHourNumber(progressData.spent) + extractHourNumber(progressData.remaining); // Skala nur mit Stundenbudget
      if (costInfo.hours > costInfo.breakEvenHours) barOuter.classList.add('ambient-bar-lossy');
      if (costInfo.timeLimit && !(scale > 0)) { // Zeitabrechnung ohne Stundenbudget im Portal: Füllstand gegen das Limit über dem Balken
        const tl = costInfo.timeLimit;
        const fill = document.createElement('div');
        fill.className = 'ambient-limit-fill ' + tl.tone;
        fill.style.width = Math.min(100, tl.hours / tl.limit * 100) + '%';
        barOuter.insertBefore(fill, textLayer);
        const warnMark = document.createElement('div');
        warnMark.className = 'ambient-limit-warn';
        warnMark.style.left = Math.min(100, tl.warn / tl.limit * 100) + '%';
        barOuter.appendChild(warnMark);
      }
      if (scale > 0) { // jenseits der Skala (Break-even später als das Stundenbudget): gestrichelt am rechten Rand
        const marker = document.createElement('div');
        const beyond = costInfo.breakEvenHours > scale;
        marker.className = 'ambient-be-marker' + (beyond ? ' is-beyond' : '');
        if (!beyond) marker.style.left = (costInfo.breakEvenHours / scale * 100) + '%';
        barOuter.appendChild(marker);
      }
    }
    return barOuter;
  }

  function getThemeAwareBarStyles(options) {
    var opts = options || {};
    var isDark = isGitLabDarkModeActive();
    var barBackground = isDark ? 'var(--gl-background-color-default, #18171d)' : 'var(--gl-background-color-subtle, #E5EAF0)';
    var textColor = getContrastTextColor(BAR_COLORS.neutral);

    var barStyle = {background: barBackground};
    if (opts.barOverrides) {
      Object.assign(barStyle, opts.barOverrides);
    }

    var labelBase = {color: textColor, fontWeight: '500'};
    var centerBase = {color: textColor, fontWeight: '600', margin: '0 auto'};

    if (opts.fontSize) {
      labelBase.fontSize = opts.fontSize;
      centerBase.fontSize = opts.fontSize;
    }

    return {
      barBackground: barBackground,
      textColor: textColor,
      styles: {
        warnPct: WARN_PCT, // für alle Balken (Karte, Ticket, MR) gleich
        bar: barStyle,
        textLayer: {color: textColor},
        spentLabel: Object.assign({}, labelBase),
        remainingLabel: Object.assign({}, labelBase),
        centerLabel: Object.assign({}, centerBase)
      }
    };
  }

  // GitLab-eigene Button-Klassen (wie Zahnrad/Plus im Spalten-Header). position + z-index bleiben nötig, weil GitLab
  // einen unsichtbaren Link über die ganze Karte legt (a.board-card-button).
  function createProgressIconButton(html, title, ariaLabel, url, overrides) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = html;
    button.title = title;
    button.setAttribute('aria-label', ariaLabel);
    button.className = 'ambient-btn btn gl-button btn-default btn-icon btn-sm js-no-trigger ambient-icon-btn';
    applyStyles(button, overrides);
    button.addEventListener(
      'click',
      function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        openExternal(url);
      },
      true
    );
    return button;
  }

  // featureKey: welcher Schalter die Buttons hier steuert (Karte, Ticket oder MR)
  function createPortalLinkButton(url, overrides, featureKey) {
    if (!url || !isFeatureOn(featureKey || 'portalButtons')) return null;
    return createProgressIconButton(EXTERNAL_LINK_ICON_SVG, t('Im Portal öffnen'), 'Ticket im Portal öffnen', url, overrides);
  }

  function createTimesheetButton(url, overrides, featureKey) {
    if (!url || !isFeatureOn(featureKey || 'portalButtons')) return null;
    return createProgressIconButton(TIMESHEET_ICON_SVG, t('Timesheet erstellen'), 'Timesheet im Portal erstellen', url, overrides);
  }

  // Zeile „Timesheet-Button | Balken | Portal-Button" (Karte, Ticket, MR); Optik je Ort über className
  // Pille neben dem Balken: mit Erlös Marge bzw. „Kosten / Erlös“ (Ampel), ohne Erlös (keine SP oder kein SP-Preis) nur die Kosten
  function createMarginPill(info) {
    if (!info) return null;
    const pill = createTextSpan('');
    if (info.timeLimit) { // Zeitabrechnung: gebuchte Stunden / maximale Stunden für die SP
      const tl = info.timeLimit;
      if (tl.redundant) return null; // der Balken zeigt dasselbe, Details stehen im Tooltip
      pill.textContent = formatHours(tl.hours) + ' / ' + formatHours(tl.limit) + ' h';
      pill.className = 'ambient-margin-pill ' + tl.tone;
      pill.title = 'Gebucht ' + formatHours(tl.hours) + ' h von maximal ' + formatHours(tl.limit) + ' h für ' + info.sp + ' SP (Warnung ab ' + formatHours(tl.warn) + ' h, ' +
        (tl.fromPortal ? 'Limits aus dem Portal' : 'Standard ' + formatHours(tl.limit / info.sp) + ' h pro SP') + '). Kosten ' + formatEuro(info.cost);
      return pill;
    }
    if (info.margin === null) {
      pill.textContent = formatEuro(info.cost);
      pill.className = 'ambient-margin-pill';
      pill.title = 'Kosten ' + formatEuro(info.cost) + ' (kein Erlös: keine SP im Titel oder kein SP-Preis)';
      return pill;
    }
    pill.textContent = info.split ? formatEuro(info.cost) + ' / ' + formatEuro(info.revenue) : formatSignedEuro(info.margin);
    pill.className = 'ambient-margin-pill ' + costTone(info.cost, info.revenue);
    pill.title = marginLabel(info.mode) + ' ' + formatSignedEuro(info.margin) + ': ' + (info.factor > 1 ? 'Grenze ' : 'Erlös ') + formatEuro(info.revenue) + ' − Kosten ' + formatEuro(info.cost) + (info.factor > 1 ? '\n\nGrenze = Erlös ' + formatEuro(info.fullRevenue) + ' ÷ Overhead-Faktor ' + info.factor.toLocaleString('de-DE') + '.\nTickets machen nur einen Teil der Projektkosten aus (PO, SCRUM, Meetings kommen dazu): Voll-€/SP ist ' + info.factor.toLocaleString('de-DE') + '× so hoch wie Ticket-€/SP.' : '');
    return pill;
  }

  function buildProgressRow(className, progressData, barStyles, portalUrl, timesheetUrl, buttonsFeature) {
    const row = document.createElement('div');
    row.className = className;
    [
      createTimesheetButton(timesheetUrl, null, buttonsFeature),
      createProgressBarElements(progressData, barStyles),
      isFeatureOn('costPill') ? createMarginPill(progressData.costInfo) : null,
      createPortalLinkButton(portalUrl, null, buttonsFeature)
    ].forEach(function (el) {
      if (el) row.appendChild(el);
    });
    return row;
  }

  function getProgressCacheEntry(cacheKey) {
    const entry = progressCache[cacheKey];
    if (!entry) return null;
    if (!isCacheEntryFresh(entry)) {
      if (!isCacheEntryAlive(entry)) {
        delete progressCache[cacheKey]; // beim nächsten Persistieren verschwindet der Eintrag auch aus dem Storage
      }
      return null;
    }
    if (entry.data && !entry.data.notFound && entry.data.hoursByEmployee === undefined) return null; // Cache aus einer Version vor den Kosten: einmal neu laden
    return entry.data;
  }

  // Abgelaufener, aber noch behaltener Wert (bis STALE_MAX_MS); „keine Buchungen" zählt nicht
  function getStaleProgressEntry(cacheKey) {
    const entry = progressCache[cacheKey];
    if (!entry || !entry.data || entry.data.notFound || isCacheEntryFresh(entry) || !isCacheEntryAlive(entry)) return null;
    return entry.data;
  }

  function getProgressCacheTimestamp(cacheKey) {
    const entry = progressCache[cacheKey];
    return entry ? Number(entry.timestamp) || 0 : 0;
  }

  function findProgressCacheEntryForIssue(projectSettings, issueIid) {
    if (!projectSettings || !issueIid) return null;
    const projectIdentifier = projectSettings.projectKey || projectSettings.projectPath;
    if (!projectIdentifier) return null;

    const primaryKey = buildProgressCacheKey(projectSettings, issueIid);
    if (primaryKey) {
      const primaryCached = getProgressCacheEntry(primaryKey);
      if (primaryCached && !primaryCached.notFound) {
        return primaryCached;
      }
    }

    const suffix = '|' + projectIdentifier + ':' + String(issueIid);
    for (const key in progressCache) {
      if (!Object.prototype.hasOwnProperty.call(progressCache, key)) continue;
      if (!key.endsWith(suffix)) continue;
      const candidate = getProgressCacheEntry(key);
      if (candidate && !candidate.notFound) {
        log('Detail-Cache-Fallback nutzt Board-Cache', key, 'für Issue', issueIid);
        return candidate;
      }
    }

    return null;
  }

  function setProgressCacheEntry(cacheKey, data, ttl) {
    progressCache[cacheKey] = {
      data,
      timestamp: Date.now(),
      ttl: ttl || undefined
    };
    scheduleProgressCachePersist();
    scheduleMilestoneChipRefresh();
  }

  // Leert nur die Einträge des aktuellen Boards – andere Boards behalten ihren Cache
  function clearProgressCache() {
    const boardPrefix = 'board:' + getCurrentBoardIdentifier() + '|';
    Object.keys(progressCache).forEach(function (key) {
      if (key.startsWith(boardPrefix)) {
        delete progressCache[key];
      }
    });
    writeProgressCacheState(progressCache, false);
    writeLastRefreshTimestamp(null);
  }

  // /company/some-project/-/boards → "company/some-project"
  function getGitLabProjectPathFromLocation() {
    const path = window.location.pathname;
    const parts = path.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const cutoff = parts.indexOf('-');
    const relevantSegments = cutoff === -1 ? parts : parts.slice(0, cutoff);
    if (relevantSegments.length < 2) {
      return null;
    }
    return relevantSegments.join('/');
  }

  function isMergeRequestPage() {
    return /\/merge_requests\//.test(window.location.pathname);
  }

  function getProjectSettings() {
    const projectPath = getGitLabProjectPathFromLocation();
    log('Ermittelter projectPath aus URL:', projectPath);
    if (!projectPath) {
      warn('Konnte GitLab-Projektpfad nicht bestimmen.');
      return null;
    }
    const projectKey = window.location.hostname + '|' + projectPath;
    const storedSelection = readListSelectionEntry(projectKey);
    const storedProjectConfig = readProjectConfigEntry(projectKey);
    if (!storedProjectConfig) log('Noch keine gespeicherte Konfiguration für Projektpfad:', projectPath);
    const initialLookup = storedSelection ? storedSelection.include : {};
    const listFilterMode = storedSelection && storedSelection.explicit ? 'explicit' : 'auto';
    const projectId = (storedProjectConfig && storedProjectConfig.projectId) || null;
    const portalBaseUrl = (storedProjectConfig && storedProjectConfig.portalBaseUrl) || null;

    return {
      projectPath,
      projectKey,
      projectId,
      extraProjectIds: extraProjectIdsFromConfig(storedProjectConfig),
      allowedListLookup: initialLookup,
      listFilterMode,
      portalBaseUrl,
      ticketActions: (storedProjectConfig && storedProjectConfig.ticketActions) || '',
      estimateEnabled: !storedProjectConfig || storedProjectConfig.estimateEnabled !== false,
      portalWarning: !storedProjectConfig || storedProjectConfig.portalWarning !== false,
      closedDays: clampClosedDays(storedProjectConfig && storedProjectConfig.closedDays),
      doneLabels: parseDoneLabels(storedProjectConfig && storedProjectConfig.doneLabels),
      poReviewWeight: clampPercent(storedProjectConfig && storedProjectConfig.poReviewWeight), // Anteil in %, mit dem SP in PO Review in „Voll-€/SP gesamt“ zählen (0 = gar nicht)
      milestoneSp: normalizeMilestoneSp(storedProjectConfig && storedProjectConfig.milestoneSp),
      milestoneSpFilterOnly: Boolean(storedProjectConfig && storedProjectConfig.milestoneSpFilterOnly),
      costMode: storedProjectConfig && storedProjectConfig.costMode === 'internal' ? 'internal' : 'external', // Standard extern: Kosten pro SP gegen den Verkaufspreis
      costShow: Boolean(storedProjectConfig && storedProjectConfig.costShow),
      financePeriod: (storedProjectConfig && storedProjectConfig.financePeriod) || 'all', // 'all' | 'current' | 'YYYY-MM' | 'last:N' | 'year' | 'custom'
      timeLimits: Boolean(storedProjectConfig && storedProjectConfig.timeLimits), // Zeitabrechnung: Stunden gegen das SP-Limit
      hoursPerSp: storedProjectConfig && Number(storedProjectConfig.hoursPerSp) > 0 ? Number(storedProjectConfig.hoursPerSp) : DEFAULT_HOURS_PER_SP,
      escalationLimits: Array.isArray(storedProjectConfig && storedProjectConfig.escalationLimits) ? storedProjectConfig.escalationLimits : [],
      financeFrom: (storedProjectConfig && storedProjectConfig.financeFrom) || '', // Eigene Spanne: erster/letzter Monat 'YYYY-MM'
      financeTo: (storedProjectConfig && storedProjectConfig.financeTo) || '',
      financeCompare: storedProjectConfig && storedProjectConfig.financeCompare !== undefined ? Number(storedProjectConfig.financeCompare) || 0 : 3,
      costHistoryRoles: Array.isArray(storedProjectConfig && storedProjectConfig.costHistoryRoles) ? storedProjectConfig.costHistoryRoles : [],
      costRoleOverrides: (storedProjectConfig && typeof storedProjectConfig.costRoleOverrides === 'object' && storedProjectConfig.costRoleOverrides) || {},
      projectInternal: Boolean(storedProjectConfig && storedProjectConfig.projectInternal), // Portal-Kategorie „Internal“: kein Verkauf, nur Kosten
      costSplit: Boolean(storedProjectConfig && storedProjectConfig.costSplit), // true: „Kosten / Erlös“ statt Marge als Summe
      spPrice: Number(storedProjectConfig && storedProjectConfig.spPrice) > 0 ? Number(storedProjectConfig.spPrice) : null,
      // Story-Point-basierte Abrechnung: nur dann zählen Erlös, Marge und Break-even; alte Configs mit Preis gelten als „ja“
      spPricing: storedProjectConfig && storedProjectConfig.spPricing !== undefined ? Boolean(storedProjectConfig.spPricing) : Number(storedProjectConfig && storedProjectConfig.spPrice) > 0,
      costPeople: Array.isArray(storedProjectConfig && storedProjectConfig.costPeople) ? storedProjectConfig.costPeople : []
    };
  }

  const GITLAB_BG_SELECTORS = [
    '.top-bar-container',
    '.top-bar-fixed',
    '.gl-app-header',
    '.gl-top-bar',
    'body'
  ];
  const GITLAB_THEME_BG_VARS = ['--theme-background-color', '--gl-background-color-default'];
  // Seiten- und Textfarbe als CSS-Variablen: folgen einem Theme-Wechsel ohne Neuaufbau
  const THEME_BG = 'var(--theme-background-color, var(--gl-background-color-default, #fff))';
  const THEME_FG = 'var(--gl-text-color-default, #28272d)';

  function readCssVariableValue(name) {
    if (!name) return null;
    try {
      const computed = window.getComputedStyle(document.documentElement).getPropertyValue(name);
      if (!computed) return null;
      const value = computed.trim();
      if (!value) return null;
      if (value === 'transparent' || value === 'rgba(0, 0, 0, 0)' || value === 'rgba(0,0,0,0)') {
        return null;
      }
      return value;
    } catch (e) {
      return null;
    }
  }

  function getFirstCssVariableValue(names) {
    if (!names || !names.length) return null;
    for (let i = 0; i < names.length; i++) {
      const value = readCssVariableValue(names[i]);
      if (value) {
        return value;
      }
    }
    return null;
  }

  function getComputedBackgroundFromSelectors(selectors) {
    if (!selectors || !selectors.length) return null;
    for (let i = 0; i < selectors.length; i++) {
      try {
        const element = document.querySelector(selectors[i]);
        if (!element) continue;
        const bg = window.getComputedStyle(element).backgroundColor;
        if (!bg) continue;
        if (bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)' || bg === 'rgba(0,0,0,0)') {
          continue;
        }
        return bg;
      } catch (e) {
        // ignore invalid selector
      }
    }
    return null;
  }

  // gecacht, läuft pro Karte; der Theme-Observer in init() setzt den Cache zurück
  let darkModeCache = null;
  function isGitLabDarkModeActive() {
    if (darkModeCache !== null) return darkModeCache;
    const html = document.documentElement;
    const theme = (html.getAttribute('data-theme') || '').toLowerCase();
    let dark = theme.includes('dark') ? true : theme.includes('light') ? false : null;
    if (dark === null) {
      const classes = html.className + ' ' + (document.body ? document.body.className : '');
      if (/(^|\s)(gl-theme-|gl-|theme-)dark(\s|$)/.test(classes)) dark = true;
      else if (/(^|\s)(gl-theme-|gl-|theme-)light(\s|$)/.test(classes)) dark = false;
    }
    if (dark === null) {
      const rgb = parseCssColorToRgb(
        getFirstCssVariableValue(GITLAB_THEME_BG_VARS) || getComputedBackgroundFromSelectors(GITLAB_BG_SELECTORS)
      );
      dark = rgb ? relativeLuminance(rgb) <= 0.55 : false;
    }
    log('isGitLabDarkModeActive', dark);
    darkModeCache = dark;
    return dark;
  }

  function parseCssColorToRgb(value) {
    if (!value || typeof value !== 'string') return null;
    const v = value.trim().toLowerCase();
    const rgb = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
    if (rgb) return {r: parseFloat(rgb[1]), g: parseFloat(rgb[2]), b: parseFloat(rgb[3])};
    let hex = v.charAt(0) === '#' ? v.slice(1) : '';
    if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(hex)) return null;
    return {r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16)};
  }

  function getContrastTextColor(bgColor, darkColor, lightColor) {
    const rgb = parseCssColorToRgb(bgColor);
    return rgb && relativeLuminance(rgb) > 0.55 ? darkColor || '#0f172a' : lightColor || '#f8fafc';
  }

  function getBoardListHeaderElement(boardListElem) {
    if (!boardListElem) return null;
    return boardListElem.querySelector(SEL.boardListHeader);
  }

  function getListNameFromBoardListElem(boardListElem, headerOverride) {
    const header = headerOverride || getBoardListHeaderElement(boardListElem);
    if (!header) return null;
    try {
      const labelSpan = header.querySelector(SEL.listTitleLabelText);
      if (labelSpan && labelSpan.textContent) {
        return labelSpan.textContent.replace(/\s+/g, ' ').trim();
      }

      const h2 = header.querySelector(SEL.listTitle);
      if (h2 && h2.textContent) {
        return h2.textContent.replace(/\s+/g, ' ').trim();
      }
    } catch (e) {
      error('Fehler beim Ermitteln des Listennamens:', e);
    }
    return null;
  }

  // Ganzer Label-Text inkl. Scope (z. B. "workflow::Design Review"), Fallback Listenname
  function getColumnLabelText(boardListElem, headerOverride) {
    const header = headerOverride || getBoardListHeaderElement(boardListElem);
    const labelElem = header && header.querySelector(SEL.listTitleLabel);
    return labelElem ? labelElem.textContent.replace(/\s+/g, ' ').trim() : getListNameFromBoardListElem(boardListElem, header);
  }

  // „Review (3)" → „review": angehängte Klammer-Zusätze (auch mehrere) weg, klein geschrieben
  function normalizeListNameForMatching(name) {
    return String(name || '').replace(/(\s*\([^()]*\))+\s*$/, '').toLowerCase().trim();
  }

  function getIssueIidFromCard(cardElem) {
    if (!cardElem) return null;

    const iid = cardElem.getAttribute('data-item-iid');
    if (iid) return iid;

    const numberSpan = cardElem.querySelector(SEL.cardNumber + ' span');
    const m = numberSpan && numberSpan.textContent.match(/#(\d+)/);
    return m ? m[1] : null;
  }

  function findMatchingMrs(mrs, issueIid) {
    const re = new RegExp('(^|[^0-9])#' + issueIid + '(?!\\d)');
    return mrs.filter(function (mr) { return re.test(mr.title); });
  }

  // Nur https, keine Zugangsdaten in der URL; Query/Fragment werden verworfen. Ungültig → null.
  function normalizePortalBaseUrl(value) {
    if (!value) {
      return null;
    }
    let raw = String(value).trim();
    if (!raw) {
      return null;
    }
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
      raw = 'https://' + raw;
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !parsed.hostname) {
        return null;
      }
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    } catch (e) {
      return null;
    }
  }

  function getPortalBaseUrl(projectSettings) {
    if (!projectSettings) {
      return null;
    }
    return normalizePortalBaseUrl(projectSettings.portalBaseUrl);
  }

  function buildPortalUrl(projectSettings, issueIid, projectIdOverride) {
    if (!projectSettings || !issueIid) {
      return null;
    }
    const projectId = projectIdOverride || projectSettings.projectId;
    const base = getPortalBaseUrl(projectSettings);
    if (!projectId || !base) {
      return null;
    }
    return (
      base +
      '/management/project/' +
      encodeURIComponent(String(projectId)) +
      '/booking-label/%23' +
      encodeURIComponent(String(issueIid)) +
      '/'
    );
  }

  function buildTimesheetUrl(projectSettings, issueIid, overrideProjectId) {
    if (!projectSettings || !issueIid) {
      return null;
    }
    const projectId = overrideProjectId || projectSettings.projectId;
    const base = getPortalBaseUrl(projectSettings);
    if (!projectId || !base) {
      return null;
    }
    return (
      base +
      '/management/timesheet/create/?project_id=' +
      encodeURIComponent(String(projectId)) +
      '&booking_tag=%23' +
      encodeURIComponent(String(issueIid))
    );
  }

  // Zahl aus "16.25h" / "72,25h" / "1.234,5h" / "1,234.5h" extrahieren; unplausible Werte → null
  // Zahl aus Text wie „97,200.00€“ oder „43.50 hrs.“ (US- und DE-Format), ohne Obergrenze
  function parseLooseNumber(text) {
    if (!text) return null;
    const m = String(text).match(/-?\d[\d.,]*/);
    if (!m) return null;
    let token = m[0];
    const lastComma = token.lastIndexOf(',');
    const lastDot = token.lastIndexOf('.');
    if (lastComma !== -1 && lastDot !== -1) {
      // beides vorhanden: das hintere Zeichen ist das Dezimaltrennzeichen
      token = lastComma > lastDot
        ? token.replace(/\./g, '').replace(',', '.')
        : token.replace(/,/g, '');
    } else if (lastComma !== -1) {
      token = token.replace(',', '.');
    }
    token = token.replace(/\.(?=.*\.)/g, ''); // mehrere Punkte: nur der letzte bleibt
    const v = parseFloat(token);
    return Number.isFinite(v) ? v : null;
  }

  function extractHourNumber(text) {
    const v = parseLooseNumber(text);
    return v === null || Math.abs(v) > MAX_HOURS_VALUE ? null : v;
  }

  // Zahl oder Text → „6.5h"; auf zwei Nachkommastellen gerundet (keine Float-Reste wie 6.4999999h)
  function formatBookedHoursDisplay(value) {
    const hours = typeof value === 'number' ? value : extractHourNumber(value);
    if (hours === null || isNaN(hours)) return null;
    return (Math.round(hours * 100) / 100 || 0) + 'h';
  }

  function normalizeWhitespace(text) {
    if (!text) return '';
    return String(text).replace(/\s+/g, ' ').trim();
  }

  function sumHourNumbersFromText(text) {
    if (!text) return null;
    // Zahlen mit „h" sind Stunden; reine Zahlen (z. B. „3 Einträge") nur, wenn es keine Stundenangabe gibt
    const hourMatches = text.match(/\b\d+(?:[.,]\d+)?(?=\s*h\b)/gi);
    const matches = hourMatches && hourMatches.length ? hourMatches : text.match(/\b\d+(?:[.,]\d+)?(?![\d.,])/g);
    if (!matches || matches.length === 0) return null;
    let sum = 0;
    let found = false;
    for (let i = 0; i < matches.length; i++) {
      const candidate = matches[i].replace(',', '.');
      const num = parseFloat(candidate);
      if (isNaN(num)) continue;
      sum += num;
      found = true;
    }
    if (!found) return null;
    return sum;
  }

  function sumHourNumbersFromElement(el) {
    if (!el) return null;
    return sumHourNumbersFromText(el.textContent);
  }

  function sumHourNumbersFromDirectTextNodes(el) {
    if (!el) return null;
    let sum = 0;
    let found = false;
    for (let i = 0; i < el.childNodes.length; i++) {
      const node = el.childNodes[i];
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const value = sumHourNumbersFromText(node.textContent);
      if (value !== null) {
        sum += value;
        found = true;
      }
    }
    return found ? sum : null;
  }

  function extractHourValueFromElement(el) {
    if (!el) return null;
    const directSum = sumHourNumbersFromDirectTextNodes(el);
    if (directSum !== null) return directSum;
    return sumHourNumbersFromElement(el);
  }

  /******************************************************************
   * HTML-Parsing der Progress-Daten (mit Booked-Hours-Fallback)
   ******************************************************************/

  function detectBookedLabel(text) {
    if (!text) return null;
    if (/Gebuchte\s+Stunden/i.test(text)) return 'Gebuchte Stunden';
    if (/Booked\s+Hours/i.test(text)) return 'Booked Hours';
    return null;
  }

  // Parses the title attribute text of the Tailwind progress container,
  // e.g. "Booked hours: 6.50h | Remaining: 5.50h" or "... | Over: 8.25h".
  // More robust than reading the bar segments, since it doesn't depend
  // on classes/order/number of segment divs.
  function parseProgressFromTitleAttr(titleText) {
    if (!titleText) return null;
    const parts = titleText.split('|');
    const result = {spent: null, remaining: null, over: null};
    let foundAny = false;

    for (let i = 0; i < parts.length; i++) {
      const m = parts[i].match(/([A-Za-zÄÖÜäöüß ]+):\s*(-?[\d.,]+)\s*h?/i);
      if (!m) continue;
      const label = m[1].trim();
      const hours = extractHourNumber(m[2]);
      if (hours === null) continue;

      if (/Booked\s+Hours|Gebuchte\s+Stunden/i.test(label)) {
        result.spent = formatBookedHoursDisplay(hours);
        foundAny = true;
      } else if (/Remaining|Verbleibend/i.test(label)) {
        // Negative remaining = overbooked/escalation, not a normal remaining value
        if (hours < 0) {
          result.over = formatBookedHoursDisplay(Math.abs(hours));
        } else {
          result.remaining = formatBookedHoursDisplay(hours);
        }
        foundAny = true;
      } else if (/Over|Über/i.test(label)) {
        result.over = formatBookedHoursDisplay(Math.abs(hours));
        foundAny = true;
      }
    }

    return foundAny ? result : null;
  }

  function parseProgressHtml(htmlText) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(htmlText, 'text/html');

      if (doc.querySelector('.alert.alert-danger')) {
        return null;
      }

      function attachBookedInfo(result, cached) {
        const booked = cached || parseBookedHours(doc);
        if (booked) {
          result.booked = booked.value;
          result.bookedLabel = booked.label || 'Booked Hours';
        }
        return result;
      }

      function fallbackBooked() {
        const booked = parseBookedHours(doc);
        if (!booked) return null;
        return attachBookedInfo(
          {
            spent: null,
            remaining: null,
            over: null
          },
          booked
        );
      }

      const progressDiv = doc.querySelector('[title*="Booked hours" i]')
        || doc.querySelector('[title*="Gebuchte Stunden" i]');
      if (!progressDiv) {
        log('parseProgressHtml: Kein Progress-Container gefunden → Fallback Booked Hours.');
        return fallbackBooked();
      }

      // Tailwind markup: the title attribute carries the values as plain text,
      // independent of segment divs/classes/order → prefer this over anything else.
      const titleAttr = progressDiv.getAttribute('title');
      const fromTitle = parseProgressFromTitleAttr(titleAttr);
      if (fromTitle) {
        log('parseProgressHtml: Werte aus title-Attribut geparst:', fromTitle);
        // „Booked hours" im title sind die gebuchten Stunden: kein zweiter Durchlauf über das ganze Dokument
        if (fromTitle.spent) return Object.assign(fromTitle, {booked: fromTitle.spent, bookedLabel: 'Booked Hours'});
        return attachBookedInfo(fromTitle);
      }

      log('parseProgressHtml: title-Attribut nicht auswertbar → Fallback Booked Hours.');
      return fallbackBooked();
    } catch (e) {
      error('Fehler beim Parsen des Progress-HTML:', e);
      return null;
    }
  }

  // Fallback: "Booked Hours" auslesen, wenn es keine Progress-Bar gibt
  function parseBookedHours(doc) {
    try {
      const inlineMatch = parseInlineBookedHours(doc);
      if (inlineMatch) return inlineMatch;

      const rowMatch = parseBookedHoursFromTableRows(doc);
      if (rowMatch) return rowMatch;

      return parseBookedHoursFromCandidates(doc);
    } catch (e) {
      error('Fehler beim Fallback-Parsing Booked Hours:', e);
    }
    return null;
  }

  function parseInlineBookedHours(doc) {
    const candidates = doc.querySelectorAll('th, td, div, span, p, label');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.children.length) continue; // nur Blattelemente, sonst frisst der Treffer den Text des ganzen Containers
      const text = normalizeWhitespace(el.textContent);
      if (!text) continue;

      const mInline = text.match(/(Gebuchte\s+Stunden|Booked\s+Hours)\s*:\s*(.+)$/i);
      if (mInline && mInline[2]) {
        const inlineVal = mInline[2].trim();
        const inlineLabel = mInline[1] ? mInline[1].trim() : null;
        const label = detectBookedLabel(inlineLabel);
        if (inlineVal) {
          const formattedInline = formatBookedHoursDisplay(inlineVal);
          if (formattedInline) {
            log('parseBookedHours: Wert inline gefunden für "' + (label || 'Booked Hours') + '":', formattedInline);
            return {value: formattedInline, label: label || 'Booked Hours'};
          }
          log('parseBookedHours: inline Wert enthält keine Stundenangabe, überspringe:', inlineVal);
        }
      }
    }
    return null;
  }

  function parseBookedHoursFromTableRows(doc) {
    const rows = doc.querySelectorAll('tr');
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const cells = Array.prototype.slice.call(row.querySelectorAll('th, td'));
      if (!cells || cells.length === 0) continue;

      for (let j = 0; j < cells.length; j++) {
        const cell = cells[j];
        const cellText = normalizeWhitespace(cell.textContent);
        if (!cellText) continue;
        const label = detectBookedLabel(cellText);
        if (!label) continue;

        for (let k = j + 1; k < cells.length; k++) {
          const candidateCell = cells[k];
          const value = extractHourValueFromElement(candidateCell);
          if (value !== null) {
            const formatted = formatBookedHoursDisplay(value);
            if (formatted) {
              log('parseBookedHours: Wert aus Tabellenzeile gefunden für "' + label + '":', formatted);
              return {value: formatted, label: label};
            }
          }
        }
      }
    }
    return null;
  }

  function parseBookedHoursFromCandidates(doc) {
    const candidates = doc.querySelectorAll('th, td, div, span, p, label');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      const text = normalizeWhitespace(el.textContent);
      if (!text) continue;

      const label = detectBookedLabel(text);
      if (!label) continue;

      let candidateEl = null;
      let candidateVal = null;

      // direktes nextElementSibling
      const next = el.nextElementSibling;
      if (next && next.textContent) {
        candidateEl = next;
      }

      // TH → passendes TD
      if (!candidateEl && el.tagName === 'TH' && el.parentElement) {
        const td = el.parentElement.querySelector('td');
        if (td && td.textContent) {
          candidateEl = td;
        }
      }

      // generischer: nächstes Geschwister-Element im selben Parent
      if (!candidateEl && el.parentElement) {
        const siblings = el.parentElement.children;
        for (let j = 0; j < siblings.length - 1; j++) {
          if (siblings[j] === el) {
            const sib = siblings[j + 1];
            if (sib && sib.textContent) {
              candidateEl = sib;
            }
            break;
          }
        }
      }

      if (candidateEl) {
        const summed = sumHourNumbersFromElement(candidateEl);
        if (summed !== null) {
          const formattedSum = formatBookedHoursDisplay(summed);
          if (formattedSum) {
            log('parseBookedHours: Summe der Werte neben "' + label + '" gefunden:', formattedSum);
            return {value: formattedSum, label: label};
          }
        }
        candidateVal = normalizeWhitespace(candidateEl.textContent);
        const formattedAdjacent = formatBookedHoursDisplay(candidateVal);
        if (formattedAdjacent) {
          log('parseBookedHours: Wert neben "' + label + '" gefunden:', formattedAdjacent);
          return {value: formattedAdjacent, label: label};
        }
        log('parseBookedHours: Nebenwert enthält keine Stundenangabe, überspringe:', candidateVal);
      }
    }
    return null;
  }

  /******************************************************************
   * Rendering: Progressbar in der Kartenmitte + Link-Button
   ******************************************************************/

  function getOrCreateBadgeContainer(cardElem) {
    let container = cardElem.querySelector('.ambient-progress-badge');

    if (!container) {
      container = document.createElement('div');
      container.className = 'ambient-progress-badge';
      applyStyles(container, {
        marginTop: '6px',
        marginBottom: '6px',
        fontSize: '12px',
        lineHeight: '1.2',
        position: 'relative',
        zIndex: '20'
      });

      const wrappingDiv = cardElem.querySelector(SEL.cardBody);
      const footer = cardElem.querySelector(SEL.cardFooter);

      if (footer && wrappingDiv) {
        wrappingDiv.insertBefore(container, footer);
      } else if (wrappingDiv) {
        wrappingDiv.appendChild(container);
      } else {
        cardElem.appendChild(container);
      }
    }
    return container;
  }

  // Einblend-Animation (Animation neu starten, falls das Element sie schon trägt)
  function fadeIn(el) {
    el.classList.remove('ambient-fade-in');
    void el.offsetWidth;
    el.classList.add('ambient-fade-in');
  }

  // Platzhalter, solange das Portal antwortet – verhindert die leere Lücke und das Springen beim Einfügen der Bar
  function showProgressLoading(cardElem) {
    if (!isFeatureOn('progress') || !isCardInActiveColumn(cardElem)) return;
    const container = getOrCreateBadgeContainer(cardElem);
    if (container.firstChild && !container.hasAttribute('data-ambient-loading')) return; // echte Daten nicht überschreiben
    container.setAttribute('data-ambient-loading', '1');
    container.setAttribute('aria-busy', 'true');
    container.style.display = showEnabled ? '' : 'none';
    container.innerHTML = '';
    // Gleiche Zeilenstruktur wie die echte Bar (Buttons links/rechts, min. 24px hoch), damit nichts springt
    const row = document.createElement('div');
    row.className = 'ambient-skeleton-row';
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', 'Portal-Stunden werden geladen');
    applyStyles(row, {display: 'flex', alignItems: 'center', gap: '6px', minHeight: '24px'});
    const placeholderStyle = {
      background: getThemeAwareBarStyles().barBackground,
      border: '1px solid var(--gl-border-color-strong, rgba(128, 128, 128, 0.55))',
      boxSizing: 'border-box'
    };
    function makePlaceholder(styles) {
      const el = document.createElement('div');
      el.className = 'ambient-skeleton';
      applyStyles(el, Object.assign({}, placeholderStyle, styles));
      return el;
    }
    const withButtons = isFeatureOn('portalButtons');
    // Gleiche Höhe wie die echte Bar (18px, siehe injectProgressIntoCard)
    if (withButtons) row.appendChild(makePlaceholder({width: '24px', height: '24px', flex: '0 0 auto', borderRadius: '4px'}));
    row.appendChild(makePlaceholder({height: '18px', flex: '1 1 auto'}));
    if (withButtons) row.appendChild(makePlaceholder({width: '24px', height: '24px', flex: '0 0 auto', borderRadius: '4px'}));
    container.appendChild(row);
  }

  // Platzhalter entfernen, wenn keine Daten kommen (Fehler, keine Buchungen)
  function clearProgressLoading(cardElem) {
    const container = cardElem.querySelector('.ambient-progress-badge[data-ambient-loading]');
    if (container) container.remove();
  }

  function injectProgressIntoCard(cardElem, progressData) {
    if (!cardElem || !progressData) return;
    noteCardBookings(cardElem, progressData);
    if (!isCardInActiveColumn(cardElem)) return;

    const container = getOrCreateBadgeContainer(cardElem);
    // Nur animieren, wenn gerade der Platzhalter ersetzt wird (nicht bei Cache-Treffern/Re-Renders)
    const animateFill = container.hasAttribute('data-ambient-loading') &&
      !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    container.removeAttribute('data-ambient-loading');
    container.removeAttribute('aria-busy');
    container.removeAttribute('data-ambient-stale');
    if (animateFill) fadeIn(container);
    container.style.opacity = '';
    container.title = '';
    container.style.display = showEnabled ? '' : 'none';
    container.innerHTML = '';

    const theme = getThemeAwareBarStyles({
      fontSize: '11px',
      barOverrides: {
        height: '18px',
        borderRadius: '999px',
        overflow: 'hidden',
        flex: '1 1 auto'
      }
    });
    container.style.color = theme.textColor;
    theme.styles.animate = animateFill;
    const loadedAt = Number(cardElem.getAttribute('data-ambient-loaded-at'));

    const row = buildProgressRow('ambient-progress-row', Object.assign({}, progressData, {costInfo: costInfoForCard(cardElem, progressData)}), theme.styles,
      cardElem.getAttribute('data-ambient-progress-url'), cardElem.getAttribute('data-ambient-timesheet-url'));
    if (loadedAt) row.querySelector('.ambient-progress-bar').title += '\n\n' + formatLoadedAgo(loadedAt);
    container.appendChild(row);
    attachQuotaPill(row, currentScanContext && currentScanContext.projectSettings, currentScanContext && currentScanContext.projectSettings && currentScanContext.projectSettings.projectId);
    appendExtraProjectRows(cardElem, container, theme);
  }

  /******************************************************************
   * Experimente: Karten-Helfer (Summen, Filter, Sortierung, Refresh, Extra-Projekte)
   ******************************************************************/

  let currentScanContext = null; // {projectSettings}, gesetzt in init
  let rescanHook = null; // gesetzt in init: stößt einen entprellten Scan an
  const SCAN_LIMIT_RETRY_MS = 2000;
  let scanLimitRetryTimer = null;
  const portalErrorLog = []; // letzte Portal-Fehler (nur im Speicher)
  const PORTAL_ERROR_LOG_MAX = 30;

  function logPortalError(issueIid, reason) {
    portalErrorLog.push({at: Date.now(), issueIid: issueIid, reason: reason});
    if (portalErrorLog.length > PORTAL_ERROR_LOG_MAX) portalErrorLog.shift();
  }

  function describePortalError(reason) {
    if (!reason) return 'unbekannt';
    if (reason.api && (reason.status === 401 || reason.status === 403)) return 'API-Token ungültig, abgelaufen oder ohne Zugriff (HTTP ' + reason.status + ')';
    if (reason.login) return 'Login-Seite (nicht angemeldet?)';
    if (reason.status) return 'HTTP ' + reason.status;
    if (reason.timeout) return 'Timeout';
    if (reason.network) return 'Netzwerkfehler';
    if (reason.tooLarge) return 'Antwort zu groß';
    if (reason.aborted) return 'abgebrochen';
    return String(reason.message || reason);
  }

  function formatLoadedAgo(timestamp) {
    const ms = Date.now() - timestamp;
    return ms < 60000 ? 'gerade geladen' : 'geladen vor ' + formatDuration(ms);
  }

  // Alles zurücksetzen und neu aufbauen, wenn eine Einstellung umgeschaltet wird (ohne Seiten-Reload)
  function applyExperimentChange() {
    document.querySelectorAll(SEL.boardCard).forEach(function (card) {
      clearCardInjections(card);
      card.removeAttribute('data-ambient-skip');
    });
    document.querySelectorAll('.ambient-column-avg, .ambient-column-sp').forEach(function (el) { el.remove(); });
    removeEstimateBadges(); // Muster können sich geändert haben
    if (rescanHook) rescanHook();
  }

  // Weitere Portal-Projekte pro Board (höchstens 3), je ein zusätzlicher Balken auf der Karte
  function parseExtraProjectIds(text) {
    return String(text || '').split(/[\s,;]+/).filter(Boolean);
  }

  // Früher gab es pro Board ein „zweites Portal-Projekt" (portalProjectId2) und eine globale ID-Liste: beide fließen ein,
  // bis das Board eigene IDs speichert
  function extraProjectIdsFromConfig(config) {
    if (config && typeof config.extraProjectIds === 'string') return config.extraProjectIds;
    const ids = config && config.useSecondPortalProjectId && config.portalProjectId2 ? [String(config.portalProjectId2)] : [];
    parseExtraProjectIds(expSetting('extraProjectIds', '')).forEach(function (id) { ids.push(id); });
    return ids.filter(function (id, i) { return isNumericId(id) && ids.indexOf(id) === i; }).slice(0, 3).join(', ');
  }

  function getExtraProjectIds() {
    const ps = currentScanContext && currentScanContext.projectSettings;
    return ps ? parseExtraProjectIds(ps.extraProjectIds).filter(isNumericId).slice(0, 3) : [];
  }

  function appendExtraProjectRows(cardElem, container, theme) {
    const ctx = currentScanContext;
    const ids = getExtraProjectIds();
    const issueIid = getIssueIidFromCard(cardElem);
    if (!ctx || !ids.length || !issueIid) return;
    const ps = ctx.projectSettings;
    ids.forEach(function (pid, idx) {
      const key = buildProgressCacheKey(ps, issueIid, 'pidx:' + pid);
      const render = function (data) {
        if (!container.isConnected || !data || data.notFound) return;
        const old = container.querySelector('.ambient-extra-row[data-pid="' + pid + '"]');
        if (old) old.remove();
        const styles = Object.assign({}, theme.styles, {
          colors: Object.assign({}, BAR_COLORS, EXTRA_BAR_COLORS[idx % EXTRA_BAR_COLORS.length]),
          animate: false
        });
        // Extra-Projekt (z. B. Wartung): Budget wird mit den externen Tagessätzen verbraucht, nicht mit internen Kosten
        const extraCost = ps.costShow && data.hoursByEmployee ? buildCostInfo(data.hoursByEmployee, ps.costPeople, readInternalRates(ps.projectKey), 'external', null, null) : null;
        const row = buildProgressRow('ambient-progress-row ambient-extra-row', extraCost ? Object.assign({}, data, {costInfo: extraCost}) : data, styles,
          buildPortalUrl(ps, issueIid, pid), buildTimesheetUrl(ps, issueIid, pid));
        row.setAttribute('data-pid', pid);
        attachQuotaPill(row, ps, pid, true);
        const bar = row.querySelector('.ambient-progress-bar');
        bar.title = 'Portal-Projekt ' + pid + ': ' + bar.title;
        container.appendChild(row);
      };
      const cached = key ? getProgressCacheEntry(key) : null;
      if (cached) {
        render(cached);
        return;
      }
      const url = buildPortalUrl(ps, issueIid, pid);
      if (!url || !key || isProjectRequestBlocked(ps.projectKey)) return;
      loadProgressData(url, issueIid)
        .then(function (data) {
          setProgressCacheEntry(key, data || NOT_FOUND_SENTINEL, data ? undefined : NOT_FOUND_TTL_MS);
          render(data);
        })
        .catch(function (err) {
          logPortalError(issueIid, err);
          error('Extra-Projekt', pid, 'Request-Fehler für Issue', issueIid, err);
        });
    });
  }

  function applyShowFlagToAllBadges() {
    const badges = document.querySelectorAll('.ambient-progress-badge');
    for (let i = 0; i < badges.length; i++) {
      badges[i].style.display = showEnabled ? '' : 'none';
    }
  }

  /******************************************************************
   * MR-Badge auf Karten
   ******************************************************************/

  const mrListCache = {}; // key: projectPath → {mrs: [{iid, title, web_url}], timestamp}

  const currentUserCache = {};

  function getCurrentUser() {
    return memoPromise(currentUserCache, 'me', 0, function () {
      return glFetch('/api/v4/user').then(function (res) {
        if (!res.ok) throw new Error('Aktueller User: HTTP ' + res.status);
        return res.json();
      });
    });
  }

  function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.content : null;
  }

  function assignCurrentUserAsReviewer(projectPath, mrIid) {
    if (!isNumericId(mrIid)) return Promise.reject(new Error('Ungültige MR-IID'));
    return getCurrentUser().then(function (user) {
      return glApi(projectPath, '/merge_requests/' + mrIid, 'Reviewer zuweisen',
        {method: 'PUT', body: JSON.stringify({reviewer_ids: [user.id]})}).then(function () { return user; });
    });
  }

  const MR_LIST_FAILURE_BACKOFF_MS = NEGATIVE_CACHE_MS;
  const mrListFailedAt = {}; // projectPath → Zeitpunkt des letzten Fehlers

  // Cache hält die Promise: viele Karten gleichzeitig lösen genau einen Request aus
  function loadMergeRequestsForProject(projectPath) {
    if (mrListFailedAt[projectPath] && Date.now() - mrListFailedAt[projectPath] < MR_LIST_FAILURE_BACKOFF_MS) {
      return Promise.reject(new Error('MR-Liste: letzter Versuch fehlgeschlagen, warte kurz'));
    }
    return memoPromise(mrListCache, projectPath, MR_LIST_CACHE_TTL_MS, function () {
      return glApi(projectPath, '/merge_requests?per_page=100&order_by=updated_at', 'MR-Liste')
        .then(function (list) {
          // ponytail: per_page=100, keine Paginierung – bei >100 offenen MRs fehlen ältere
          return list.map(function (mr) {
            return {
              iid: mr.iid,
              title: mr.title,
              web_url: mr.web_url,
              state: mr.state,
              assignee: (mr.assignees && mr.assignees[0]) || mr.assignee || null,
              reviewers: mr.reviewers || [],
              created_at: mr.created_at,
              updated_at: mr.updated_at,
              pipelineStatus: (mr.head_pipeline && mr.head_pipeline.status) || null
            };
          });
        })
        .catch(function (err) {
          mrListFailedAt[projectPath] = Date.now();
          throw err;
        });
    });
  }

  /******************************************************************
   * Verweildauer in Spalte
   ******************************************************************/

  const columnEnteredAtCache = {}; // key: projectPath#iid#list → {promise: Promise<Date|null>, timestamp}

  function normalizeLabelNameForMatching(name) {
    return normalizeListNameForMatching(String(name || '').replace(/::/g, ' ').replace(/\s+/g, ' '));
  }

  // Label-Events pro Ticket einmal laden und teilen (Verweildauer, Verlauf)
  const labelEventsCache = {}; // key: projectPath#iid → {promise, timestamp}

  function loadLabelEvents(projectPath, issueIid) {
    if (!isNumericId(issueIid)) return Promise.reject(new Error('Ungültige Issue-IID'));
    // ponytail: per_page=100, keine Paginierung – bei >100 Label-Events fehlen neuere
    return memoPromise(labelEventsCache, projectPath + '#' + issueIid, COLUMN_AGE_CACHE_TTL_MS, function () {
      return glApi(projectPath, '/issues/' + issueIid + '/resource_label_events?per_page=100', 'Label-Events');
    });
  }

  // Closed-Spalte: nur Tickets, die in den letzten N Tagen geschlossen wurden (Standard 28, höchstens 40)
  const CLOSED_DAYS_DEFAULT = 28;
  const CLOSED_DAYS_MAX = 40;

  function clampClosedDays(value) {
    const days = Math.round(Number(value));
    if (!days || days < 1) return CLOSED_DAYS_DEFAULT;
    return Math.min(days, CLOSED_DAYS_MAX);
  }

  // GitLabs eingebaute Closed-Liste hat kein Label
  function isClosedListHeader(header, listNameLower) {
    return Boolean(header) && !header.querySelector(SEL.listTitleLabel) &&
      (listNameLower === 'closed' || listNameLower === 'geschlossen');
  }

  const recentlyClosedCache = {}; // key: projectPath#Tage → {promise, timestamp}
  const recentlyClosedIids = {}; // gleicher key → Set der IIDs, sobald geladen (bleibt bis zum nächsten Laden stehen)

  // Synchron für scanBoard: null, solange noch nichts geladen ist; das Laden stößt danach einen Scan an
  function getRecentlyClosedIids(projectSettings) {
    const days = projectSettings.closedDays || CLOSED_DAYS_DEFAULT;
    const key = projectSettings.projectPath + '#' + days;
    memoPromise(recentlyClosedCache, key, COLUMN_AGE_CACHE_TTL_MS, function () {
      const cutoff = Date.now() - days * 86400000;
      const since = encodeURIComponent(new Date(cutoff).toISOString());
      const iids = new Set();
      // Kein closed_after in der API: geschlossen heißt auch aktualisiert, closed_at filtert den Rest
      // ponytail: höchstens 3 Seiten à 100 – bei mehr als 300 geänderten geschlossenen Tickets fehlen die ältesten
      function loadPage(page) {
        return glApi(projectSettings.projectPath, '/issues?state=closed&order_by=updated_at&per_page=100&page=' + page +
          '&updated_after=' + since, 'Geschlossene Tickets').then(function (issues) {
          (issues || []).forEach(function (issue) {
            if (Date.parse(issue.closed_at) >= cutoff) iids.add(String(issue.iid));
          });
          if (issues && issues.length === 100 && page < 3) return loadPage(page + 1);
        });
      }
      return loadPage(1).then(function () {
        recentlyClosedIids[key] = iids;
        log('Closed-Spalte: ' + iids.size + ' Tickets der letzten ' + days + ' Tage');
        if (rescanHook) rescanHook();
      });
    }).catch(function (err) { warn('Geschlossene Tickets nicht geladen:', err); });
    return recentlyClosedIids[key] || null;
  }

  // Eintrittszeit pro Ticket+Spalte 30 min in localStorage halten
  const ENTERED_AT_STORE_TTL_MS = 30 * 60 * 1000;
  const ENTERED_AT_STORE_MAX = 600;
  let enteredAtStore = null;
  let enteredAtPersistTimer = null;

  function getEnteredAtStore() {
    if (!enteredAtStore) {
      const parsed = storageRead(LS_KEY_ENTERED_AT, {});
      enteredAtStore = parsed && typeof parsed === 'object' ? parsed : {};
    }
    return enteredAtStore;
  }

  function persistEnteredAtStore() {
    if (enteredAtPersistTimer) return;
    enteredAtPersistTimer = setTimeout(function () {
      enteredAtPersistTimer = null;
      const now = Date.now();
      const store = getEnteredAtStore();
      const keys = Object.keys(store).filter(function (key) {
        return now - Number(store[key].ts) <= ENTERED_AT_STORE_TTL_MS;
      }).sort(function (a, b) { return store[b].ts - store[a].ts; }).slice(0, ENTERED_AT_STORE_MAX);
      const pruned = {};
      keys.forEach(function (key) { pruned[key] = store[key]; });
      enteredAtStore = pruned;
      storageWrite(LS_KEY_ENTERED_AT, pruned);
    }, 1000);
  }

  function clearEnteredAtCaches(projectPath, issueIid) {
    const prefix = projectPath + '#' + issueIid;
    Object.keys(columnEnteredAtCache).forEach(function (key) {
      if (key.indexOf(prefix + '#') === 0) delete columnEnteredAtCache[key];
    });
    delete labelEventsCache[prefix];
    const store = getEnteredAtStore();
    Object.keys(store).forEach(function (key) {
      if (key.indexOf(prefix + '#') === 0) delete store[key];
    });
    persistEnteredAtStore();
  }

  // Kurze Abwesenheit (versehentlich verschoben und gleich zurück) unterbricht den Aufenthalt nicht
  const COLUMN_BLIP_MS = 15 * 60 * 1000;

  // Beginn des aktuellen Aufenthalts in der Spalte `target` (normalisierter Name) aus den Label-Events.
  // Liegt das Label gerade nicht am Ticket (letztes Event = remove, z. B. Events noch nicht aktuell), → null.
  function computeEnteredAt(events, target) {
    const relevant = events.filter(function (ev) {
      return ev.label && ev.created_at && normalizeLabelNameForMatching(ev.label.name) === target;
    }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
    let start = null; // Beginn des (zusammengeführten) Aufenthalts
    let lastRemove = null;
    let open = false;
    relevant.forEach(function (ev) {
      const at = new Date(ev.created_at).getTime();
      if (ev.action === 'add') {
        if (open) return;
        if (start === null || lastRemove === null || at - lastRemove > COLUMN_BLIP_MS) start = at;
        open = true;
      } else if (ev.action === 'remove' && open) {
        lastRemove = at;
        open = false;
      }
    });
    return open && start !== null ? new Date(start) : null;
  }

  function loadColumnEnteredAt(projectPath, issueIid, listName) {
    if (!isNumericId(issueIid)) return Promise.reject(new Error('Ungültige Issue-IID'));
    const key = projectPath + '#' + issueIid + '#' + listName;
    // localStorage-Wert überbrückt den Kaltstart, damit die Uhr ohne Request erscheint
    const stored = getEnteredAtStore()[key];
    if (!columnEnteredAtCache[key] && stored && Date.now() - Number(stored.ts) <= ENTERED_AT_STORE_TTL_MS) {
      columnEnteredAtCache[key] = {promise: Promise.resolve(stored.t ? new Date(stored.t) : null), timestamp: Number(stored.ts)};
    }
    return memoPromise(columnEnteredAtCache, key, COLUMN_AGE_CACHE_TTL_MS, function () {
      return loadLabelEvents(projectPath, issueIid).then(function (events) {
        const latest = computeEnteredAt(events, normalizeLabelNameForMatching(listName));
        getEnteredAtStore()[key] = {t: latest ? latest.getTime() : null, ts: Date.now()};
        persistEnteredAtStore();
        return latest;
      });
    });
  }

  // Verlauf: Zeit pro Spalten-Label aus den Label-Events (nur Labels, die Board-Spalten sind)
  const lastListByIid = {}; // iid → zuletzt gesehene Spalte (überlebt neu aufgebaute Karten-Elemente)
  const boardColumnLabelSet = {}; // normalisierte Spalten-Label-Namen des aktuellen Boards

  function computeColumnHistory(events) {
    const sorted = events.filter(function (ev) { return ev.label && ev.created_at; })
      .sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
    const openSince = {};
    const totals = {};
    const order = [];
    sorted.forEach(function (ev) {
      const name = ev.label.name;
      if (!boardColumnLabelSet[normalizeLabelNameForMatching(name)]) return;
      const at = new Date(ev.created_at).getTime();
      if (ev.action === 'add') {
        if (openSince[name] === undefined) openSince[name] = at;
        if (order.indexOf(name) < 0) order.push(name);
      } else if (ev.action === 'remove' && openSince[name] !== undefined) {
        totals[name] = (totals[name] || 0) + at - openSince[name];
        delete openSince[name];
      }
    });
    const now = Date.now();
    Object.keys(openSince).forEach(function (name) {
      totals[name] = (totals[name] || 0) + now - openSince[name];
    });
    return order.map(function (name) {
      return name.replace(/^.*::/, '') + ' ' + formatDuration(totals[name] || 0);
    });
  }

  function formatDuration(ms) {
    const minutes = Math.max(0, Math.floor(ms / 60000));
    if (minutes < 60) return minutes + 'min';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h';
    return Math.floor(hours / 24) + 'd';
  }

  // Schrift der Issue-ID (#1234) übernehmen, damit MR-ID und Verweildauer identisch aussehen
  let issueNumberFontStylesCache = null; // gilt für einen Scan-Durchlauf, vermeidet getComputedStyle pro Karte

  function getIssueNumberFontStyles(footer) {
    if (issueNumberFontStylesCache) return Object.assign({}, issueNumberFontStylesCache);
    const numberText = footer && footer.querySelector(SEL.cardNumberText);
    if (!numberText) return {fontSize: '12px', lineHeight: '1'};
    const c = getComputedStyle(numberText);
    issueNumberFontStylesCache = {fontFamily: c.fontFamily, fontSize: c.fontSize, fontWeight: c.fontWeight, lineHeight: '1'};
    return Object.assign({}, issueNumberFontStylesCache);
  }

  // Für asynchron zurückkommende Requests: Spalte inzwischen ausgeschaltet → nichts mehr einfügen
  function isCardInActiveColumn(cardElem) {
    if (cardElem.ambientPreview) return showEnabled; // Karte der Einstellungs-Vorschau
    if (!showEnabled || !cardElem.isConnected) return false;
    const boardListElem = cardElem.closest(SEL.boardList);
    const header = boardListElem && getBoardListHeaderElement(boardListElem);
    const toggle = header && header.querySelector('.ambient-progress-list-toggle');
    return !toggle || toggle.dataset.ambientActive === 'true';
  }

  // Entfernt alles, was das Script in eine Karte eingefügt hat; nächster Scan baut es bei Bedarf neu auf
  function clearCardInjections(cardElem) {
    cardElem.querySelectorAll('#ambient-milestone-sp, .ambient-progress-badge, .ambient-mr-badge, .ambient-column-age, .ambient-activity, ' +
      '.ambient-card-actions, .ambient-card-actions-row').forEach(function (el) { el.remove(); });
    removeEstimateBadges(cardElem);
    ['data-ambient-progress-processed', 'data-ambient-entered-at', 'data-ambient-above-avg', 'data-ambient-loaded-at']
      .forEach(function (attr) { cardElem.removeAttribute(attr); });
    cardElem.style.boxShadow = '';
  }

  // Karten in nicht ausgewählten Spalten einmal aufräumen und markieren, damit Scans sie überspringen
  function markCardSkipped(cardElem) {
    if (cardElem.hasAttribute('data-ambient-skip')) return;
    clearCardInjections(cardElem);
    cardElem.setAttribute('data-ambient-skip', '1');
  }

  const SKELETON_FILL = 'var(--gl-background-color-strong, rgba(128, 128, 128, 0.3))';

  // Platzhalter für die Verweildauer in der Karte, bis die Label-Events da sind
  function showColumnAgeLoading(cardElem) {
    if (!isFeatureOn('columnAge') || !isCardInActiveColumn(cardElem) || cardElem.querySelector('.ambient-column-age')) return;
    const footer = cardElem.querySelector(SEL.cardFooter);
    if (!footer) return;
    const numberElem = footer.querySelector(SEL.cardNumber);
    const el = document.createElement('span');
    el.className = 'ambient-column-age ambient-skeleton';
    el.setAttribute('data-ambient-loading', '1');
    el.setAttribute('aria-hidden', 'true');
    applyStyles(el, {display: showEnabled ? 'inline-block' : 'none', width: '40px', height: '12px', marginLeft: '6px',
      verticalAlign: 'middle', background: SKELETON_FILL});
    (numberElem && numberElem.parentElement ? numberElem.parentElement : footer).appendChild(el);
  }

  function clearColumnAgeLoading(cardElem) {
    const el = cardElem.querySelector('.ambient-column-age[data-ambient-loading]');
    if (el) el.remove();
  }

  function injectColumnAgeIntoCard(cardElem, enteredAt) {
    const boardListElem = cardElem.closest(SEL.boardList);
    clearColumnAgeLoading(cardElem);
    let el = cardElem.querySelector('.ambient-column-age');
    if (!enteredAt) {
      if (el) el.remove();
      cardElem.removeAttribute('data-ambient-entered-at');
      scheduleColumnAgeAverage(boardListElem);
      return;
    }
    if (!el) {
      const footer = cardElem.querySelector(SEL.cardFooter);
      if (!footer) return;
      const numberElem = footer.querySelector(SEL.cardNumber);
      el = document.createElement('span');
      el.className = 'ambient-column-age ambient-fade-in';
      // gleiche Optik wie MR-Badge (Farbe der Ticketnummer, 12px bold)
      applyStyles(el, {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        height: '20px',
        marginLeft: '6px',
        whiteSpace: 'nowrap',
        color: numberElem ? getComputedStyle(numberElem).color : 'inherit',
        opacity: '1'
      });
      const icon = document.createElement('span');
      icon.innerHTML = clockIconSvg();
      applyStyles(icon, {width: '14px', height: '14px', display: 'inline-flex', alignItems: 'center'});
      const iconSvg = icon.querySelector('svg');
      if (iconSvg) applyStyles(iconSvg, {width: '14px', height: '14px', margin: '0'});
      el.appendChild(icon);
      const text = document.createElement('span');
      text.className = 'ambient-column-age-text';
      applyStyles(text, getIssueNumberFontStyles(footer));
      el.appendChild(text);
      // Ans Ende der Meta-Zeile (Nummer · MR · Sprint), links vom Assignee-Avatar
      const host = numberElem && numberElem.parentElement ? numberElem.parentElement : footer;
      const activity = host.querySelector('.ambient-activity'); // die Uhr steht vor dem Aktivitäts-Chip
      if (activity) host.insertBefore(el, activity); else host.appendChild(el);
      loadColumnHistory(cardElem, el);
    }
    el.style.display = showEnabled ? 'inline-flex' : 'none';
    cardElem.setAttribute('data-ambient-entered-at', String(enteredAt.getTime()));
    scheduleColumnAgeAverage(boardListElem);
  }

  // Verlauf sofort laden: die Label-Events liegen durch die Verweildauer meist schon im Cache, und ein
  // natives title-Tooltip aktualisiert sich nicht, während man darüber hovert
  function loadColumnHistory(cardElem, el) {
    const ctx = currentScanContext;
    const issueIid = getIssueIidFromCard(cardElem);
    if (!ctx || !issueIid || el.hasAttribute('data-ambient-history-loaded')) return;
    el.setAttribute('data-ambient-history-loaded', '1');
    loadLabelEvents(ctx.projectSettings.projectPath, issueIid)
      .then(function (events) {
        el.setAttribute('data-ambient-history', computeColumnHistory(events).join(' · '));
        scheduleColumnAgeAverage(cardElem.closest(SEL.boardList));
      })
      .catch(function (err) {
        el.removeAttribute('data-ambient-history-loaded');
        error('Verlauf konnte nicht geladen werden für Issue', issueIid, err);
      });
  }

  /******************************************************************
   * Letzte Aktivität: Chip im Karten-Footer, Verlauf beim Hover
   ******************************************************************/

  const ACTIVITY_FRESH_MS = 3 * 86400000;
  const ACTIVITY_STALE_MS = 7 * 86400000;
  const ACTIVITY_COLORS = {fresh: '#2da160', aging: '#c98a10', stale: '#e0555c'}; // auf hellem und dunklem Theme lesbar
  const ACTIVITY_TYPE_COLORS = {comment: '#5b9bf0', mr: '#b48cf0', move: '#e0a23a', booking: '#4cc38a'};
  const ACTIVITY_LOG_MAX = 5;
  const ACTIVITY_BOOKINGS_MAX = 8; // pro Ticket im Cache; mehr als die Verlaufsliste braucht, falls andere Einträge jünger sind
  const ACTIVITY_CACHE_TTL_MS = 2 * 60 * 1000;
  const ACTIVITY_PULSE_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8.5h3l2-5.5 3 10 2-4.5h3"/></svg>';
  const ACTIVITY_TYPE_ICONS = {
    comment: '<path d="M2.5 3h11v7.5h-6L4.5 13.5v-3h-2z"/>',
    mr: '<circle cx="4.5" cy="3.5" r="1.7"/><circle cx="4.5" cy="12.5" r="1.7"/><circle cx="11.5" cy="12.5" r="1.7"/><path d="M4.5 5.2v5.6M11.5 10.8V6.5a2 2 0 0 0-2-2H8"/>',
    move: '<path d="M2.5 2.5h5.2L13.5 8.3 8.3 13.5 2.5 7.7z"/><circle cx="5.5" cy="5.5" r=".9" fill="currentColor"/>',
    booking: '<circle cx="8" cy="8" r="6"/><path d="M8 4.7V8l2.2 1.4"/>'
  };
  const issueUpdatedCache = {}; // projectPath → {promise, timestamp}: iid → updated_at (ms)
  const issueNotesCache = {}; // projectPath#iid → {promise, timestamp}

  // Frisch unter 3 Tagen, danach bis 7 Tage „aging“, darüber „stale“
  function activityTone(ageMs) {
    if (ageMs < ACTIVITY_FRESH_MS) return 'fresh';
    return ageMs < ACTIVITY_STALE_MS ? 'aging' : 'stale';
  }

  // Jüngster Zeitpunkt aus Millisekunden oder ISO-Strings; Ungültiges (null, NaN) zählt nicht. Keiner → null
  function newestTimestamp(values) {
    let best = 0;
    values.forEach(function (value) {
      const ms = typeof value === 'number' ? value : new Date(value).getTime();
      if (ms > best) best = ms;
    });
    return best || null;
  }

  function loadIssueUpdatedAt(projectPath) {
    // ponytail: per_page=100, keine Paginierung – bei >100 offenen Tickets fehlen ältere (der Chip nutzt dann MR und Label-Events)
    return memoPromise(issueUpdatedCache, projectPath, ACTIVITY_CACHE_TTL_MS, function () {
      return glApi(projectPath, '/issues?state=opened&order_by=updated_at&per_page=100', 'Ticket-Liste').then(function (issues) {
        const map = {};
        (issues || []).forEach(function (issue) { map[issue.iid] = new Date(issue.updated_at).getTime(); });
        return map;
      });
    });
  }

  function loadIssueNotes(projectPath, issueIid) {
    return memoPromise(issueNotesCache, projectPath + '#' + issueIid, ACTIVITY_CACHE_TTL_MS, function () {
      return glApi(projectPath, '/issues/' + issueIid + '/notes?sort=desc&order_by=created_at&per_page=20', 'Kommentare');
    });
  }

  function swallow(promise) {
    return promise.catch(function () { return null; });
  }

  // Chip-Zeit ohne zusätzliche Requests pro Karte: Ticket-Liste und MR-Liste gibt es einmal pro Projekt, Label-Events liegen für die Verweildauer im Cache
  function fetchAndDisplayLastActivity(projectSettings, issueIid, cardElem) {
    const projectPath = projectSettings && projectSettings.projectPath;
    if (!projectPath || !issueIid || !cardElem) return;
    Promise.all([
      swallow(loadIssueUpdatedAt(projectPath)),
      swallow(loadLabelEvents(projectPath, issueIid)),
      swallow(loadMergeRequestsForProject(projectPath))
    ]).then(function (results) {
      if (!isCardInActiveColumn(cardElem) || !isFeatureOn('lastActivity')) return;
      const times = [results[0] && results[0][issueIid]];
      (results[1] || []).forEach(function (ev) { times.push(ev.created_at); });
      if (results[2]) findMatchingMrs(results[2], issueIid).forEach(function (mr) { times.push(mr.updated_at); });
      const base = newestTimestamp(times);
      cardElem._ambientActivityBase = base || 0;
      injectLastActivityIntoCard(cardElem, base, projectPath, issueIid);
    });
  }

  // Buchungen aus dem Portal gehören zur Aktivität des Tickets: am Karten-Element merken und den Chip nachziehen
  function noteCardBookings(cardElem, progressData) {
    cardElem._ambientBookings = progressData.bookings || [];
    const base = cardElem._ambientActivityBase;
    if (base === undefined || !isFeatureOn('lastActivity')) return; // Chip-Daten kommen noch und nehmen die Buchungen selbst mit
    const issueIid = getIssueIidFromCard(cardElem);
    if (currentScanContext && issueIid) {
      injectLastActivityIntoCard(cardElem, base, currentScanContext.projectSettings.projectPath, issueIid);
    }
  }

  function injectLastActivityIntoCard(cardElem, ts, projectPath, issueIid, sampleEntries) {
    let el = cardElem.querySelector('.ambient-activity');
    ts = newestTimestamp([ts].concat((cardElem._ambientBookings || []).map(function (b) { return b.ts; })));
    if (!ts) {
      if (el) el.remove();
      return;
    }
    const footer = cardElem.querySelector(SEL.cardFooter);
    if (!footer) return;
    const ageMs = Date.now() - ts;
    const tone = activityTone(ageMs);
    if (!el) {
      const numberElem = footer.querySelector(SEL.cardNumber);
      el = document.createElement('span');
      el.className = 'ambient-activity ambient-fade-in';
      applyStyles(el, {
        display: 'inline-flex',
        alignItems: 'center',
        marginLeft: '6px',
        height: '20px',
        position: 'relative', // position + z-index: GitLabs unsichtbarer Karten-Link (a.board-card-button) fängt sonst Hover und Klick ab
        zIndex: '25',
        color: numberElem ? getComputedStyle(numberElem).color : 'inherit'
      });
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ambient-activity-chip';
      const icon = document.createElement('span');
      icon.className = 'ambient-activity-icon';
      icon.innerHTML = ACTIVITY_PULSE_SVG;
      chip.appendChild(icon);
      const text = document.createElement('span');
      text.className = 'ambient-activity-text';
      applyStyles(text, getIssueNumberFontStyles(footer));
      chip.appendChild(text);
      el.appendChild(chip);
      // hinter die Uhr (Verweildauer), links vom Assignee-Avatar
      const host = numberElem && numberElem.parentElement ? numberElem.parentElement : footer;
      const clock = host.querySelector('.ambient-column-age');
      if (clock) clock.after(el); else host.appendChild(el);
      bindActivityPopover(chip, cardElem, projectPath, issueIid, sampleEntries);
    }
    const chipElem = el.firstChild;
    el.querySelector('.ambient-activity-icon').style.color = ACTIVITY_COLORS[tone];
    el.querySelector('.ambient-activity-text').textContent = formatDuration(ageMs);
    chipElem.setAttribute('aria-label', t('Letzte Aktivität vor ') + formatDuration(ageMs));
    chipElem.setAttribute('data-ambient-activity-at', String(ts));
    el.style.display = showEnabled ? 'inline-flex' : 'none';
  }

  // Einträge für den Verlauf: Kommentare, Spaltenwechsel und MRs, neueste zuerst. Kommentare werden erst beim Hover geladen.
  function loadActivityEntries(projectPath, issueIid, bookings) {
    return Promise.all([
      swallow(loadLabelEvents(projectPath, issueIid)),
      swallow(loadIssueNotes(projectPath, issueIid)),
      swallow(loadMergeRequestsForProject(projectPath))
    ]).then(function (results) {
      if (!results[0] && !results[1] && !results[2] && !(bookings && bookings.length)) throw new Error('Keine Aktivitätsdaten');
      const entries = [];
      (bookings || []).forEach(function (b) {
        entries.push({type: 'booking', title: t('Buchung ') + b.hours + 'h', sub: [b.employee, b.title].filter(Boolean).join(' · '), ts: b.ts, dateOnly: true});
      });
      (results[0] || []).forEach(function (ev) {
        if (ev.action !== 'add' || !ev.label || !boardColumnLabelSet[normalizeLabelNameForMatching(ev.label.name)]) return;
        entries.push({type: 'move', title: t('Verschoben nach ') + ev.label.name.replace(/^.*::/, ''), sub: ev.user && ev.user.name,
          ts: new Date(ev.created_at).getTime()});
      });
      (results[1] || []).forEach(function (note) {
        if (note.system) return;
        const body = String(note.body || '').replace(/\s+/g, ' ').trim();
        entries.push({type: 'comment', title: t('Kommentar von ') + (note.author && note.author.name || '?'),
          sub: body.length > 90 ? body.slice(0, 89) + '…' : body, ts: new Date(note.created_at).getTime()});
      });
      (results[2] ? findMatchingMrs(results[2], issueIid) : []).forEach(function (mr) {
        const created = new Date(mr.created_at).getTime();
        const updated = new Date(mr.updated_at).getTime();
        entries.push({type: 'mr', title: 'MR !' + mr.iid + t(' erstellt'), ts: created});
        if (updated - created > 60000) entries.push({type: 'mr', title: 'MR !' + mr.iid + t(' aktualisiert'), ts: updated});
      });
      return entries.filter(function (e) { return e.ts > 0; })
        .sort(function (a, b) { return b.ts - a.ts; }).slice(0, ACTIVITY_LOG_MAX);
    });
  }

  let activityPopover = null;
  let activityAnchor = null; // {chip, card}
  let activityHideTimer = null;

  function cancelActivityHide() {
    clearTimeout(activityHideTimer);
  }

  function scheduleActivityHide() {
    clearTimeout(activityHideTimer);
    activityHideTimer = setTimeout(hideActivityPopover, 150);
  }

  function hideActivityPopover() {
    clearTimeout(activityHideTimer);
    if (activityPopover) activityPopover.style.display = 'none';
    if (activityAnchor) activityAnchor.chip.removeAttribute('aria-describedby');
    activityAnchor = null;
  }

  function getActivityPopover() {
    if (activityPopover && activityPopover.isConnected) return activityPopover;
    activityPopover = document.createElement('div');
    activityPopover.id = 'ambient-activity-pop';
    activityPopover.setAttribute('role', 'dialog');
    activityPopover.setAttribute('aria-label', t('Letzte Aktivität'));
    activityPopover.style.display = 'none';
    activityPopover.addEventListener('mouseenter', cancelActivityHide);
    activityPopover.addEventListener('mouseleave', scheduleActivityHide);
    // fest positioniert: bei Scroll oder Resize stimmt der Anker nicht mehr
    window.addEventListener('scroll', hideActivityPopover, true);
    window.addEventListener('resize', hideActivityPopover);
    document.body.appendChild(activityPopover);
    return activityPopover;
  }

  function bindActivityPopover(chip, cardElem, projectPath, issueIid, sampleEntries) {
    const open = function () {
      cancelActivityHide();
      showActivityPopover(chip, cardElem, projectPath, issueIid, sampleEntries);
    };
    chip.addEventListener('mouseenter', open);
    chip.addEventListener('focus', open);
    chip.addEventListener('mouseleave', scheduleActivityHide);
    chip.addEventListener('blur', scheduleActivityHide);
    chip.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') hideActivityPopover();
    });
  }

  function activityNode(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderActivityPopover(pop, chip, cardElem, entries, message) {
    pop.textContent = '';
    const head = activityNode('div', 'ambient-activity-pop-head');
    head.appendChild(activityNode('span', 'ambient-activity-pop-title', t('Letzte Aktivität')));
    const at = Number(chip.getAttribute('data-ambient-activity-at'));
    if (at) {
      const tone = activityTone(Date.now() - at);
      const pill = activityNode('span', 'ambient-activity-pop-pill', t('vor ') + formatDuration(Date.now() - at));
      pill.style.color = ACTIVITY_COLORS[tone];
      head.appendChild(pill);
    }
    pop.appendChild(head);
    if (message) {
      pop.appendChild(activityNode('p', 'ambient-activity-pop-msg', message));
    } else {
      const list = activityNode('ul', 'ambient-activity-log');
      entries.forEach(function (entry) {
        const row = activityNode('li', '');
        const ic = activityNode('span', 'ambient-activity-ic');
        ic.style.setProperty('--c', ACTIVITY_TYPE_COLORS[entry.type] || ACTIVITY_TYPE_COLORS.mr);
        ic.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          (ACTIVITY_TYPE_ICONS[entry.type] || ACTIVITY_TYPE_ICONS.mr) + '</svg>';
        row.appendChild(ic);
        const body = activityNode('span', 'ambient-activity-body');
        body.appendChild(activityNode('span', 'ambient-activity-entry-title', entry.title));
        if (entry.sub) body.appendChild(activityNode('span', 'ambient-activity-entry-sub', entry.sub));
        row.appendChild(body);
        const when = activityNode('span', 'ambient-activity-when');
        // Buchungen haben nur ein Datum: Tage statt Stunden, ohne Uhrzeit
        const days = Math.round((new Date().setHours(0, 0, 0, 0) - entry.ts) / 86400000);
        when.appendChild(activityNode('time', '', entry.dateOnly ? (days <= 0 ? t('heute') : days + 'd') : formatDuration(Date.now() - entry.ts)));
        when.appendChild(activityNode('small', '', new Date(entry.ts).toLocaleString(uiLocale(), entry.dateOnly
          ? {day: 'numeric', month: 'short'}
          : {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})));
        row.appendChild(when);
        list.appendChild(row);
      });
      pop.appendChild(list);
    }
    const titleLink = cardElem.querySelector(SEL.cardTitleLink);
    if (titleLink && titleLink.href) {
      const foot = activityNode('div', 'ambient-activity-pop-foot');
      const link = activityNode('a', '', t('Ticket öffnen') + ' ↗');
      link.href = titleLink.href;
      foot.appendChild(link);
      pop.appendChild(foot);
    }
  }

  function positionActivityPopover() {
    const pop = activityPopover;
    if (!pop || !activityAnchor) return;
    if (!activityAnchor.chip.isConnected) {
      hideActivityPopover();
      return;
    }
    const card = activityAnchor.card.getBoundingClientRect();
    const chip = activityAnchor.chip.getBoundingClientRect();
    const width = Math.min(Math.max(card.width, 300), window.innerWidth - 16);
    const left = Math.min(Math.max(8, card.left), window.innerWidth - width - 8);
    pop.style.width = width + 'px';
    pop.style.left = left + 'px';
    const height = pop.offsetHeight;
    const below = chip.bottom + 10 + height <= window.innerHeight - 8 || chip.top - 10 - height < 8;
    pop.style.top = Math.max(8, below ? chip.bottom + 10 : chip.top - 10 - height) + 'px';
    pop.setAttribute('data-placement', below ? 'below' : 'above');
    pop.style.setProperty('--cx', Math.round(chip.left + chip.width / 2 - left - 5) + 'px'); // Pfeil mittig unter dem Chip
  }

  function showActivityPopover(chip, cardElem, projectPath, issueIid, sampleEntries) {
    const pop = getActivityPopover();
    const token = projectPath + '#' + issueIid;
    pop.setAttribute('data-token', token);
    activityAnchor = {chip: chip, card: cardElem};
    chip.setAttribute('aria-describedby', pop.id);
    renderActivityPopover(pop, chip, cardElem, [], t('Lädt …'));
    pop.style.display = 'block';
    positionActivityPopover();
    (sampleEntries ? Promise.resolve(sampleEntries) : loadActivityEntries(projectPath, issueIid, cardElem._ambientBookings))
      .then(function (entries) {
        if (!activityAnchor || activityAnchor.chip !== chip || pop.getAttribute('data-token') !== token) return;
        renderActivityPopover(pop, chip, cardElem, entries, entries.length ? '' : t('Keine Einträge gefunden'));
        positionActivityPopover();
      })
      .catch(function (err) {
        error('Aktivitätsverlauf konnte nicht geladen werden für Issue', issueIid, err);
        if (!activityAnchor || activityAnchor.chip !== chip) return;
        renderActivityPopover(pop, chip, cardElem, [], t('Verlauf konnte nicht geladen werden'));
        positionActivityPopover();
      });
  }

  function median(values) {
    const sorted = values.slice().sort(function (a, b) { return a - b; });
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  const columnAgeAverageTimers = new WeakMap();

  // Pro Spalte höchstens ein Update pro Frame, statt eines pro eintreffender Karte (sonst O(n²) DOM-Arbeit)
  function scheduleColumnAgeAverage(boardListElem) {
    if (!boardListElem || columnAgeAverageTimers.has(boardListElem)) return;
    columnAgeAverageTimers.set(boardListElem, setTimeout(function () {
      columnAgeAverageTimers.delete(boardListElem);
      updateColumnAgeAverage(boardListElem);
    }, 50));
  }

  // Median über alle aktuell geladenen Karten der Spalte; läuft bei jeder neu geladenen Karte erneut
  function updateColumnAgeAverage(boardListElem) {
    if (!boardListElem) return;
    const now = Date.now();
    const cards = boardListElem.querySelectorAll('[data-ambient-entered-at]');
    const ages = [];
    cards.forEach(function (card) {
      ages.push(now - Number(card.getAttribute('data-ambient-entered-at')));
    });
    const avg = ages.length ? median(ages) : null; // Median: einzelne Ausreißer verfälschen den Wert nicht
    updateColumnAgeHeader(boardListElem, avg, cards.length);
    const highlight = Boolean(ageHighlightLookup[normalizeLabelNameForMatching(getColumnLabelText(boardListElem))]);

    cards.forEach(function (card) {
      const el = card.querySelector('.ambient-column-age');
      if (!el) return;
      const enteredAt = new Date(Number(card.getAttribute('data-ambient-entered-at')));
      const age = now - enteredAt.getTime();
      const aboveAvg = avg !== null && age > avg;
      el.querySelector('.ambient-column-age-text').textContent = formatDuration(age);
      const marked = highlight && aboveAvg;
      el.title = t('In dieser Spalte seit ') + enteredAt.toLocaleString(uiLocale()) +
        (marked ? t(' (länger als der Spalten-Median)') : '');
      const history = el.getAttribute('data-ambient-history');
      if (history) el.title += '\nVerlauf: ' + history;
      el.setAttribute('aria-label', el.title);
      card.toggleAttribute('data-ambient-above-avg', marked);
      setColumnAgeBorder(card, el.style.display !== 'none');
    });
  }

  function setColumnAgeBorder(cardElem, visible) {
    const marked = visible && cardElem.hasAttribute('data-ambient-above-avg');
    // box-shadow statt border: folgt dem Radius, kein Layout-Sprung
    cardElem.style.boxShadow = marked ? '0 0 0 2px #dc2626' : '';
  }

  function createColumnAvgElement(countBadge) {
    const el = document.createElement('span');
    el.className = 'ambient-column-avg gl-flex gl-items-center gl-whitespace-nowrap gl-text-subtle gl-text-sm gl-font-bold gl-mr-3';
    el.style.cursor = 'help';
    el.innerHTML = gitlabIconSvg('clock', 'gl-mr-2 gl-icon s14 gl-fill-current') + '<span></span>';
    countBadge.insertBefore(el, countBadge.firstChild);
    return el;
  }

  // Platzhalter für den Median im Spaltenkopf; verschwindet über updateColumnAgeHeader (Wert oder null)
  function showColumnAvgLoading(boardListElem) {
    if (!isFeatureOn('columnAvg')) return;
    const header = getBoardListHeaderElement(boardListElem);
    const countBadge = header && header.querySelector(SEL.issueCountBadge);
    if (!countBadge || countBadge.querySelector('.ambient-column-avg') || isVerticalText(header)) return;
    const el = createColumnAvgElement(countBadge);
    el.setAttribute('data-ambient-loading', '1');
    el.setAttribute('aria-hidden', 'true');
    el.lastChild.className = 'ambient-skeleton';
    applyStyles(el.lastChild, {display: 'inline-block', width: '32px', height: '12px', background: SKELETON_FILL});
  }

  function updateColumnAgeHeader(boardListElem, avg, count) {
    if (!isFeatureOn('columnAvg')) avg = null;
    const header = getBoardListHeaderElement(boardListElem);
    // Neben GitLabs Issue-Zähler, mit denselben Utility-Klassen wie der Zähler selbst
    const countBadge = header && header.querySelector(SEL.issueCountBadge);
    if (!countBadge) return;
    let el = countBadge.querySelector('.ambient-column-avg');
    if (avg === null || isVerticalText(header)) {
      if (el) el.remove();
      return;
    }
    if (!el) el = createColumnAvgElement(countBadge);
    if (el.hasAttribute('data-ambient-loading')) { // Platzhalter → echter Wert
      el.removeAttribute('data-ambient-loading');
      el.removeAttribute('aria-hidden');
      el.lastChild.className = '';
      el.lastChild.style.cssText = '';
      fadeIn(el);
    }
    el.lastChild.textContent = formatDuration(avg);
    el.title = 'Median-Verweildauer: So lange liegen die aktuell in dieser Spalte geladenen Tickets im Median schon ' +
      'hier (' + count + ' Tickets, gezählt ab dem letzten Hinzufügen des Spalten-Labels). ' +
      (ageHighlightLookup[normalizeLabelNameForMatching(getColumnLabelText(boardListElem))]
        ? 'Tickets über dem Median haben einen roten Rahmen.'
        : 'Roter Rahmen für Tickets über dem Median lässt sich in den Einstellungen pro Spalte aktivieren.');
  }

  // Board-Filter aus der URL → Parameter der Issues-API, damit die SP-Summe dieselben Tickets zählt wie das Board
  const BOARD_FILTER_TO_API = {
    'label_name[]': 'labels', 'not[label_name][]': 'not[labels]',
    milestone_title: 'milestone', 'not[milestone_title]': 'not[milestone]',
    assignee_username: 'assignee_username', 'assignee_username[]': 'assignee_username',
    'not[assignee_username][]': 'not[assignee_username]', assignee_id: 'assignee_id',
    author_username: 'author_username', 'not[author_username]': 'not[author_username]',
    search: 'search', my_reaction_emoji: 'my_reaction_emoji', weight: 'weight', iteration_id: 'iteration_id',
    confidential: 'confidential', 'types[]': 'issue_type'
  };

  // Query für alle Tickets einer Spalte: Label-Spalte → offen mit Label, Closed → geschlossen; plus Board-Filter
  function buildColumnIssueQuery(search, columnLabel) {
    const params = {state: [columnLabel ? 'opened' : 'closed']};
    if (columnLabel) params.labels = [columnLabel];
    new URLSearchParams(search).forEach(function (value, key) {
      const apiKey = BOARD_FILTER_TO_API[key];
      if (apiKey) (params[apiKey] = params[apiKey] || []).push(value);
    });
    return Object.keys(params).sort().map(function (key) {
      return encodeURIComponent(key) + '=' + encodeURIComponent(params[key].join(','));
    }).join('&');
  }

  const COLUMN_SP_MAX_PAGES = 10;
  const columnSpCache = {};

  // Alle Tickets der Spalte seitenweise laden (nicht nur die geladenen Karten) und SP aus den Titeln summieren
  function fetchColumnSp(projectPath, query) {
    return memoPromise(columnSpCache, projectPath + '?' + query, 5 * 60 * 1000, function () {
      const patterns = getEstimatePatterns();
      const total = {sp: 0, issues: 0, missing: 0, truncated: false, iids: [], msByIid: {}, closed: [], items: []}; // closed: SP je Ticket mit Schließzeit, für SP pro Zeitraum; items: SP je Ticket (at = closed_at, sonst updated_at)
      function loadPage(page) {
        return glApi(projectPath, '/issues?' + query + '&per_page=100&page=' + page, 'SP-Summe').then(function (issues) {
          issues.forEach(function (issue) {
            const estimate = parseEstimate(issue.title || '', patterns);
            total.issues++;
            total.iids.push(issue.iid);
            total.msByIid[issue.iid] = issue.milestone ? issue.milestone.title : ''; // auch Tickets ohne SP, für die Meilenstein-Zuordnung der Buchungen
            if (estimate.kind === 'sp') {
              const issueSp = parseFloat(estimate.label.replace(',', '.')) || 0;
              total.sp += issueSp;
              if (issue.closed_at) total.closed.push({sp: issueSp, at: Date.parse(issue.closed_at), iid: issue.iid});
              total.items.push({sp: issueSp, at: Date.parse(issue.closed_at || issue.updated_at), iid: issue.iid, ms: issue.milestone ? issue.milestone.title : '', closed: Boolean(issue.closed_at), labels: issue.labels || []});
            } else if (estimate.kind === 'none') total.missing++;
          });
          if (issues.length < 100) return total;
          // ponytail: max. 1000 Tickets pro Spalte (Closed ohne Filter), danach „≥“
          if (page >= COLUMN_SP_MAX_PAGES) {
            total.truncated = true;
            return total;
          }
          return loadPage(page + 1);
        });
      }
      return loadPage(1);
    });
  }

  // „Σ 13 SP“ neben GitLabs Zähler; Label-Spalten und Closed, Open nicht
  function updateColumnSp(boardListElem, header, projectSettings) {
    const countBadge = header.querySelector(SEL.issueCountBadge);
    if (!countBadge) return;
    let el = countBadge.querySelector('.ambient-column-sp');
    const columnLabel = header.querySelector(SEL.listTitleLabel) ? getColumnLabelText(boardListElem, header) : null;
    const isClosed = !columnLabel &&
      /^(closed|geschlossen)$/.test(normalizeListNameForMatching(getListNameFromBoardListElem(boardListElem, header)));
    // eingeklappt ist die Spalte nur ~40px breit, der Chip ragt dort heraus → ausblenden (bei Aufklappen neu aufgebaut)
    if (!isFeatureOn('columnSp') || !projectSettings.projectPath || (!columnLabel && !isClosed) || isVerticalText(header)) {
      if (el) el.remove();
      return;
    }
    // GitLabs Zähler im Schlüssel: Drag & Drop oder Filterwechsel ändert ihn → neu summieren
    const gitlabCount = Array.prototype.filter.call(countBadge.childNodes, function (node) {
      return !(node.classList && /\bambient-/.test(node.className));
    }).map(function (node) { return node.textContent; }).join('').trim();
    const query = buildColumnIssueQuery(window.location.search, columnLabel);
    const key = query + '|' + gitlabCount + '|' + (projectSettings.costShow ? 'c' + effectiveCostMode(projectSettings) + effectiveSpPrice(projectSettings) + 'f' + overheadFactorFor(projectSettings) : ''); // Modus und VP im Schlüssel, sonst bleibt der Header nach dem Umschalten alt
    if (el && el.getAttribute('data-ambient-key') === key) return;
    if (!el) {
      el = document.createElement('span');
      el.className = 'ambient-column-sp gl-flex gl-items-center gl-whitespace-nowrap gl-text-subtle gl-text-sm gl-font-bold gl-mr-3';
      el.style.cursor = 'help';
      countBadge.insertBefore(el, countBadge.firstChild);
    }
    el.setAttribute('data-ambient-key', key);
    fetchColumnSp(projectSettings.projectPath, query).then(function (total) {
      if (el.getAttribute('data-ambient-key') !== key) return; // inzwischen neu angestoßen
      const sp = Math.round(total.sp * 10) / 10;
      const spText = 'Σ ' + (total.truncated ? '≥ ' : '') + sp + ' SP';
      const baseTitle = 'Story Points aller ' + total.issues + ' Tickets dieser Spalte (auch nicht geladene, mit Board-Filtern)' +
        (total.missing ? ', ' + total.missing + ' ohne Schätzung' : '') +
        (total.truncated ? '. Nur die ersten ' + COLUMN_SP_MAX_PAGES * 100 + ' Tickets gezählt.' : '');
      // „Σ 12 SP · <echte Kosten> / <SP × VP>“; ohne VP nur die Kosten. Kosten kommen aus dem Fortschritts-Cache und trudeln nach: bei Cache-Schreibzugriffen nachziehen
      el._ambientUpdate = function () {
        const costOn = projectSettings.costShow && isFeatureOn('columnCost');
        const factor = overheadFactorFor(projectSettings);
        const price = costOn && effectiveSpPrice(projectSettings) ? effectiveSpPrice(projectSettings) / factor : null; // Grenze pro SP nach Overhead-Faktor
        const mc = costOn && projectSettings.costPeople.length ? milestoneCostFromCache(projectSettings, total.iids || [], effectiveCostMode(projectSettings)) : {covered: 0, cost: 0};
        el.textContent = spText;
        let title = baseTitle;
        if (mc.covered) {
          const partial = mc.covered < total.issues;
          const value = price ? sp * price : null;
          const costSpan = createTextSpan('· ' + (partial ? '≥ ' : '') + formatEuroShort(mc.cost, 1000));
          if (value) costSpan.className = costTone(mc.cost, value);
          el.appendChild(costSpan);
          if (value) el.appendChild(createTextSpan('/ ' + formatEuroShort(value, 1000)));
          title = 'Kosten ' + formatEuro(mc.cost) + (value ? ' von ' + formatEuro(value) + ' Wert (' + sp + ' SP × ' + formatEuro(price) + (factor > 1 ? ' = VP ' + formatEuro(effectiveSpPrice(projectSettings)) + ' ÷ Overhead-Faktor ' + factor.toLocaleString('de-DE') : '') + ')' : '') +
            ', aus den Buchungen von ' + mc.covered + ' von ' + total.issues + ' Tickets, deren Fortschritt geladen ist. ' + baseTitle;
        }
        el.title = title;
      };
      if (milestoneChips.indexOf(el) < 0) milestoneChips.push(el);
      el._ambientUpdate();
    }).catch(function (err) {
      warn('SP-Summe fehlgeschlagen:', err);
      el.remove();
    });
  }

  // Pro Board gepflegte verkaufte SP: [{name, sold, show}], name '' = gesamtes Projekt; kaputte Einträge fallen raus
  function normalizeMilestoneSp(raw) {
    return (Array.isArray(raw) ? raw : []).filter(function (entry) {
      return entry && typeof entry.name === 'string' && ((entry.sold !== '' && Number.isFinite(Number(entry.sold))) || Number(entry.budget) > 0); // ohne SP nur mit Budget (sold 0)
    }).map(function (entry) {
      return {name: entry.name.trim(), sold: Number(entry.sold) || 0, show: entry.show !== false, budget: Number(entry.budget) > 0 ? Number(entry.budget) : null,
        members: Array.isArray(entry.members) ? entry.members.map(function (m) { return String(m).trim(); }).filter(Boolean) : []}; // members: Gruppen-Eintrag über mehrere Meilensteine
    });
  }

  // Sichtbare Einträge; „nur Board-Filter“: von den Meilensteinen nur der in der URL gefilterte, „Gesamt“ bleibt
  function milestoneSpToShow(entries, search, filterOnly) {
    const wanted = new URLSearchParams(search).get('milestone_title');
    return entries.filter(function (entry) {
      return entry.show && (!filterOnly || !entry.name || entry.name === wanted);
    });
  }

  function milestoneSpQuery(name) {
    return (name ? 'milestone=' + encodeURIComponent(name) + '&' : '') + 'state=all';
  }

  // Gruppen-Eintrag („Verkaufsumfang Gen1 + Gen2“): Meilensteine, die er zusammenfasst, sonst null
  function entryMembers(projectSettings, name) {
    const entry = projectSettings.milestoneSp.filter(function (e) { return e.name === name; })[0];
    return entry && entry.members && entry.members.length ? entry.members : null;
  }

  // Gehört ein Ticket mit diesem Meilenstein zum Eintrag? Einzeln: derselbe Meilenstein, Gruppe: einer ihrer Meilensteine
  function msMatches(projectSettings, name, ms) {
    const members = entryMembers(projectSettings, name);
    return members ? members.indexOf(ms) >= 0 : ms === name;
  }

  // SP-Summe eines Eintrags: bei einer Gruppe die zusammengelegten Abfragen ihrer Meilensteine
  function fetchEntrySp(projectSettings, entry) {
    if (!entry.members || !entry.members.length) return fetchColumnSp(projectSettings.projectPath, milestoneSpQuery(entry.name));
    return Promise.all(entry.members.map(function (n) { return fetchColumnSp(projectSettings.projectPath, milestoneSpQuery(n)); })).then(function (parts) {
      const total = {sp: 0, issues: 0, missing: 0, truncated: false, iids: [], msByIid: {}, closed: [], items: []};
      parts.forEach(function (r) {
        total.sp += r.sp; total.issues += r.issues; total.missing += r.missing; total.truncated = total.truncated || r.truncated;
        total.iids = total.iids.concat(r.iids); total.closed = total.closed.concat(r.closed); total.items = total.items.concat(r.items);
        Object.assign(total.msByIid, r.msByIid);
      });
      return total;
    });
  }

  const milestoneChips = []; // Chips mit _ambientUpdate, für das Nachziehen der Kosten
  let milestoneChipTimer = null;

  function scheduleMilestoneChipRefresh() {
    if (milestoneChipTimer || !milestoneChips.length) return;
    milestoneChipTimer = setTimeout(function () {
      milestoneChipTimer = null;
      for (let i = milestoneChips.length - 1; i >= 0; i--) {
        if (!milestoneChips[i].isConnected) milestoneChips.splice(i, 1);
        else milestoneChips[i]._ambientUpdate();
      }
    }, 400);
  }

  // Kosten des Meilensteins aus dem Fortschritts-Cache (nur Tickets, deren Buchungen schon geladen wurden): {cost, covered}
  function milestoneCostFromCache(projectSettings, iids, mode) {
    const wanted = {};
    iids.forEach(function (iid) { wanted[iid] = true; });
    const suffix = '|' + (projectSettings.projectKey || projectSettings.projectPath) + ':';
    const rates = readInternalRates(projectSettings.projectKey);
    const seen = {};
    let cost = 0;
    Object.keys(progressCache).forEach(function (key) {
      const at = key.lastIndexOf(suffix);
      const iid = at >= 0 ? key.slice(at + suffix.length) : '';
      const data = progressCache[key] && progressCache[key].data;
      if (!wanted[iid] || seen[iid] || !data || !data.hoursByEmployee) return;
      seen[iid] = true;
      cost += computeTicketCost(data.hoursByEmployee, projectSettings.costPeople, rates, mode || 'internal').cost;
    });
    return {cost: cost, covered: Object.keys(seen).length};
  }

  // „ (48 %)“ für x von y; leer ohne Nenner
  function percentOf(part, whole) {
    return whole > 0 ? ' (' + Math.round(part / whole * 100) + ' %)' : '';
  }

  // Gesamtkosten des Projekts laut Portal (alle Buchungen, auch ohne Ticket), 30 min gecacht im financeStore
  function fetchProjectTotalCost(projectSettings) {
    const store = financeStore[projectSettings.projectId] || (financeStore[projectSettings.projectId] = {loaded: null, monthData: null});
    const finance = store.loaded && Date.now() - store.loaded.at < FINANCE_CACHE_MS ? Promise.resolve(store.loaded.data) : fetchProjectFinance(projectSettings).then(function (data) {
      store.loaded = {data: data, at: Date.now()};
      return data;
    });
    return finance.then(function (data) {
      // Portal-Zahl hat Vorrang: Gesamtbudget − Restbudget = alle Kosten (kalkulatorisch), ohne Lücken bei unbekannten Rollen
      const full = data.accumulated !== null ? data.accumulated : data.budget;
      if (full !== null && data.residual !== null) return {total: Math.round((full - data.residual) * 100) / 100, unpriced: [], fromPortal: true};
      const mode = financeCostMode(projectSettings, Boolean(data.quota));
      const model = buildFinanceRows(data.hours, projectSettings.costPeople, projectSettings.costRoleOverrides, readInternalRates(projectSettings.projectKey), mode);
      return {total: model.total, unpriced: model.rows.filter(function (r) { return r.cost === null; }).map(function (r) { return r.name; })};
    });
  }

  const PER_SP_MIN_SP = 10; // darunter ist Kosten ÷ SP kaum aussagekräftig
  const closedTicketCache = {};
  let financeTokenToastShown = false;

  // „Fertig“-Tickets mit SP samt gebuchten Stunden: geschlossene plus offene mit einem der Fertig-Labels (z. B. „Closed this sprint“), je IID einmal.
  // Stunden aus dem Fortschritts-Cache, sonst Portal; 5 Minuten gemerkt
  function loadClosedTickets(projectSettings) {
    const hasToken = Boolean(getApiToken()) && !apiEndpointMissing; // ohne Token keine Einzelabfragen (HTML-Weg läuft aus): nur Tickets aus dem Cache
    const labels = projectSettings.doneLabels || [];
    return memoPromise(closedTicketCache, (projectSettings.projectKey || projectSettings.projectPath) + '|' + hasToken + '|' + labels.join(','), 5 * 60 * 1000, function () {
      const queries = [buildColumnIssueQuery('', null)].concat(labels.map(function (label) { return buildColumnIssueQuery('', label); }));
      return Promise.all(queries.map(function (q) { return fetchColumnSp(projectSettings.projectPath, q); })).then(function (results) {
        const byIid = {};
        results.forEach(function (r, qi) { r.items.forEach(function (c) { if (c.sp > 0 && !byIid[c.iid]) { c.src = qi ? labels[qi - 1] : ''; byIid[c.iid] = c; } }); }); // src: '' = geschlossen, sonst das Done-Label
        const all = Object.keys(byIid).map(function (iid) { return byIid[iid]; }).sort(function (a, b) { return b.at - a.at; });
        // ponytail: höchstens 300 Tickets nachladen (je eine Portal-Anfrage ohne API-Token); mehr, wenn gebraucht
        const list = all.slice(0, 300);
        const closed = {truncated: results.some(function (r) { return r.truncated; }), closed: all};
        let needsToken = false;
        return Promise.all(list.map(function (c) {
          const make = function (hours) { return {iid: c.iid, sp: c.sp, at: c.at, ms: c.ms, src: c.src, hours: hours}; };
          const key = buildProgressCacheKey(projectSettings, c.iid);
          const url = buildPortalUrl(projectSettings, c.iid);
          const cached = key && getProgressCacheEntry(key);
          if (cached) return Promise.resolve(make(cached.notFound ? {} : cached.hoursByEmployee || {}));
          if (!url || !key) return Promise.resolve(make(null));
          if (!hasToken) { needsToken = true; return Promise.resolve(make(null)); }
          return loadProgressData(url, c.iid).then(function (d) {
            setProgressCacheEntry(key, d || NOT_FOUND_SENTINEL, d ? undefined : NOT_FOUND_TTL_MS);
            return make(d ? d.hoursByEmployee || {} : {});
          }, function () { return make(null); });
        })).then(function (tickets) { if (needsToken && !financeTokenToastShown) { // einmal pro Seitenaufruf, die Kacheln zeigen den Grund zusätzlich
          financeTokenToastShown = true;
          showToast({variant: 'warning', text: 'Manche Finanzwerte (Kosten pro SP, Nicht zugeordnet) fehlen, weil kein API-Token gesetzt ist. Bitte unter Zahnrad → Portal-Verbindung eintragen.'});
        }
        return {tickets: tickets, needsToken: needsToken, truncated: closed.truncated || closed.closed.length > list.length}; });
      });
    });
  }

  // „Closed this sprint, QA“ → ['Closed this sprint', 'QA']
  function parseDoneLabels(raw) {
    return String(raw || '').split(',').map(function (l) { return l.trim(); }).filter(Boolean);
  }

  function clampPercent(raw) {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
  }

  // Fertige SP plus anteilig die SP in PO Review (Gewichtung in %), auf eine Nachkommastelle
  function weightedDoneSp(done, review, percent) {
    return Math.round((done + review * clampPercent(percent) / 100) * 10) / 10;
  }

  const poReviewCache = {};

  // Offene Tickets mit Label „PO Review“ und SP (ohne die mit Fertig-Label), meilensteinunabhängig: [{iid, sp, ms}]
  function fetchPoReviewItems(projectSettings) {
    return memoPromise(poReviewCache, (projectSettings.projectKey || projectSettings.projectPath) + '|' + projectSettings.doneLabels.join(','), 5 * 60 * 1000, function () {
      return fetchColumnSp(projectSettings.projectPath, buildColumnIssueQuery('', 'PO Review')).then(function (r) {
        return r.items.filter(function (i) {
          return !i.labels.some(function (l) { return projectSettings.doneLabels.indexOf(l) >= 0; });
        }).map(function (i) { return {iid: i.iid, sp: i.sp, ms: i.ms}; });
      });
    });
  }

  // Summe der SP in PO Review; mit Eintragsname nur Tickets dieses Meilensteins (bzw. der Gruppe) oder ohne Meilenstein
  function sumPoReviewSp(projectSettings, items, name) {
    return Math.round(items.reduce(function (sum, i) {
      return !name || msMatches(projectSettings, name, i.ms) || !i.ms ? sum + i.sp : sum;
    }, 0) * 10) / 10;
  }

  function fetchPoReviewSp(projectSettings, name) {
    return fetchPoReviewItems(projectSettings).then(function (items) { return sumPoReviewSp(projectSettings, items, name); });
  }

  // Ticket-Stunden der PO-Review-Tickets eines Eintrags (aus dem Fortschritts-Cache, sonst je eine Portal-Anfrage): [{sp, hours}] für den Overhead-Faktor
  function loadPoReviewTickets(projectSettings, name) {
    const hasToken = Boolean(getApiToken()) && !apiEndpointMissing;
    return fetchPoReviewItems(projectSettings).then(function (items) {
      return Promise.all(items.filter(function (i) { return i.sp > 0 && (!name || msMatches(projectSettings, name, i.ms) || !i.ms); }).map(function (i) {
        const make = function (hours) { return {sp: i.sp, at: Date.now(), hours: hours}; };
        const key = buildProgressCacheKey(projectSettings, i.iid);
        const url = buildPortalUrl(projectSettings, i.iid);
        const cached = key && getProgressCacheEntry(key);
        if (cached) return Promise.resolve(make(cached.notFound ? {} : cached.hoursByEmployee || {}));
        if (!url || !key || !hasToken) return Promise.resolve(make(null));
        return loadProgressData(url, i.iid).then(function (d) {
          setProgressCacheEntry(key, d || NOT_FOUND_SENTINEL, d ? undefined : NOT_FOUND_TTL_MS);
          return make(d ? d.hoursByEmployee || {} : {});
        }, function () { return make(null); });
      }));
    });
  }

  const genWindowCache = {};

  const milestoneDatesCache = {};

  // Start und Fälligkeit des Meilensteins aus GitLab: {from, due} in ms (null, wenn nicht gesetzt)
  function fetchMilestoneDates(projectSettings, name) {
    const members = entryMembers(projectSettings, name);
    if (members) { // Gruppe: frühester Start bis späteste Fälligkeit ihrer Meilensteine
      return Promise.all(members.map(function (n) { return fetchMilestoneDates(projectSettings, n); })).then(function (all) {
        const froms = all.map(function (d) { return d.from; }).filter(Boolean);
        const dues = all.map(function (d) { return d.due; }).filter(Boolean);
        return {from: froms.length ? Math.min.apply(null, froms) : null, due: dues.length ? Math.max.apply(null, dues) : null};
      });
    }
    return memoPromise(milestoneDatesCache, (projectSettings.projectKey || projectSettings.projectPath) + '|' + name, FINANCE_CACHE_MS, function () {
      return glApi(projectSettings.projectPath, '/milestones?title=' + encodeURIComponent(name) + '&include_parent_milestones=true&per_page=20', 'Meilenstein-Zeitraum').then(function (list) {
        const ms = (list || []).filter(function (m) { return m.title === name; })[0];
        return {from: ms && ms.start_date ? Date.parse(ms.start_date + 'T00:00:00') : null, due: ms && ms.due_date ? Date.parse(ms.due_date + 'T23:59:59') : null};
      });
    });
  }

  // Alle Projektkosten im Zeitfenster eines Meilensteins (Start- bis Fälligkeitsdatum aus GitLab, höchstens bis heute): {cost, from, to}
  function fetchMilestoneWindowCost(projectSettings, name) {
    return memoPromise(genWindowCache, (projectSettings.projectKey || projectSettings.projectPath) + '|' + name + '|' + effectiveCostMode(projectSettings), FINANCE_CACHE_MS, function () {
      return fetchMilestoneDates(projectSettings, name).then(function (dates) {
        if (!dates.from) throw new Error('Meilenstein hat kein Startdatum');
        const from = dates.from;
        const to = Math.min(dates.due || Date.now(), Date.now());
        // Ticket-Buchungen (#123) nur von Tickets dieses Meilensteins oder ohne Meilenstein; PO, SCRUM, Meetings bleiben komplett. Ohne Ticketliste (kein Token) unverändert
        const msOf = fetchColumnSp(projectSettings.projectPath, 'state=all').then(function (all) {
          const map = {};
          Object.keys(all.msByIid).forEach(function (iid) { map['#' + iid] = all.msByIid[iid]; });
          return map;
        }, function () { return null; });
        return Promise.all([fetchTimesheetRows(projectSettings, monthKeyOf(from), monthKeyOf(to)), msOf]).then(function (res) {
          const ms = res[1];
          const rows = ms ? res[0].filter(function (r) { return !/^#\d+$/.test(r.tag || '') || !ms[r.tag] || msMatches(projectSettings, name, ms[r.tag]); }) : res[0];
          const paths = rows.map(function (r) { return r.path; }).filter(function (path, i, all) { return path && all.indexOf(path) === i; });
          return Promise.all(paths.map(function (path) {
            return fetchLevelHistory(projectSettings, path).then(function (history) { return [path, history]; });
          })).then(function (pairs) {
            const histories = {};
            pairs.forEach(function (pair) { histories[pair[0]] = pair[1]; });
            const inside = rows.filter(function (r) { return r.ts >= from && r.ts <= to; });
            const mode = effectiveCostMode(projectSettings);
            const rates = readInternalRates(projectSettings.projectKey);
            const tags = {}; // je Buchungslabel (#123, #SCRUM, …) Stunden und Kosten im Fenster, für die Rechenzeilen im Tooltip
            const byTag = {};
            inside.forEach(function (r) { (byTag[r.tag || 'ohne Label'] = byTag[r.tag || 'ohne Label'] || []).push(r); });
            Object.keys(byTag).forEach(function (tag) {
              const report = buildMonthReport(byTag[tag], histories, projectSettings.costPeople, projectSettings.costRoleOverrides, rates, mode);
              const e = tags[tag] = {hours: 0, cost: 0, missing: false};
              Object.keys(report.months).forEach(function (m) {
                e.hours += report.months[m].hours;
                e.cost += report.months[m].cost;
                Object.keys(report.months[m].persons).forEach(function (n) { e.missing = e.missing || report.months[m].persons[n].missing; });
              });
            });
            return {scoped: Boolean(ms), cost: costInWindow(rows, histories, projectSettings.costPeople, projectSettings.costRoleOverrides, rates, mode, from, to), tags: tags, from: from, to: to};
          });
        });
      });
    });
  }

  function milestoneSpLabel(entry) {
    return entry.name || 'Gesamt';
  }

  // „M1: 11 / 10 SP“ hinter den Breadcrumbs: SP aller Tickets des Meilensteins (offen und geschlossen) gegen die verkaufte Zahl
  function updateMilestoneSpChip(projectSettings) {
    let el = document.getElementById('ambient-milestone-sp');
    const wrapper = document.querySelector(SEL.breadcrumbsWrapper);
    const entries = !isFeatureOn('milestoneSp') || !wrapper || !projectSettings.projectPath ? [] :
      milestoneSpToShow(projectSettings.milestoneSp, window.location.search, projectSettings.milestoneSpFilterOnly);
    if (!entries.length) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'ambient-milestone-sp';
    }
    const anchor = document.getElementById('js-my-mr-links') || document.getElementById('ambient-progress-toolbar');
    if (anchor && anchor.parentNode === wrapper) {
      if (el.nextSibling !== anchor) wrapper.insertBefore(el, anchor);
    } else if (el.parentNode !== wrapper) {
      wrapper.appendChild(el);
    }
    const key = JSON.stringify(entries) + [projectSettings.costShow, isFeatureOn('milestoneCost'), projectSettings.costSplit, effectiveSpPrice(projectSettings), effectiveCostMode(projectSettings)].join('|') + (projectSettings.costPeople.length);
    if (el.getAttribute('data-ambient-key') === key) return;
    el.setAttribute('data-ambient-key', key);
    el.textContent = '';
    entries.forEach(function (entry) {
      const chip = document.createElement('span');
      chip.className = 'ambient-milestone-sp-chip';
      chip.appendChild(createTextSpan(milestoneSpLabel(entry) + ' …', {}));
      chip.firstChild.className = 'ambient-ms-part ambient-ms-name';
      chip.addEventListener('click', function () { // neu laden statt 5 Minuten Cache abzuwarten
        (entry.members && entry.members.length ? entry.members : [entry.name]).forEach(function (n) { delete columnSpCache[projectSettings.projectPath + '?' + milestoneSpQuery(n)]; });
        el.removeAttribute('data-ambient-key');
        if (rescanHook) rescanHook();
      });
      el.appendChild(chip);
      fetchEntrySp(projectSettings, entry).then(function (total) {
        if (chip.parentNode !== el) return; // inzwischen neu aufgebaut
        const sp = Math.round(total.sp * 10) / 10;
        const hasSold = entry.sold > 0; // Eintrag nur mit Budget: keine verkauften SP, nur die SP im Board
        chip.classList.toggle('is-over', hasSold && sp > entry.sold);
        chip.classList.toggle('is-equal', hasSold && sp === entry.sold);
        const spText = (total.truncated ? '≥ ' : '') + sp + (hasSold ? ' / ' + entry.sold : '') + ' SP';
        const baseTitle = sp + ' SP im Board (' + total.issues + ' Tickets, offen und geschlossen' + (entry.name ? '' : ', ganzes Projekt') + ')' + (hasSold ? ' von ' + entry.sold + ' verkauften SP' : '') +
          (!hasSold ? '' : sp > entry.sold ? ': ' + Math.round((sp - entry.sold) * 10) / 10 + ' SP zu viel' :
            sp < entry.sold ? ': noch ' + Math.round((entry.sold - sp) * 10) / 10 + ' SP frei' : '') +
          (total.missing ? '. ' + total.missing + ' Tickets ohne Schätzung' : '');
        // Kosten kommen aus dem Fortschritts-Cache und trudeln nach dem Chip ein: bei jedem neuen Eintrag nachziehen
        chip._ambientUpdate = function () {
          let costText = '';
          let costTitle = '';
          let costCost = 0;
          let costWhy = '';
          let costRevenue = 0;
          const price = effectiveSpPrice(projectSettings);
          const totalBudget = !entry.name && entry.budget; // Portal-Zahl braucht weder Personentabelle noch Sätze
          if (projectSettings.costShow && isFeatureOn('milestoneCost') && ((price && entry.sold > 0) || entry.budget) && (projectSettings.costPeople.length || totalBudget)) {
            const mc = milestoneCostFromCache(projectSettings, total.iids, effectiveCostMode(projectSettings));
            const allFail = !entry.name && entry.budget && chip._allFail;
            const allIn = !entry.name && entry.budget && chip._allCost !== undefined; // „Gesamt“ mit Budget: alle Portal-Buchungen, auch ohne Ticket
            if (mc.covered || allIn) { // allFail: nur Ticket-Kosten, aber sichtbar markiert
              const spent = allIn ? chip._allCost : mc.cost;
              const unpriced = allIn ? chip._allUnpriced || [] : [];
              const target = entry.budget || entry.sold * price; // Budget schlägt Erlös aus verkauften SP
              costCost = spent;
              costRevenue = target;
              costWhy = entry.budget ? 'Budget ' + formatEuro(entry.budget) + ' (von dir pro Eintrag in den Einstellungen unter „Verkaufte SP“ eingetragen). Gebucht: ' + formatEuro(spent) + (allIn ? ' ' + (chip._allFromPortal ? 'laut Portal (Gesamtbudget − Restbudget, kalkulatorisch)' : 'aus allen Portal-Buchungen des Projekts') + ', auch ohne Ticket' + (mc.covered ? '; davon \uD83C\uDFAB ' + formatEuro(mc.cost) + ' auf Tickets (' + mc.covered + ' von ' + total.issues + ' Tickets mit geladenen Buchungen).' : '.') : ' aus den Ticket-Buchungen' + (entry.name ? ' dieses Meilensteins; Buchungen ohne Ticket sind nicht dabei.' : '.')) :
                'Erlös ' + formatEuro(target) + ' = ' + entry.sold + ' verkaufte SP × ' + formatEuro(price) + ' Verkaufspreis pro SP (VP, aus den Einstellungen). Gebucht: ' + formatEuro(spent) + ' aus den Ticket-Buchungen' + (entry.name ? ' dieses Meilensteins.' : '.');
              if (allFail) costWhy += ' ACHTUNG: nur Ticket-Kosten, Portal nicht ladbar (' + allFail + ').';
              // kurz im Chip, Details im Tooltip: ⚠️ = Zahl unvollständig, 🎫 = nur Ticket-Buchungen
              costText = (projectSettings.costSplit || entry.budget ? formatEuroShort(spent, 1000) + ' / ' + formatEuroShort(target, 1000) + percentOf(spent, target) + (unpriced.length || allFail ? ' \u26A0\uFE0F' : '') + (entry.name && entry.budget ? ' \uD83C\uDFAB' : '') : marginLabel(effectiveCostMode(projectSettings)) + ' ' + formatSignedEuro(target - spent));
              if (unpriced.length) costWhy += ' ACHTUNG: ' + unpriced.join(', ') + ' ' + (unpriced.length === 1 ? 'hat' : 'haben') + ' Stunden gebucht, aber keine Rolle/keinen Satz: nicht eingerechnet, die Summe ist zu niedrig. Rolle im Finanz-Dashboard zuweisen.';
              costTitle = '. Kosten bisher (' + (effectiveCostMode(projectSettings) === 'external' ? 'extern' : 'intern') + ') ' + formatEuro(spent) + ' von ' + formatEuro(target) + (entry.budget ? ' Budget' : ' Erlös') +
                (allIn ? ', aus allen Portal-Buchungen des Projekts (auch ohne Ticket)' : ' (' + marginLabel(effectiveCostMode(projectSettings)) + ' ' + formatSignedEuro(target - spent) +
                '), aus den Buchungen von ' + mc.covered + ' von ' + total.issues + ' Tickets, deren Fortschritt geladen ist' + (entry.budget ? '; Buchungen ohne Ticket sind nicht dabei' : ''));
            }
          }
          // zwei Segmente wie ein GitLab-Badge: Name, SP, (Kosten mit Ampel-Hintergrund)
          chip.textContent = '';
          const namePart = createTextSpan(milestoneSpLabel(entry));
          namePart.className = 'ambient-ms-part ambient-ms-name';
          const spPart = createTextSpan(spText);
          spPart.className = 'ambient-ms-part ambient-ms-sp';
          chip.appendChild(namePart);
          chip.appendChild(spPart);
          if (costText) {
            const figure = createTextSpan(costText);
            figure.className = 'ambient-ms-part ambient-ms-cost ' + costTone(costCost, costRevenue);
            figure.title = costWhy;
            chip.appendChild(figure);
          } else if (entry.budget) { // Budget gepflegt, aber nichts anzeigbar: sichtbar sagen warum statt still wegzulassen
            const hidden = !(projectSettings.costShow && isFeatureOn('milestoneCost'));
            const why = chip._allFail ? 'Portal: ' + chip._allFail : hidden ? 'Kosten anzeigen ist aus' : '';
            if (why) {
              const warnPart = createTextSpan('\u26A0\uFE0F Budget ' + formatEuro(entry.budget) + ' ohne Kosten (' + why + ')');
              warnPart.className = 'ambient-ms-part ambient-ms-cost ambient-cost-over';
              chip.appendChild(warnPart);
            }
          }
          if (chip._perSp) { // Kosten pro SP der fertigen Tickets dieses Eintrags, Ampel gegen den VP
            const perSpPart = createTextSpan(chip._perSp.text);
            perSpPart.className = 'ambient-ms-part ambient-ms-persp ' + chip._perSp.tone;
            perSpPart.title = chip._perSp.title;
            chip.appendChild(perSpPart);
          }
          chip.title = baseTitle + costTitle + '. Klick: neu laden.';
        };
        milestoneChips.push(chip);
        chip._ambientUpdate();
        if (projectSettings.costShow && isFeatureOn('milestoneCost') && projectSettings.costPeople.length) {
          const mine = {};
          total.iids.forEach(function (iid) { mine[iid] = true; });
          // Ticket-€/SP: Buchungen auf den fertigen Tickets ÷ deren SP. Bei „Gesamt“ zusätzlich Voll-€/SP: alle Projektkosten (auch PO, SCRUM, Meetings) ÷ fertige SP, gegen den VP die ehrlichere Zahl
          chip._updatePerSp = function () {
            const d = chip._perSpSt;
            if (d) {
              const price = effectiveSpPrice(projectSettings);
              const st = d.st;
              const bd = perSpBreakdown(projectSettings, entry.name, d, chip._genCost, chip._genFail);
              if (bd.state) chip._perSp = {text: '— €/SP', tone: '', title: bd.title};
              else {
                const perSp = bd.perSp;
                const full = bd.full;
                if (full > 0 && st.cost > 0 && st.sp > 0) { // Overhead-Faktor für Karten und Spalten-Header, bei Änderung neu zeichnen
                  const fkey = projectSettings.projectKey || projectSettings.projectPath;
                  const w = clampPercent(projectSettings.poReviewWeight) / 100; // Ticket-Seite wie die Voll-Seite: PO-Review-Tickets mit Kosten und SP anteilig
                  const rv = d.review && w > 0 ? d.review : {sp: 0, cost: 0};
                  const factor = Math.min(20, Math.max(1, Math.round(full / ((st.cost + w * rv.cost) / (st.sp + w * rv.sp)) * 10) / 10));
                  const byMs = overheadFactors[fkey] || (overheadFactors[fkey] = {});
                  if (byMs[entry.name] !== factor) {
                    byMs[entry.name] = factor;
                    setTimeout(function () {
                      rerenderProgressFromCache();
                      document.querySelectorAll(SEL.detailWrapper).forEach(function (w) { delete w.dataset.ambientProgressIssueIid; }); // Ticketdetail neu zeichnen
                      if (rescanHook) rescanHook();
                    }, 0);
                  }
                }
                chip._perSp = {text: '\uD83D\uDEE0\uFE0F ' + formatEuroShort(perSp, 100000) + (full ? ' · \uD83D\uDCB0 ' + formatEuroShort(full, 100000) : '') + '/SP', tone: costTone(full || perSp, price), title: bd.title};
              }
            }
            chip._ambientUpdate();
          };
          loadClosedTickets(projectSettings).then(function (data) {
            const own = data.tickets.filter(function (t) { return mine[t.iid]; });
            chip._perSpSt = {needsToken: data.needsToken, all: data.tickets, own: own, st: closedTicketStats(own, null, null, projectSettings.costPeople, readInternalRates(projectSettings.projectKey), effectiveCostMode(projectSettings))};
            chip._updatePerSp();
            if (projectSettings.poReviewWeight > 0 && entry.name) fetchPoReviewSp(projectSettings, entry.name).then(function (r) { chip._perSpSt.reviewSp = r; chip._updatePerSp(); }, function () {});
            if (projectSettings.poReviewWeight > 0 && entry.name) loadPoReviewTickets(projectSettings, entry.name).then(function (list) { chip._perSpSt.review = closedTicketStats(list, null, null, projectSettings.costPeople, readInternalRates(projectSettings.projectKey), effectiveCostMode(projectSettings)); chip._updatePerSp(); }, function () {});
            if (entry.name) { // Voll-€/SP braucht das Zeitfenster des Meilensteins
              fetchMilestoneWindowCost(projectSettings, entry.name).then(function (r) { chip._genCost = r; chip._updatePerSp(); })
                .catch(function (err) { chip._genFail = (err && err.message) || 'unbekannt'; chip._updatePerSp(); });
            }
          }).catch(function (err) { warn('Kosten pro SP (Chip) fehlgeschlagen:', err); });
        }
        if (!entry.name && entry.budget && projectSettings.costShow && isFeatureOn('milestoneCost')) {
          fetchProjectTotalCost(projectSettings).then(function (result) {
            chip._allCost = result.total;
            chip._allUnpriced = result.unpriced;
            chip._allFromPortal = result.fromPortal;
            chip._ambientUpdate();
          }).catch(function (err) {
            warn('Gesamtkosten für das Budget nicht ladbar:', err);
            chip._allFail = (err && err.message) || 'unbekannt';
            chip._ambientUpdate();
          });
        }
      }).catch(function (err) {
        warn('Meilenstein-SP fehlgeschlagen:', err);
        if (chip.parentNode === el) { chip.textContent = ''; const failed = createTextSpan(milestoneSpLabel(entry) + ': ?'); failed.className = 'ambient-ms-part ambient-ms-name'; chip.appendChild(failed); }
      });
    });
  }

  function fetchAndDisplayColumnAge(projectSettings, issueIid, cardElem, listName) {
    const projectPath = projectSettings && projectSettings.projectPath;
    if (!projectPath || !issueIid || !cardElem || !listName) return;
    // Per Drag & Drop verschobene Karte: GitLab schreibt das Label-Event kurz nach dem Drop → kurz warten
    const moved = cardElem.hasAttribute('data-ambient-moved');
    cardElem.removeAttribute('data-ambient-moved');
    showColumnAgeLoading(cardElem);
    showColumnAvgLoading(cardElem.closest(SEL.boardList));
    const run = function () {
      loadColumnEnteredAt(projectPath, issueIid, listName)
        .then(function (enteredAt) {
          if (!isCardInActiveColumn(cardElem)) return;
          injectColumnAgeIntoCard(cardElem, enteredAt || (moved ? new Date() : null));
        })
        .catch(function (err) {
          clearColumnAgeLoading(cardElem);
          scheduleColumnAgeAverage(cardElem.closest(SEL.boardList));
          error('Label-Events konnten nicht geladen werden für', projectPath, issueIid, err);
        });
    };
    if (moved) {
      setTimeout(run, 2000);
    } else {
      run();
    }
  }

  function injectMrBadgeIntoCard(cardElem, matches, projectPath, issueIid) {
    const footer = cardElem.querySelector(SEL.cardFooter);
    if (!footer) return;
    const existing = footer.querySelector('.ambient-mr-badge');
    if (existing) existing.remove();
    if (!matches.length) return;

    const el = document.createElement('a');
    el.className = 'ambient-mr-badge' + (existing ? '' : ' ambient-fade-in');
    const multiple = matches.length > 1;
    el.title = multiple
      ? matches.map(function (m) { return '!' + m.iid + ' ' + m.title; }).join('\n')
      : matches[0].title;
    if (multiple) {
      // Mehrere MRs: Klick öffnet ein Dropdown mit allen MRs (statt einer Suche)
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.style.cursor = 'pointer';
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          el.click();
        }
      });
      attachDropdownMenu(el, function () {
        return matches.map(function (m) {
          return {
            label: m.title,
            sub: '!' + m.iid + (m.state === 'merged' ? ' · merged' : ''),
            onSelect: function () { openExternal(m.web_url); },
            onMiddleSelect: function () { openExternal(m.web_url); }
          };
        });
      }, 'Merge Requests');
    } else {
      const targetUrl = matches[0].web_url;
      el.href = targetUrl;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
      el.addEventListener(
        'click',
        function (ev) {
          if (ev.target.closest && ev.target.closest('.ambient-mr-reviewer-placeholder')) {
            return;
          }
          ev.stopPropagation();
          ev.preventDefault();
          openExternal(targetUrl);
        },
        true
      );
    }
    const numberElem = footer.querySelector(SEL.cardNumber);
    const matchedColor = numberElem ? getComputedStyle(numberElem).color : 'inherit';
    const allMerged = matches.every(function (m) { return m.state === 'merged'; });
    const badgeColor = allMerged ? '#8e8e93' : matchedColor;

    applyStyles(el, {
      position: 'relative',
      zIndex: multiple ? '25' : '',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '2px',
      height: '20px',
      color: badgeColor,
      textDecoration: 'none'
    });
    if (allMerged) el.classList.add('ambient-mr-badge-merged');

    const icon = document.createElement('span');
    icon.innerHTML = mergeRequestIconSvg();
    applyStyles(icon, {width: '16px', height: '16px', display: 'inline-flex'});
    el.appendChild(icon);

    if (matches.length === 1) {
      const numberText = document.createElement('span');
      numberText.textContent = '!' + matches[0].iid;
      applyStyles(numberText, getIssueNumberFontStyles(footer));
      el.appendChild(numberText);
    }

    if (multiple) {
      const badge = document.createElement('span');
      badge.textContent = String(matches.length);
      applyStyles(badge, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: '14px',
        height: '14px',
        padding: '0 3px',
        borderRadius: '7px',
        background: allMerged ? '#8e8e93' : '#3b82f6',
        color: '#fff',
        fontSize: '9px',
        fontWeight: '700',
        lineHeight: '14px',
        textAlign: 'center'
      });
      el.appendChild(badge);
    }

    if (allMerged) {
      const checkmark = document.createElement('span');
      checkmark.textContent = '✓';
      checkmark.title = t('Gemerged');
      applyStyles(checkmark, {fontSize: '12px', fontWeight: '700', lineHeight: '1'});
      el.appendChild(checkmark);
    }

    if (!allMerged && matches.length === 1 && isFeatureOn('mrAvatars')) {
      const assignee = matches[0].assignee;
      const reviewers = matches[0].reviewers || [];

      const avatarRow = document.createElement('span');
      applyStyles(avatarRow, {display: 'inline-flex', alignItems: 'center', marginLeft: '2px', cursor: 'default'});

      function appendAvatar(user, label, overlap) {
        const avatar = document.createElement('img');
        avatar.src = user.avatar_url;
        avatar.alt = user.name || user.username || label;
        avatar.title = label + ': ' + (user.name || user.username);
        applyStyles(avatar, {
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          marginLeft: overlap ? '-4px' : '0',
          position: 'relative',
          zIndex: overlap ? '1' : '0',
          border: '1px solid ' + matchedColor,
          boxSizing: 'border-box',
          cursor: 'default'
        });
        avatarRow.appendChild(avatar);
      }

      function appendPlaceholder(label, overlap, onClick) {
        const placeholder = document.createElement('span');
        if (onClick) placeholder.className = 'ambient-mr-reviewer-placeholder';
        placeholder.title = onClick ? t('Mich als Reviewer zuweisen') : 'Kein ' + label + ' zugewiesen';
        applyStyles(placeholder, {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          marginLeft: overlap ? '-4px' : '0',
          position: 'relative',
          zIndex: overlap ? '1' : '0',
          background: '#8e8e93',
          color: '#fff',
          fontSize: '10px',
          fontWeight: '700',
          lineHeight: '1',
          border: '1px solid ' + matchedColor,
          boxSizing: 'border-box',
          cursor: onClick ? 'pointer' : 'default'
        });
        placeholder.textContent = '?';
        if (onClick) {
          placeholder.addEventListener(
            'click',
            function (ev) {
              ev.stopPropagation();
              ev.preventDefault();
              onClick();
            },
            true
          );
        }
        avatarRow.appendChild(placeholder);
      }

      if (assignee) {
        appendAvatar(assignee, 'Assignee', false);
      } else {
        appendPlaceholder('Assignee', false);
      }

      if (reviewers.length) {
        reviewers.forEach(function (reviewer) {
          appendAvatar(reviewer, 'Reviewer', true);
        });
      } else {
        const mrIid = matches[0].iid;
        appendPlaceholder('Reviewer', true, function () {
          assignCurrentUserAsReviewer(projectPath, mrIid)
            .then(function (user) {
              matches[0].reviewers = [user]; // matches zeigt auf dieselben Objekte wie der gecachte MR-Listen-Eintrag
              injectMrBadgeIntoCard(cardElem, matches, projectPath, issueIid);
            })
            .catch(function (err) {
              error('Konnte Reviewer nicht zuweisen für MR', mrIid, err);
            });
        });
      }

      el.appendChild(avatarRow);
    }

    if (!allMerged && matches.length === 1) {
      appendMrExtras(el, matches[0], projectPath);
    }

    if (numberElem) {
      numberElem.insertAdjacentElement('afterend', el);
    } else {
      footer.insertBefore(el, footer.firstChild);
    }
  }

  // Pipeline-Status am MR-Badge (Experiment)
  // Grün/Rot/Gelb wie die SP-Pillen (GitLab-Variablen), Blau für laufend, Grau für neutral
  const PIPELINE_OK = 'var(--gl-text-color-success, #108548)';
  const PIPELINE_BAD = 'var(--gl-text-color-danger, #dd2b0e)';
  const PIPELINE_WARN = '#eab308';
  const PIPELINE_RUN = 'var(--gl-text-color-link, #1f75cb)';
  const PIPELINE_COLORS = {
    success: PIPELINE_OK, failed: PIPELINE_BAD, running: PIPELINE_RUN, pending: PIPELINE_RUN, created: PIPELINE_RUN,
    preparing: PIPELINE_RUN, waiting_for_resource: PIPELINE_RUN, manual: PIPELINE_WARN, canceled: '#8e8e93',
    skipped: '#8e8e93', scheduled: '#8e8e93'
  };
  const mrPipelineRequests = {}; // projectPath#mrIid → Promise<string|null>

  function loadMrPipelineStatus(projectPath, mrIid) {
    return memoPromise(mrPipelineRequests, projectPath + '#' + mrIid, 0, function () {
      return glApi(projectPath, '/merge_requests/' + mrIid + '/pipelines?per_page=1', 'MR-Pipelines')
        .then(function (list) { return (list && list[0] && list[0].status) || null; });
    });
  }

  function createPipelineDot(status) {
    const dot = document.createElement('span');
    dot.className = 'ambient-mr-pipeline';
    dot.title = 'Pipeline: ' + status;
    dot.setAttribute('aria-label', 'Pipeline: ' + status);
    applyStyles(dot, {
      display: 'inline-block',
      width: '8px',
      height: '8px',
      borderRadius: '50%',
      background: PIPELINE_COLORS[status] || '#8e8e93',
      flex: '0 0 auto'
    });
    return dot;
  }

  // Experiment expMrPipeline: Pipeline-Punkt hinter dem MR-Badge
  function appendMrExtras(badgeElem, mr, projectPath) {
    if (!isExp('expMrPipeline')) return;
    const wrap = document.createElement('span');
    applyStyles(wrap, {display: 'inline-flex', alignItems: 'center', gap: '3px', marginLeft: '3px'});
    if (mr.pipelineStatus) {
      wrap.appendChild(createPipelineDot(mr.pipelineStatus));
    } else if (!mr.pipelineChecked) {
      mr.pipelineChecked = true; // pro MR einmal nachladen (Liste enthält die Pipeline nicht immer)
      loadMrPipelineStatus(projectPath, mr.iid)
        .then(function (status) {
          mr.pipelineStatus = status;
          if (status && badgeElem.isConnected) wrap.insertBefore(createPipelineDot(status), wrap.firstChild);
        })
        .catch(function (err) {
          mr.pipelineChecked = false;
          error('Pipeline-Status konnte nicht geladen werden für MR', mr.iid, err);
        });
    }
    badgeElem.appendChild(wrap);
  }

  function fetchAndDisplayMrInfo(projectSettings, issueIid, cardElem) {
    const projectPath = projectSettings && projectSettings.projectPath;
    if (!projectPath || !issueIid || !cardElem) return;
    loadMergeRequestsForProject(projectPath)
      .then(function (mrs) {
        if (!isCardInActiveColumn(cardElem)) return;
        const matches = findMatchingMrs(mrs, issueIid);
        injectMrBadgeIntoCard(cardElem, matches, projectPath, issueIid);
      })
      .catch(function (err) {
        error('MR-Liste konnte nicht geladen werden für', projectPath, err);
      });
  }

  /******************************************************************
   * Requests
   ******************************************************************/

  function looksLikeLoginPage(response) {
    if (/\/(accounts\/)?(login|signin)\b/i.test(String(response.finalUrl || ''))) return true;
    return /<input[^>]+type=["']?password/i.test(String(response.responseText || '').slice(0, 20000));
  }

  // Buchungstabelle der Portal-Ticketseite (Spalten Title, Employee, hours, Date): Datum kommt ohne Uhrzeit, daher Tagesanfang
  function parseBookingDate(text) {
    const value = String(text || '').trim();
    const de = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const parts = de ? [de[3], de[2], de[1]] : iso ? [iso[1], iso[2], iso[3]] : null;
    if (!parts) return null;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.getMonth() === Number(parts[1]) - 1 ? date.getTime() : null; // 31.02. ist kein Datum
  }

  // Die jüngsten Buchungen (neueste zuerst) für Chip und Verlauf; ohne erkennbare Tabelle leer
  function parseBookingsFromHtml(htmlText) {
    return parseBookingRows(htmlText).sort(function (a, b) { return b.ts - a.ts; }).slice(0, ACTIVITY_BOOKINGS_MAX);
  }

  // Alle Buchungszeilen der Ticket-Detailseite (ungekürzt, unsortiert)
  function parseBookingRows(htmlText) {
    try {
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      const table = Array.from(doc.querySelectorAll('table')).find(function (tbl) {
        return Array.from(tbl.querySelectorAll('thead th')).some(function (th) { return /^(date|datum)$/i.test(th.textContent.trim()); });
      });
      if (!table) return [];
      const heads = Array.from(table.querySelectorAll('thead th')).map(function (th) { return th.textContent.trim().toLowerCase(); });
      const col = function (re) { return heads.findIndex(function (h) { return re.test(h); }); };
      const iDate = col(/^(date|datum)$/);
      const iTitle = col(/^(title|titel)$/);
      const iEmployee = col(/^(employee|mitarbeiter)/);
      const iHours = col(/^(hours|stunden)/);
      const cell = function (row, i) { return i >= 0 && row.cells[i] ? row.cells[i].textContent.trim() : ''; };
      const bookings = [];
      table.querySelectorAll('tbody tr').forEach(function (row) {
        const ts = parseBookingDate(cell(row, iDate));
        if (ts) bookings.push({ts: ts, title: cell(row, iTitle).slice(0, 80), employee: cell(row, iEmployee), hours: cell(row, iHours)});
      });
      return bookings;
    } catch (e) {
      return [];
    }
  }

  // Stunden je Mitarbeiter über alle Buchungen: {Name: Stunden}; Grundlage der Kostenrechnung
  function sumHoursByEmployee(bookings) {
    const sums = {};
    (bookings || []).forEach(function (b) {
      const hours = extractHourNumber(b.hours);
      if (!b.employee || hours === null) return;
      sums[b.employee] = Math.round(((sums[b.employee] || 0) + hours) * 1000) / 1000;
    });
    return sums;
  }

  /******************************************************************
   * Kostensätze: Rollen + Tagessatz aus der Portal-Projektseite, interne €/h pflegt man selbst
   ******************************************************************/
  const GM_KEY_INTERNAL_RATES = 'ambientProgressInternalRatesByProject';
  const HOURS_PER_DAY = 8; // ponytail: feste 8h/Tag für Tagessatz → Stundensatz, konfigurierbar wenn ein Projekt anders rechnet

  // Interne Sätze sind vertraulich und gelten je Projekt: wie der API-Token script-eigen in GM_*, nie in localStorage (andere Scripte der GitLab-Seite könnten es lesen)
  function readAllInternalRates() {
    try {
      const parsed = JSON.parse(GM_getValue(GM_KEY_INTERNAL_RATES, '{}') || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function readInternalRates(projectKey) {
    const rates = readAllInternalRates()[projectKey];
    return rates && typeof rates === 'object' ? rates : {};
  }

  function writeInternalRates(projectKey, rates) {
    try {
      const all = readAllInternalRates();
      all[projectKey] = rates;
      GM_setValue(GM_KEY_INTERNAL_RATES, JSON.stringify(all));
    } catch (e) {
      error('Interne Sätze konnten nicht gespeichert werden:', e);
    }
  }

  // Tabelle „Name | Role | Role in project | daily rate | …" (auch deutsch) → [{name, role, projectRole, daily}]
  function parseProjectPeopleFromHtml(htmlText) {
    try {
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      const people = [];
      Array.from(doc.querySelectorAll('table')).forEach(function (table) {
        if (table.querySelector('table')) return; // äußere Layout-Tabelle: ihre th/tr gehören der inneren
        const heads = Array.from(table.querySelectorAll('th')).map(function (th) { return th.textContent.trim().toLowerCase(); });
        const iName = heads.findIndex(function (h) { return /^(name)$/.test(h); });
        const iRole = heads.findIndex(function (h) { return /^(role|rolle)$/.test(h); });
        const iProjectRole = heads.findIndex(function (h) { return /^(role in project|rolle im projekt)/.test(h); });
        const iDaily = heads.findIndex(function (h) { return /^(daily rate|tagessatz)/.test(h); });
        if (iName < 0 || iRole < 0 || iDaily < 0) return;
        table.querySelectorAll('tr').forEach(function (row) {
          if (row.querySelector('th') || !row.cells[iDaily]) return;
          const name = row.cells[iName].textContent.trim();
          const role = row.cells[iRole].textContent.trim();
          if (!name || !role || role === '-') return;
          const daily = extractHourNumber(row.cells[iDaily].textContent);
          people.push({
            name: name,
            role: role,
            projectRole: iProjectRole >= 0 && row.cells[iProjectRole] ? row.cells[iProjectRole].textContent.trim() : role,
            daily: daily
          });
        });
      });
      return people;
    } catch (e) {
      return [];
    }
  }

  // Satz einer Person in €/h: intern aus der gepflegten Rollen-Tabelle, extern aus Tagessatz ÷ 8; null = unbekannt
  function personHourlyRate(person, internalRates, mode) {
    if (!person) return null;
    if (mode === 'external') return person.daily > 0 ? person.daily / HOURS_PER_DAY : null;
    const rate = Number((internalRates || {})[person.role]);
    return Number.isFinite(rate) && rate > 0 ? rate : null;
  }

  // Kosten eines Tickets aus Stunden je Mitarbeiter; missing = Namen ohne Person im Projekt oder ohne Satz (zählen nicht mit)
  function computeTicketCost(hoursByEmployee, people, internalRates, mode) {
    const byName = {};
    (people || []).forEach(function (p) { byName[p.name.toLowerCase()] = p; });
    let cost = 0;
    const missing = [];
    Object.keys(hoursByEmployee || {}).forEach(function (name) {
      const rate = personHourlyRate(byName[name.trim().toLowerCase()], internalRates, mode);
      if (rate === null) missing.push(name);
      else cost += hoursByEmployee[name] * rate;
    });
    return {cost: Math.round(cost * 100) / 100, missing: missing};
  }

  function formatEuro(value) {
    return Math.round(value).toLocaleString('de-DE') + ' €';
  }

  // Interne Projekte rechnen immer mit internen Sätzen (ein Kundentagessatz existiert dort nicht)
  function effectiveCostMode(ps) {
    return ps.projectInternal ? 'internal' : ps.costMode;
  }

  // Preis pro SP nur bei Story-Point-basierter Abrechnung, sonst gibt es keinen Erlös
  function effectiveSpPrice(ps) {
    if (ps.projectInternal) return null; // interne Projekte verkaufen nichts
    return ps.spPricing && ps.spPrice > 0 ? ps.spPrice : null;
  }

  // Overhead-Faktor je Projekt und Meilenstein: Voll-€/SP ÷ Ticket-€/SP (aus den Gen-Chips). Tickets tragen nur einen Teil der Projektkosten,
  // darum teilt er ihre Erlös-Grenze (Karten, Spalten-Header). Ohne Wert 1 = unverändert
  const overheadFactors = {};

  function overheadFactorFor(ps) {
    const byMs = overheadFactors[ps.projectKey || ps.projectPath];
    if (!byMs) return 1;
    const wanted = new URLSearchParams(window.location.search).get('milestone_title');
    return byMs[wanted] || byMs[Object.keys(byMs)[0]] || 1;
  }

  // Kosten, Erlös (SP × €/SP), Marge bzw. Abstand zum SP-Preis und Break-even-Stunden eines Tickets; null = nichts zu zeigen
  function buildCostInfo(hoursByEmployee, people, internalRates, mode, sp, spPrice, factor) {
    if (!hoursByEmployee || !people || !people.length) return null;
    const result = computeTicketCost(hoursByEmployee, people, internalRates, mode);
    const hours = Object.keys(hoursByEmployee).reduce(function (sum, name) {
      return result.missing.indexOf(name) >= 0 ? sum : sum + hoursByEmployee[name];
    }, 0);
    const f = factor > 1 ? factor : 1; // Overhead-Faktor: Tickets tragen nur einen Teil der Projektkosten, ihre Grenze schrumpft entsprechend
    const revenue = sp > 0 && spPrice > 0 ? Math.round(sp * spPrice / f * 100) / 100 : null;
    const avgRate = hours > 0 ? result.cost / hours : 0;
    return {
      mode: mode, cost: result.cost, hours: hours, missing: result.missing, revenue: revenue, factor: f, fullRevenue: revenue === null ? null : sp * spPrice,
      margin: revenue === null ? null : Math.round((revenue - result.cost) * 100) / 100,
      breakEvenHours: revenue !== null && avgRate > 0 ? Math.round(revenue / avgRate * 10) / 10 : null
    };
  }

  const EMPLOYEE_PATH = /^\/account\/employee\/detail\/\d+\/?$/; // nur dieser Portal-Pfad wird je Person nachgeladen

  // Portal „Financial data“ (/management/project/financial-rows/load/<ID>/): Budgets und Stunden je Mitarbeiter (auch deutsch)
  function parseProjectFinanceFromHtml(htmlText) {
    const result = {budget: null, accumulated: null, residual: null, portalInternalCost: null, quota: null, hours: []};
    try {
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      doc.querySelectorAll('tr').forEach(function (row) {
        if (row.cells.length !== 2) return;
        const key = row.cells[0].textContent.trim().toLowerCase();
        if (/^(hour quota|stundenkontingent|kontingent)/.test(key)) result.quota = parseQuotaText(row.cells[1].textContent);
        let value = parseLooseNumber(row.cells[1].textContent);
        if (value === null) return;
        const plain = /(\d{1,3}(?:\.\d{3})+)(?![\d,])/.exec(row.cells[1].textContent); // „74.780“ ohne Dezimalstellen: Punkt = Tausender, nicht Komma
        if (plain && !/,/.test(plain.input.slice(plain.index, plain.index + plain[0].length + 1))) value = Number(plain[1].replace(/\./g, ''));
        if (/^(initial budget|initialbudget|anfangsbudget|ausgangsbudget)/.test(key)) result.budget = value;
        else if (/^(accumulated budget|gesamtbudget|kumuliertes budget)/.test(key)) result.accumulated = value;
        else if (/^(residual budget|restbudget)/.test(key)) result.residual = value;
        else if (/^(costs \(internal\)|kosten \(intern)/.test(key)) result.portalInternalCost = value;
      });
      Array.from(doc.querySelectorAll('table')).forEach(function (table) {
        if (table.querySelector('table')) return;
        const heads = Array.from(table.querySelectorAll('th')).map(function (th) { return th.textContent.trim().toLowerCase(); });
        const iName = heads.findIndex(function (h) { return /^(name|mitarbeiter|person)/.test(h); });
        const iTotal = heads.findIndex(function (h) { return /^(total|gesamt|summe|insgesamt)/.test(h); });
        if (iName < 0 || iTotal < 0) return; // „billable/abrechenbar“ nicht mehr nötig: deutsche Spaltennamen waren unbekannt
        table.querySelectorAll('tr').forEach(function (row) {
          if (row.querySelector('th') || !row.cells[iTotal]) return;
          const name = row.cells[iName].textContent.trim();
          const hours = parseLooseNumber(row.cells[iTotal].textContent);
          const link = row.cells[iName].querySelector('a');
          const href = link ? link.getAttribute('href') || '' : '';
          if (name && hours !== null) result.hours.push({name: name, hours: hours, path: EMPLOYEE_PATH.test(href) ? href : ''});
        });
      });
    } catch (e) {
      // leeres Ergebnis
    }
    return result;
  }

  // Zeilen des Finanz-Dashboards: Stunden × Satz je Person, absteigend nach Kosten; Rolle unbekannt → Override aus der Auswahl
  function buildFinanceRows(hours, people, roleOverrides, internalRates, mode) {
    const byName = {};
    (people || []).forEach(function (p) { byName[p.name.toLowerCase()] = p; });
    let total = 0;
    const rows = (hours || []).map(function (entry) {
      let person = byName[entry.name.toLowerCase()];
      const overrideRole = (roleOverrides || {})[entry.name];
      if (overrideRole) {
        const sameRole = (people || []).filter(function (p) { return p.role === overrideRole && p.daily > 0; })[0];
        person = {name: entry.name, role: overrideRole, daily: sameRole ? sameRole.daily : null};
      }
      const rate = personHourlyRate(person, internalRates, mode);
      const cost = rate === null ? null : Math.round(entry.hours * rate * 100) / 100;
      if (cost !== null) total += cost;
      return {name: entry.name, role: person ? person.role : null, known: Boolean(person), hours: entry.hours, rate: rate, cost: cost};
    });
    rows.sort(function (a, b) { return (b.cost || 0) - (a.cost || 0) || b.hours - a.hours; });
    return {rows: rows, total: Math.round(total * 100) / 100, missing: rows.filter(function (r) { return r.cost === null; }).length};
  }

  // SP der Tickets, die im Monatsfenster [first, last] ('YYYY-MM') geschlossen wurden; ohne Fenster alle
  function closedSpInSpan(closed, first, last) {
    return Math.round((closed || []).reduce(function (sum, c) {
      const key = monthKeyOf(c.at);
      return !first || (key >= first && key <= last) ? sum + c.sp : sum;
    }, 0) * 10) / 10;
  }

  // Geschlossene Tickets mit SP im Monatsfenster: SP und die Kosten ihrer gebuchten Stunden (alle Buchungen des Tickets, auch aus früheren Monaten).
  // tickets: [{sp, at, hours: {Name: Stunden} | null}]; hours null = Buchungen nicht ladbar (zählt nicht, steht in missing)
  function closedTicketStats(tickets, first, last, people, internalRates, mode) {
    const stats = {sp: 0, cost: 0, tickets: 0, missing: 0};
    (tickets || []).forEach(function (t) {
      const key = monthKeyOf(t.at);
      if (first && (key < first || key > last) || !(t.sp > 0)) return;
      if (!t.hours) { stats.missing++; return; }
      stats.sp += t.sp;
      stats.tickets++;
      stats.cost += computeTicketCost(t.hours, people, internalRates, mode).cost;
    });
    stats.sp = Math.round(stats.sp * 10) / 10;
    stats.cost = Math.round(stats.cost * 100) / 100;
    return stats;
  }

  // Rechenweg der Kosten pro SP als Tabellen (Burn-up): Ticket-€/SP je Quelle, Voll-€/SP je Buchungslabel, darunter die Rechnung
  function perSpCalcView(bd) {
    const wrap = document.createElement('div');
    wrap.className = 'ambient-fin-calc';
    function cell(tr, text, cls, tag) { const c = document.createElement(tag || 'td'); c.textContent = text; if (cls) c.className = cls; tr.appendChild(c); return c; }
    function table(title, head, rows, sum) {
      const h = document.createElement('div');
      h.className = 'ambient-fin-calc-title';
      h.textContent = title;
      wrap.appendChild(h);
      const t = document.createElement('table');
      const hr = document.createElement('tr');
      head.forEach(function (name, i) { cell(hr, name, i ? 'n' : '', 'th'); });
      t.appendChild(hr);
      rows.concat([sum]).forEach(function (r, i, all) {
        const tr = document.createElement('tr');
        if (i === all.length - 1) tr.className = 'sum';
        r.forEach(function (v, j) { cell(tr, v, j ? 'n' : ''); });
        t.appendChild(tr);
      });
      wrap.appendChild(t);
    }
    function result(calc, value, revenue) { // Ergebniszeile: Rechnung groß in Ampelfarbe, Erlös klein dahinter
      const l = document.createElement('div');
      l.className = 'ambient-fin-calc-result';
      const main = createTextSpan(calc);
      main.className = 'ambient-fin-tone ' + costTone(value, bd.price);
      l.appendChild(main);
      if (revenue) { const r = createTextSpan(revenue); r.className = 'ambient-fin-calc-rev'; l.appendChild(r); }
      wrap.appendChild(l);
    }
    function line(text, cls) { const l = document.createElement('div'); l.className = cls || 'ambient-fin-calc-line'; l.textContent = text; wrap.appendChild(l); }
    const st = bd.st;
    table('Ticket-€/SP: fertige Tickets des Meilensteins', ['Quelle', 'Tickets', 'SP', '€ pro SP', 'Kosten'],
      bd.rows.map(function (r) { return [r.label, String(r.tickets), String(r.sp), formatEuro(r.perSp), formatEuro(r.cost)]; }),
      ['Summe', String(st.tickets), String(st.sp), formatEuro(bd.perSp), formatEuro(st.cost)]);
    result(formatEuro(st.cost) + ' ÷ ' + st.sp + ' SP = ' + formatEuro(bd.perSp) + ' pro SP', bd.perSp, bd.price ? 'Erlös ' + st.sp + ' SP × ' + formatEuro(bd.price) + ' VP = ' + formatEuro(st.sp * bd.price) : '');
    if (bd.full) {
      const g = bd.genCost;
      const day = function (ts) { return new Date(ts).toLocaleDateString('de-DE'); };
      table('Voll-€/SP: alle Projektkosten ' + day(g.from) + ' – ' + day(g.to), ['Posten', 'Stunden', '€ pro h', 'Kosten'],
        bd.fullRows.map(function (r) { return [r.label + (r.detail ? ' (' + r.detail + ')' : ''), r.hours === null ? '' : String(r.hours), r.more ? '' : r.rate === null ? '?' : formatEuro(r.rate), formatEuro(r.cost)]; }),
        ['Summe', '', '', formatEuro(g.cost)]);
      result(formatEuro(g.cost) + ' ÷ ' + bd.fullSp + bd.spWhat + ' = ' + formatEuro(bd.full) + ' pro SP', bd.full, bd.price ? 'Erlös ' + bd.fullSp + ' SP × ' + formatEuro(bd.price) + ' VP = ' + formatEuro(bd.fullSp * bd.price) : '');
    }
    if (bd.st.sp < PER_SP_MIN_SP) line('Wenig Aussage: unter ' + PER_SP_MIN_SP + ' SP.');
    if (bd.st.missing) line(bd.st.missing + ' Tickets ohne Buchungsdaten.');
    line('Ticket-€/SP: nur Buchungen auf fertigen Tickets (geschlossen oder mit Label der inoffiziellen Closed-Spalte). Voll-€/SP: alle Projektkosten im Zeitraum (auch PO, SCRUM, Meetings) ÷ fertige SP des Meilensteins und von Tickets ohne Meilenstein (SP in PO Review anteilig, falls „PO Review zählt anteilig“ gesetzt ist).' + (bd.price ? ' VP: ' + formatEuro(bd.price) + ' pro SP.' : ''), 'ambient-fin-note');
    return wrap;
  }

  // Kosten pro SP eines Meilensteins samt Rechenweg (Chip-Tooltip und Burn-up-Kachel): Ticket-€/SP und, mit Zeitfenster-Kosten, Voll-€/SP
  function perSpBreakdown(projectSettings, name, d, genCost, genFail) {
    const price = effectiveSpPrice(projectSettings);
    const st = d.st;
    const help = '\n\nSo gerechnet:\n• Ticket-€/SP: Buchungen auf fertigen Tickets (geschlossen oder mit Label der inoffiziellen Closed-Spalte) ÷ deren SP' + (name ? '\n• Voll-€/SP: alle Projektkosten im Zeitraum des Meilensteins (auch PO, SCRUM, Meetings) ÷ fertige SP dieses Meilensteins und von Tickets ohne Meilenstein (SP in PO Review anteilig, falls „PO Review zählt anteilig“ gesetzt ist)' : '') + (price ? '\n\nVerkaufspreis (VP): ' + formatEuro(price) + ' pro SP' : '');
    if (d.needsToken) return {state: 'token', title: 'Braucht API-Token (Zahnrad → Portal-Verbindung).' + help};
    if (!st.sp) return {state: 'empty', title: 'Noch keine fertigen Tickets mit SP.' + help};
    const perSp = st.cost / st.sp;
    // Voll: alle Projektkosten im Zeitfenster ÷ fertige SP im Fenster von Tickets dieses Meilensteins oder ohne Meilenstein (andere Meilensteine zählen in ihr eigenes Budget)
    const doneSp = name && genCost ? Math.round(d.all.reduce(function (sum, t) {
      return (msMatches(projectSettings, name, t.ms) || !t.ms) && t.at >= genCost.from && t.at <= genCost.to ? sum + t.sp : sum;
    }, 0) * 10) / 10 : 0;
    const reviewSp = d.reviewSp || 0; // SP in PO Review, anteilig laut Einstellung „PO Review zählt anteilig“
    const fullSp = name && genCost && (doneSp > 0 || reviewSp > 0) ? weightedDoneSp(doneSp, reviewSp, projectSettings.poReviewWeight) : 0;
    const spWhat = reviewSp && projectSettings.poReviewWeight > 0 ? ' SP (' + doneSp + ' fertig + ' + projectSettings.poReviewWeight + ' % von ' + reviewSp + ' SP in PO Review)' : ' fertige SP';
    const full = fullSp > 0 ? genCost.cost / fullSp : 0;
    const title = 'Ticket-€/SP: ' + formatEuro(perSp) + '\n' + ticketGroupLines(d.own, projectSettings.costPeople, readInternalRates(projectSettings.projectKey), effectiveCostMode(projectSettings)).join('\n') + '\n  Summe: ' + st.tickets + ' Tickets, ' + st.sp + ' SP, ' + formatEuro(st.cost) + '\n  ' + formatEuro(st.cost) + ' ÷ ' + st.sp + ' SP = ' + formatEuro(perSp) + ' pro SP' + (price ? '\n  Erlös: ' + st.sp + ' SP × ' + formatEuro(price) + ' VP = ' + formatEuro(st.sp * price) : '') + (full ? '\n\nVoll-€/SP: ' + formatEuro(full) + '\n  Projektkosten ' + new Date(genCost.from).toLocaleDateString('de-DE') + ' – ' + new Date(genCost.to).toLocaleDateString('de-DE') + ':\n' + tagCostLines(genCost.tags, genCost.scoped).join('\n') + '\n  Summe: ' + formatEuro(genCost.cost) + '\n  ' + formatEuro(genCost.cost) + ' ÷ ' + fullSp + spWhat + ' = ' + formatEuro(full) + ' pro SP' + (price ? '\n  Erlös: ' + fullSp + ' SP × ' + formatEuro(price) + ' VP = ' + formatEuro(fullSp * price) : '') : name && genFail ? '\n\nVoll-€/SP nicht berechenbar: ' + genFail : '') + (st.sp < PER_SP_MIN_SP ? '\n\nWenig Aussage: unter ' + PER_SP_MIN_SP + ' SP.' : '') + (st.missing ? '\n' + st.missing + ' Tickets ohne Buchungsdaten.' : '') + help;
    return {perSp: perSp, full: full, fullSp: fullSp, spWhat: spWhat, st: st, price: price, title: title, genCost: full ? genCost : null,
      rows: ticketGroupRows(d.own, projectSettings.costPeople, readInternalRates(projectSettings.projectKey), effectiveCostMode(projectSettings)),
      fullRows: full ? tagCostRows(genCost.tags, genCost.scoped) : []};
  }

  // Rechenzeilen je Quelle (geschlossen / ~Label): „4 Tickets in ~Closed mit 10 SP × 250 € = 2.500 €“
  function ticketGroupRows(tickets, people, internalRates, mode) {
    const groups = {};
    (tickets || []).forEach(function (t) {
      if (!(t.sp > 0) || !t.hours) return;
      const g = groups[t.src || ''] || (groups[t.src || ''] = {tickets: 0, sp: 0, cost: 0});
      g.tickets++;
      g.sp += t.sp;
      g.cost += computeTicketCost(t.hours, people, internalRates, mode).cost;
    });
    return Object.keys(groups).sort().map(function (k) {
      const g = groups[k];
      const sp = Math.round(g.sp * 10) / 10;
      return {label: k ? 'Label ~' + k : 'Geschlossen', tickets: g.tickets, sp: sp, perSp: g.cost / sp, cost: g.cost};
    });
  }

  function ticketGroupLines(tickets, people, internalRates, mode) {
    return ticketGroupRows(tickets, people, internalRates, mode).map(function (r) {
      return '  ' + r.tickets + ' Tickets ' + (r.label.indexOf('Label ~') === 0 ? 'mit ' + r.label : 'geschlossen') + ' mit ' + r.sp + ' SP × ' + formatEuro(r.perSp) + ' = ' + formatEuro(r.cost);
    });
  }

  // Rechenzeilen der Projektkosten je Buchungslabel: „  #SCRUM: 120 h × 54 € = 6.480 €“, teuerste zuerst, höchstens 12
  function tagCostRows(tags, scoped) {
    const merged = {};
    Object.keys(tags || {}).forEach(function (tag) { // #123 → eine Zeile „Ticket-Buchungen“
      const ticket = /^#\d+$/.test(tag);
      const e = merged[ticket ? 'Ticket-Buchungen' : tag] || (merged[ticket ? 'Ticket-Buchungen' : tag] = {hours: 0, cost: 0, missing: false, n: 0});
      e.hours += tags[tag].hours;
      e.cost += tags[tag].cost;
      e.missing = e.missing || tags[tag].missing;
      e.n++;
    });
    const list = Object.keys(merged).map(function (tag) {
      const t = merged[tag];
      return {label: tag, detail: tag === 'Ticket-Buchungen' ? t.n + ' Tickets' + (scoped ? ', nur Tickets des gewählten Meilensteins oder ohne Meilenstein' : '') : '', hours: Math.round(t.hours * 10) / 10, rate: t.missing && !t.cost ? null : t.cost / t.hours, cost: t.cost};
    }).sort(function (a, b) { return b.cost - a.cost; });
    const rows = list.slice(0, 12);
    if (list.length > 12) rows.push({label: '+ ' + (list.length - 12) + ' weitere', detail: '', hours: null, rate: null, cost: list.slice(12).reduce(function (sum, t) { return sum + t.cost; }, 0), more: true});
    return rows;
  }

  function tagCostLines(tags, scoped) {
    return tagCostRows(tags, scoped).map(function (r) {
      if (r.more) return '  ' + r.label + ': ' + formatEuro(r.cost);
      return '  ' + r.label + (r.detail ? ' (' + r.detail + ')' : '') + ': ' + r.hours + ' h × ' + (r.rate === null ? '? (kein Satz)' : formatEuro(r.rate)) + ' = ' + formatEuro(r.cost);
    });
  }

  // Kosten aller Buchungen im Zeitfenster [from, to] (ts in ms), auch ohne Ticket (PO, SCRUM, Meetings)
  function costInWindow(rows, histories, people, roleOverrides, internalRates, mode, from, to) {
    const inside = (rows || []).filter(function (r) { return r.ts >= from && r.ts <= to; });
    const report = buildMonthReport(inside, histories || {}, people, roleOverrides, internalRates, mode);
    return Math.round(Object.keys(report.months).reduce(function (sum, key) { return sum + report.months[key].cost; }, 0) * 100) / 100;
  }

  const DAY_MS = 24 * 60 * 60 * 1000;

  // Burn-up: kumulierte fertige SP an jeder Wochengrenze (Montag) ab `from` bis `now`, plus ein Endpunkt bei `now`.
  // items: [{sp, at}] nur fertige Tickets; was vor `from` fertig wurde, steht schon im ersten Punkt
  function burnupSeries(items, from, now) {
    const start = new Date(from);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // Montag der Startwoche
    const doneBy = function (t) { return Math.round(items.reduce(function (sum, i) { return i.at <= t ? sum + i.sp : sum; }, 0) * 10) / 10; };
    const points = [{t: start.getTime(), sp: doneBy(from - 1)}];
    for (let t = start.getTime() + 7 * DAY_MS; t < now; t += 7 * DAY_MS) points.push({t: t, sp: doneBy(t)});
    points.push({t: now, sp: doneBy(now)});
    return points;
  }

  // Prognose: Tempo = fertige SP der letzten bis zu 5 Wochen ÷ deren Länge; Fertig-Datum = heute + Rest ÷ Tempo (null: erreicht oder kein Tempo).
  // pending = SP in PO Review: pendingTs ist das Fertig-Datum, wenn sie jetzt abgenommen werden
  function burnupForecast(items, scope, from, now, pending) {
    const weeks = Math.min(5, Math.max(1, (now - from) / (7 * DAY_MS)));
    const recent = items.reduce(function (sum, i) { return i.at > now - weeks * 7 * DAY_MS && i.at <= now ? sum + i.sp : sum; }, 0);
    const done = items.reduce(function (sum, i) { return i.at <= now ? sum + i.sp : sum; }, 0);
    const velocity = Math.round(recent / weeks * 10) / 10;
    const remaining = Math.max(0, Math.round((scope - done) * 10) / 10);
    const left = Math.max(0, Math.round((scope - done - (pending || 0)) * 10) / 10); // Rest, wenn alles in PO Review durchgeht
    return {velocity: velocity, done: Math.round(done * 10) / 10, remaining: remaining, doneTs: remaining > 0 && velocity > 0 ? now + remaining / velocity * 7 * DAY_MS : null,
      pending: pending || 0, pendingTs: pending > 0 && left > 0 && velocity > 0 ? now + left / velocity * 7 * DAY_MS : null};
  }

  // Tag, an dem das Budget bei bisheriger Verbrennung leer ist (heute, wenn schon überschritten; null ohne Kosten)
  function budgetEndTs(budget, cost, from, now) {
    if (!(budget > 0) || !(cost > 0)) return null;
    if (cost >= budget) return now;
    return now + (budget - cost) / (cost / Math.max(1, (now - from) / DAY_MS)) * DAY_MS;
  }

  // Wartungsprojekte (Stundenkontingent im Portal) rechnen im Dashboard immer extern gegen das Budget, sonst nach dem Schalter
  function financeCostMode(ps, hasQuota) {
    return hasQuota && !ps.projectInternal ? 'external' : effectiveCostMode(ps);
  }

  // Stunden und Kosten je Rolle mit Anteil an der Summe (Grundlage für Pauschalen neben den SP: wie viel entfällt auf Dev, PO, Design, SM)
  function buildRoleShares(rows) {
    const byRole = {};
    let hours = 0;
    let cost = 0;
    (rows || []).forEach(function (r) {
      const key = r.role || 'Ohne Rolle';
      const e = byRole[key] || (byRole[key] = {role: key, hours: 0, cost: 0});
      e.hours += r.hours;
      e.cost += r.cost || 0;
      hours += r.hours;
      cost += r.cost || 0;
    });
    return Object.keys(byRole).map(function (key) {
      const e = byRole[key];
      return {role: e.role, hours: Math.round(e.hours * 100) / 100, cost: Math.round(e.cost * 100) / 100,
        hoursShare: hours > 0 ? e.hours / hours * 100 : 0, costShare: cost > 0 ? e.cost / cost * 100 : 0};
    }).sort(function (a, b) { return b.cost - a.cost || b.hours - a.hours; });
  }

  // Ampel für Kosten gegen Erlös: grün, gelb ab WARN_PCT % des Erlöses, rot ab 100 %
  function costTone(cost, revenue) {
    if (!(revenue > 0)) return '';
    const used = cost / revenue * 100;
    return used >= 100 ? 'ambient-cost-over' : used >= WARN_PCT ? 'ambient-cost-tight' : 'ambient-cost-ok';
  }

  // Kompakt für enge Stellen: 10.800 → „10,8k €“, ab 1 Mio. „1,2M €“, darunter ganz
  function formatEuroShort(value, from) {
    const abs = Math.abs(value);
    const compact = function (n, unit) { return (Math.round(n * 10) / 10).toLocaleString('de-DE', {maximumFractionDigits: 1}) + unit + ' €'; };
    if (abs >= 1000000) return compact(value / 1000000, 'M');
    if (abs >= (from || 10000)) return compact(value / 1000, 'k');
    return formatEuro(value);
  }

  // „27.11.2026, 00:14“ für den Datenstand
  function formatStand(ts) {
    return new Date(ts).toLocaleString('de-DE', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  }

  function formatHours(value) {
    return (Math.round(value * 10) / 10).toLocaleString('de-DE', {maximumFractionDigits: 1});
  }

  // Extern gerechnet ist es keine Marge (Querfinanzierung nicht abrechenbarer Rollen), sondern der Abstand zum SP-Preis
  function marginLabel(mode) {
    return mode === 'external' ? 'Abstand zum SP-Preis' : 'Marge';
  }

  function formatSignedEuro(value) {
    return (value > 0 ? '+' : value < 0 ? '−' : '') + formatEuro(Math.abs(value));
  }

  // Tooltip-Zusatz, eine Angabe pro Zeile (title zeigt Zeilenumbrüche):
  // „Kosten (intern): 1.234 €\nErlös 3 SP: 2.000 €\nMarge +766 €\nStunden: erlaubt 27 h · gebucht 12 h · noch 15 h"
  function costTooltipSuffix(info, sp) {
    if (!info) return '';
    const lines = ['Kosten (' + (info.mode === 'external' ? 'extern' : 'intern') + '): ' + formatEuro(info.cost)];
    const room = info.breakEvenHours === null ? null : Math.round((info.breakEvenHours - info.hours) * 10) / 10;
    const roomText = room === null ? '' : room >= 0 ? 'noch ' + formatHours(room) + ' h' : formatHours(-room) + ' h drüber';
    if (info.timeLimit) lines.push('Zeitlimit ' + sp + ' SP: ' + formatHours(info.timeLimit.limit) + ' h (Warnung ab ' + formatHours(info.timeLimit.warn) + ' h) · ' + roomText);
    if (info.revenue !== null) {
      lines.push((info.factor > 1 ? 'Grenze ' : 'Erlös ') + sp + ' SP: ' + formatEuro(info.revenue) + (info.factor > 1 ? ' (Erlös ' + formatEuro(info.fullRevenue) + ' ÷ Overhead ' + info.factor.toLocaleString('de-DE') + ')' : ''));
      lines.push(marginLabel(info.mode) + ': ' + formatSignedEuro(info.margin));
      if (info.breakEvenHours !== null && !info.timeLimit) lines.push('Stunden bis zur Grenze: ' + formatHours(info.breakEvenHours) + ' h erlaubt (Ø-Satz) · ' + formatHours(info.hours) + ' h gebucht · ' + roomText);
    }
    if (info.missing.length) lines.push('Ohne Satz: ' + info.missing.join(', '));
    return '\n\n' + lines.join('\n');
  }

  // SP des Tickets: Badge (Titel gekürzt) oder Titeltext der Karte
  function getCardSp(cardElem) {
    const badge = cardElem.querySelector('.ambient-estimate-badge');
    const fromBadge = badge && /SP$/.test(badge.dataset.label || '') ? extractHourNumber(badge.dataset.label) : null;
    if (fromBadge !== null) return fromBadge;
    const title = cardElem.querySelector(SEL.cardTitleLink);
    const parsed = title ? parseEstimate(title.textContent, getEstimatePatterns()) : null;
    return parsed && parsed.kind === 'sp' ? extractHourNumber(parsed.label) : null;
  }

  // Kosteninfo für eine Karte; nur mit eingeschaltetem „Kosten anzeigen“ und geladenen Rollen
  function costInfoForCard(cardElem, progressData) {
    const ps = currentScanContext && currentScanContext.projectSettings;
    // Vorschau im Anzeige-Tab: Beispielwerte, damit die Geld-Schalter sichtbar sind (auch ohne „Kosten anzeigen“)
    if (cardElem.ambientPreview) return {mode: 'internal', cost: 420, hours: 3.5, missing: [], revenue: 900, margin: 480, breakEvenHours: 7.5, sp: 3, split: Boolean(ps && ps.costSplit)};
    return costInfoForSp(ps, getCardSp(cardElem), progressData);
  }

  // Kosteninfo aus SP und Buchungen: Karten und Ticketdetail teilen sich Erlös-Grenze, Overhead-Faktor und Zeitlimit
  function costInfoForSp(ps, sp, progressData) {
    if (!ps || !ps.costShow || !progressData || !progressData.hoursByEmployee) return null;
    let info = buildCostInfo(progressData.hoursByEmployee, ps.costPeople, readInternalRates(ps.projectKey), effectiveCostMode(ps), sp, effectiveSpPrice(ps), overheadFactorFor(ps));
    if (ps.timeLimits && !ps.projectInternal && sp > 0) { // Zeitabrechnung: Stunden gegen das SP-Limit, Kosten bleiben im Tooltip (auch ohne Sätze)
      const hours = Object.keys(progressData.hoursByEmployee).reduce(function (sum, name) { return sum + progressData.hoursByEmployee[name]; }, 0);
      const limit = buildTimeLimit(hours, sp, ps.escalationLimits, ps.hoursPerSp);
      if (limit) {
        info = info || {mode: effectiveCostMode(ps), cost: 0, hours: hours, missing: [], revenue: null, margin: null, breakEvenHours: null};
        info.timeLimit = limit;
        const scale = extractHourNumber(progressData.spent) + extractHourNumber(progressData.remaining);
        limit.redundant = scale > 0 && Math.abs(scale - limit.limit) < 0.05; // Balken zeigt dieselbe Grenze schon (Portal-Stundenbudget = Limit)
        info.breakEvenHours = limit.limit;
        info.hours = hours;
      }
      ensureEscalationLimits(ps);
    }
    if (info) {
      info.sp = sp;
      info.split = ps.costSplit;
    }
    return info;
  }

  /******************************************************************
   * Portal-API: gebuchte Stunden per Mitarbeiter-Token (#1968)
   * Mit Token läuft alles über die API (kein stiller HTML-Fallback), ohne Token der alte Weg.
   ******************************************************************/
  // Token nie in localStorage (andere Scripts der GitLab-Seite könnten ihn lesen), sondern script-eigen in GM_*; fester Host, damit er nirgendwohin sonst geht
  const PORTAL_API_ORIGIN = 'https://portal.beyonder.de';
  const PORTAL_API_PATH = '/api/booking-labels/project/'; // ponytail: Pfad folgt dem Vertrag aus #1968, bei Abweichung hier anpassen
  const API_TOKEN_KEY = 'portalApiToken';
  const API_MAX_IIDS = 100; // Labels pro Aufruf, Obergrenze laut Ticket
  const API_BATCH_WINDOW_MS = 50;
  // Hinweis auf den Token samt Frist erst einschalten, wenn der Endpunkt live ist (deadline: 'YYYY-MM-DD', Release + 1 Monat)
  const API_TOKEN_NAG = {enabled: false, deadline: null};
  const apiBatches = {}; // projectId → {waiters: {iid: [{resolve, reject}]}, timer}

  function getApiToken() {
    try {
      return String(GM_getValue(API_TOKEN_KEY, '') || '').trim();
    } catch (e) {
      return '';
    }
  }

  function setApiToken(value) {
    try {
      if (value) GM_setValue(API_TOKEN_KEY, value);
      else GM_deleteValue(API_TOKEN_KEY);
    } catch (e) {
      error('Token konnte nicht gespeichert werden:', e);
    }
  }

  // Eintrag der API → dieselbe Form wie parseProgressHtml; keine Buchungen → null
  function mapApiProgress(entry) {
    if (!entry || !entry.found) return null;
    const booked = formatBookedHoursDisplay(entry.booked);
    const remaining = Number(entry.remaining) > 0 ? formatBookedHoursDisplay(entry.remaining) : null;
    const over = Number(entry.over) > 0 ? formatBookedHoursDisplay(entry.over) : null;
    // Buchungen für den Aktivitäts-Chip; das Portal zensiert Titel dort, wo es das auch in der Liste tut ("[censored]")
    const allBookings = (Array.isArray(entry.bookings) ? entry.bookings : []).map(function (b) {
      return {ts: parseBookingDate(b.date), title: String(b.title || '').slice(0, 80), employee: String(b.employee || ''), hours: formatBookedHoursDisplay(b.hours) || ''};
    }).filter(function (b) { return b.ts; });
    const bookings = allBookings.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, ACTIVITY_BOOKINGS_MAX);
    return {spent: booked, remaining: remaining, over: over, booked: booked, bookedLabel: 'Booked Hours', bookings: bookings, hoursByEmployee: sumHoursByEmployee(allBookings)};
  }

  // ponytail: Token "mock" liefert Fake-Daten, solange der Endpunkt nicht live ist; mit dem Endpunkt entfernen
  function mockApiResults(iids) {
    const results = {};
    iids.forEach(function (iid) {
      results['#' + iid] = Number(iid) % 5 === 0 ? {found: false} : {found: true, booked: 4.5, remaining: 2, over: 0, bookings: [{date: '2026-10-28', title: 'Mock-Buchung', employee: 'Test Person', hours: 1.5}]};
    });
    return {results: results};
  }

  function fetchApiBatch(projectId, iids, token) {
    if (token === 'mock') return Promise.resolve(mockApiResults(iids));
    return portalLimiter(function () {
      return new Promise(function (resolve, reject) {
        GM_xmlhttpRequest({
          method: 'GET',
          url: PORTAL_API_ORIGIN + PORTAL_API_PATH + encodeURIComponent(projectId) + '?include=bookings&labels=' + iids.map(function (iid) { return encodeURIComponent('#' + iid); }).join(','),
          headers: {Authorization: 'Bearer ' + token, Accept: 'application/json'},
          timeout: PORTAL_REQUEST_TIMEOUT_MS,
          onload: function (response) {
            if (response.status !== 200) {
              reject({status: response.status, api: true});
              return;
            }
            try {
              resolve(JSON.parse(response.responseText));
            } catch (e) {
              reject({message: 'API-Antwort ist kein JSON'});
            }
          },
          onerror: function () { reject({network: true}); },
          ontimeout: function () { reject({timeout: true}); },
          onabort: function () { reject({aborted: true}); }
        });
      });
    });
  }

  function flushApiBatch(projectId) {
    const batch = apiBatches[projectId];
    delete apiBatches[projectId];
    const token = getApiToken();
    const iids = Object.keys(batch.waiters);
    for (let i = 0; i < iids.length; i += API_MAX_IIDS) {
      const chunk = iids.slice(i, i + API_MAX_IIDS);
      fetchApiBatch(projectId, chunk, token).then(function (data) {
        const results = (data && data.results) || {};
        chunk.forEach(function (iid) {
          const progress = mapApiProgress(results['#' + iid]); // Schlüssel = Booking-Label wie gesendet
          batch.waiters[iid].forEach(function (w) { w.resolve(progress); });
        });
      }, function (reason) {
        chunk.forEach(function (iid) {
          batch.waiters[iid].forEach(function (w) { w.reject(reason); });
        });
      });
    }
  }

  // Sammelt die IIDs eines Scan-Durchlaufs pro Projekt zu einem Aufruf
  function loadProgressViaApi(projectId, issueIid) {
    return new Promise(function (resolve, reject) {
      const batch = apiBatches[projectId] || (apiBatches[projectId] = {waiters: {}});
      (batch.waiters[issueIid] = batch.waiters[issueIid] || []).push({resolve: resolve, reject: reject});
      if (!batch.timer) batch.timer = setTimeout(function () { flushApiBatch(projectId); }, API_BATCH_WINDOW_MS);
    });
  }

  function maybeShowApiTokenNag() {
    if (!API_TOKEN_NAG.enabled || getApiToken()) return;
    showToast({
      variant: 'warning',
      text: 'Bitte im Portal einen API-Token erstellen und unter Zahnrad → Portal-Verbindung eintragen' +
        (API_TOKEN_NAG.deadline ? ' – der bisherige Weg endet am ' + API_TOKEN_NAG.deadline : '') + '.'
    });
  }

  // Ablehnungen tragen {status} (HTTP/Login → blockiert das Projekt) oder {network|timeout} (vorübergehend)
  let apiEndpointMissing = false; // API lieferte 404 (Endpunkt noch nicht live) → bis zum Reload nur noch der HTML-Weg

  function loadProgressData(url, issueIid) {
    const apiMatch = !apiEndpointMissing && getApiToken() && /\/management\/project\/(\d+)\/booking-label\/%23(\d+)\/?$/.exec(url);
    if (apiMatch) {
      return loadProgressViaApi(apiMatch[1], apiMatch[2]).catch(function (reason) {
        if (!reason || !reason.api || reason.status !== 404) return Promise.reject(reason);
        apiEndpointMissing = true;
        warn('Portal-API liefert 404 – Fallback auf Ticket-Detailseite');
        return loadProgressData(url, issueIid);
      });
    }
    if (inflightPortalRequests[url]) {
      return inflightPortalRequests[url];
    }
    const promise = portalLimiter(function () {
      return new Promise(function (resolve, reject) {
        GM_xmlhttpRequest({
          method: 'GET',
          url: url,
          headers: {},
          withCredentials: true,
          timeout: PORTAL_REQUEST_TIMEOUT_MS,
          onload: function (response) {
            log('Response-Status für Issue', issueIid, ':', response.status);
            if (response.status !== 200) {
              warn('Antwort != 200 für Issue', issueIid, 'Status:', response.status);
              reject({status: response.status});
              return;
            }
            if (looksLikeLoginPage(response)) {
              warn('Portal liefert Login-Seite für Issue', issueIid);
              reject({status: 401, login: true});
              return;
            }
            if (String(response.responseText || '').length > MAX_PORTAL_RESPONSE_CHARS) {
              warn('Portal-Antwort zu groß für Issue', issueIid);
              reject({tooLarge: true});
              return;
            }
            const progressData = parseProgressHtml(response.responseText);
            if (!progressData) {
              log('Keine progress-Daten im HTML (keine Buchungen). Issue', issueIid);
              resolve(null);
              return;
            }
            const bookingRows = parseBookingRows(response.responseText);
            progressData.bookings = bookingRows.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, ACTIVITY_BOOKINGS_MAX);
            progressData.hoursByEmployee = sumHoursByEmployee(bookingRows);
            log('Progress-Daten erhalten für Issue', issueIid, progressData);
            resolve(progressData);
          },
          onerror: function () {
            reject({network: true});
          },
          ontimeout: function () {
            reject({timeout: true});
          },
          onabort: function () {
            reject({aborted: true});
          }
        });
      });
    });
    inflightPortalRequests[url] = promise;
    const cleanup = function () {
      delete inflightPortalRequests[url];
    };
    promise.then(cleanup, cleanup);
    return promise;
  }

  // Karten sofort aus dem Cache neu zeichnen (z. B. nach Änderung der Kosten-Einstellungen), ohne Portal-Anfrage
  function rerenderProgressFromCache() {
    const ps = currentScanContext && currentScanContext.projectSettings;
    if (!ps) return;
    document.querySelectorAll(SEL.boardCard).forEach(function (cardElem) {
      const iid = getIssueIidFromCard(cardElem);
      const key = iid ? buildProgressCacheKey(ps, iid) : null;
      const cached = key ? getProgressCacheEntry(key) : null;
      if (cached && !cached.notFound && cardElem.querySelector('.ambient-progress-row')) injectProgressIntoCard(cardElem, cached);
    });
  }

  const fetchRetryState = {}; // cacheKey → {attempts, retryAt}

  // Gibt true zurück, wenn Portal-Requests gestartet wurden (zählt für das Scan-Limit)
  function fetchAndDisplayProgress(projectSettings, issueIid, cardElem) {
    if (!issueIid || !cardElem) return false;

    const projectKey = projectSettings && projectSettings.projectKey;
    if (isProjectRequestBlocked(projectKey)) {
      log('Requests pausiert für Projekt', projectSettings ? projectSettings.projectPath : '<unbekannt>');
      return false;
    }

    const cacheKey = buildProgressCacheKey(projectSettings, issueIid);
    const url = buildPortalUrl(projectSettings, issueIid);
    if (!url || !cacheKey) {
      warn('Keine Portal-Basis oder Projekt-ID für', projectSettings.projectPath, '; Fortschritt wird nicht geladen.');
      return false;
    }
    cardElem.setAttribute('data-ambient-progress-url', url);
    const timesheetUrl = buildTimesheetUrl(projectSettings, issueIid);
    if (timesheetUrl) {
      cardElem.setAttribute('data-ambient-timesheet-url', timesheetUrl);
    }

    // Mit weiteren Portal-Projekten bleibt der Container auch bei „nicht gefunden", damit deren Balken Platz haben
    const hasExtraProjects = getExtraProjectIds().length > 0;
    const cached = getProgressCacheEntry(cacheKey);
    if (cached) {
      log('Cache-Hit für Issue', issueIid);
      const cachedAt = getProgressCacheTimestamp(cacheKey);
      if (cachedAt) cardElem.setAttribute('data-ambient-loaded-at', String(cachedAt));
      injectProgressIntoCard(cardElem, cached.notFound && !hasExtraProjects ? null : cached);
      return false;
    }

    if (!showEnabled) {
      return false;
    }

    // Abgelaufenen Wert sofort zeigen (gedimmt), frische Daten kommen im Hintergrund
    let staleShown = false;
    {
      const stale = getStaleProgressEntry(cacheKey);
      if (stale) {
        const staleAt = getProgressCacheTimestamp(cacheKey);
        if (staleAt) cardElem.setAttribute('data-ambient-loaded-at', String(staleAt));
        injectProgressIntoCard(cardElem, stale);
        const staleContainer = cardElem.querySelector('.ambient-progress-badge');
        if (staleContainer) {
          staleContainer.setAttribute('data-ambient-stale', '1');
          staleContainer.style.opacity = '0.6';
          staleContainer.title = 'Veraltet (' + formatLoadedAgo(staleAt) + ') – wird aktualisiert';
        }
        staleShown = true;
      }
    }

    // Nach Fehlschlägen kurz warten, danach (begrenzt) erneut versuchen
    const retryState = fetchRetryState[cacheKey] || (fetchRetryState[cacheKey] = {attempts: 0, retryAt: 0});
    if (Date.now() < retryState.retryAt) {
      cardElem.removeAttribute('data-ambient-progress-processed');
      return false;
    }

    log('Hole Progress-Daten für Issue', issueIid);
    if (!staleShown) showProgressLoading(cardElem);

    loadProgressData(url, issueIid)
      .then(function (progressData) {
        clearProjectRequestBlock(projectKey);
        delete fetchRetryState[cacheKey];
        if (!progressData) {
          // sauber „keine Buchungen": kurz cachen, damit nicht jeder Reload alle Karten neu abfragt
          cardElem.querySelectorAll('.ambient-progress-badge[data-ambient-stale]').forEach(function (el) { el.remove(); });
          setProgressCacheEntry(cacheKey, NOT_FOUND_SENTINEL, NOT_FOUND_TTL_MS);
          if (hasExtraProjects) injectProgressIntoCard(cardElem, NOT_FOUND_SENTINEL);
          markPortalRefreshTimestamp();
          return;
        }
        setProgressCacheEntry(cacheKey, progressData);
        cardElem.setAttribute('data-ambient-loaded-at', String(Date.now()));
        injectProgressIntoCard(cardElem, progressData);
        markPortalRefreshTimestamp();
      }, function (reason) {
        error('Request-Fehler für Issue ' + issueIid + ':', reason);
        logPortalError(issueIid, reason);
        if (reason && reason.status) blockProjectRequests(projectKey, reason.status);
        cardElem.querySelectorAll('.ambient-progress-badge[data-ambient-stale]').forEach(function (el) {
          el.title = 'Veraltet – Aktualisierung fehlgeschlagen';
        });
        // vorübergehender Fehler: nicht cachen, später erneut versuchen (begrenzt)
        retryState.attempts += 1;
        retryState.retryAt = Date.now() + NEGATIVE_CACHE_MS;
        if (retryState.attempts < MAX_FETCH_RETRIES) {
          cardElem.removeAttribute('data-ambient-progress-processed');
        }
      })
      .catch(function (err) {
        error('Fehler beim Verarbeiten der Portal-Antwort für Issue ' + issueIid + ':', err);
      })
      .then(function () {
        clearProgressLoading(cardElem); // Platzhalter nie stehen lassen; echte Bars tragen kein data-ambient-loading mehr
      });
    return true;
  }

  /******************************************************************
   * Split-Labels: "scope::Name" als [Scope | Name] in Label-Farbe
   ******************************************************************/

  // Schätzung im Kartentitel („(3 SP)", „[Spike: 1,5h]", „(1 Tag)") als Badge statt im Text – der echte GitLab-Titel bleibt,
  // das Portal liest die Schätzung daraus. Standard-Muster wie beim Issue-Syncer des Portals.
  const DEFAULT_ESTIMATE_PATTERNS =
    'sp: [(\\[]\\s*(\\d+(?:[.,]\\d+)?)\\s*SP\\s*[)\\]]\n' +
    'timebox: [(\\[]\\s*(?:(?:Timebox|Spike)\\s*:?\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(h|std\\.?|stunden?|tage?|d)\\s*[)\\]]';
  // GitLabs Badge-Varianten (wie „Open"-Status), passen sich hellem/dunklem Theme an
  const ESTIMATE_BADGE_VARIANTS = {sp: 'badge-success', timebox: 'badge-warning', none: 'badge-danger'};
  let estimatePatternCache = {text: null, patterns: []};

  // Eine Zeile pro Muster: „sp: <Regex>" oder „timebox: <Regex>"; kaputte Zeilen landen in errors
  function parseEstimatePatterns(text) {
    const patterns = [];
    const errors = [];
    String(text || '').split('\n').forEach(function (line) {
      if (!line.trim()) return;
      const match = line.match(/^\s*(sp|timebox)\s*:\s*(.+?)\s*$/i);
      try {
        if (!match) throw new Error('Format „sp: <Regex>" / „timebox: <Regex>"');
        patterns.push({kind: match[1].toLowerCase(), regex: new RegExp(match[2], 'i')});
      } catch (e) {
        errors.push(line.trim());
      }
    });
    return {patterns: patterns, errors: errors};
  }

  function getEstimatePatterns() {
    const text = String(expSetting('estimatePatterns', DEFAULT_ESTIMATE_PATTERNS));
    if (estimatePatternCache.text !== text) {
      const parsed = parseEstimatePatterns(text);
      if (parsed.errors.length) warn('Ungültige Schätzungs-Muster ignoriert:', parsed.errors);
      estimatePatternCache = {
        text: text,
        patterns: parsed.patterns.length ? parsed.patterns : parseEstimatePatterns(DEFAULT_ESTIMATE_PATTERNS).patterns
      };
    }
    return estimatePatternCache.patterns;
  }

  // Erstes passendes Muster gewinnt; ohne Treffer kind „none"
  function parseEstimate(title, patterns) {
    for (let i = 0; i < patterns.length; i++) {
      const match = title.match(patterns[i].regex);
      if (!match) continue;
      const value = match[1] || '';
      // Gruppe 2 (optional) ist die Einheit: Tag/Tage/d → Tage, sonst Stunden
      const days = /^[td]/i.test(match[2] || '');
      const unit = days ? (value === '1' ? ' Tag' : ' Tage') : 'h';
      return {
        kind: patterns[i].kind,
        label: patterns[i].kind === 'sp' ? (value || '?') + ' SP' : ('Timebox ' + (value ? value + unit : '')).trim(),
        cleanTitle: (title.slice(0, match.index) + ' ' + title.slice(match.index + match[0].length)).replace(/\s+/g, ' ').trim()
      };
    }
    return {kind: 'none', label: '? SP', cleanTitle: title};
  }

  // Nur der Text-Knoten mit der Schätzung wird gekürzt, der Rest bleibt GitLabs (MR-Titel enthalten Links wie #123).
  // Rendert GitLab den Titel neu, steht die Schätzung wieder im Text → Badge wird neu gebaut.
  // showMissing: rotes „? SP" ohne Schätzung (Tickets ja, MRs nein – deren Ticket kann trotzdem geschätzt sein)
  // pinRight (Board-Karten): Badge fest oben rechts, der Titel bricht davor um
  function applyEstimateBadge(container, showMissing, pinRight) {
    const patterns = getEstimatePatterns();
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let textNode = null;
    let estimate = null;
    for (let node = walker.nextNode(); node && !textNode; node = walker.nextNode()) {
      if (node.parentElement.closest('.ambient-estimate-badge')) continue;
      const parsed = parseEstimate(node.data, patterns);
      if (parsed.kind !== 'none') {
        textNode = node;
        estimate = parsed;
      }
    }
    const existing = container.querySelector('.ambient-estimate-badge');
    const stripTitle = isFeatureOn('estimateStripTitle');
    if (!textNode && (existing || !showMissing)) return;
    if (!stripTitle && existing && existing.ambientTextNode === textNode) return; // Titel bleibt ungekürzt, Badge steht schon
    if (existing) existing.remove(); // GitLab hat den Text zurückgesetzt, nicht wiederherstellen

    const badge = createTextSpan(estimate ? estimate.label : '? SP', pinRight
      ? {float: 'right', marginLeft: '0.5rem', whiteSpace: 'nowrap'}
      : {marginLeft: '0.35em', whiteSpace: 'nowrap', verticalAlign: 'middle', fontSize: '0.55em', padding: '0.15em 0.5em',
        position: 'relative', top: '-0.18em'});
    badge.className = 'ambient-estimate-badge gl-badge badge badge-pill ' +
      ESTIMATE_BADGE_VARIANTS[estimate ? estimate.kind : 'none'];
    badge.dataset.label = badge.textContent;
    if (!textNode) badge.title = 'Keine Schätzung im Titel';
    if (pinRight) {
      badge.title = (badge.title ? badge.title + ' · ' : '') + 'Klick: nur „' + badge.textContent + '" zeigen, erneut: alle';
      badge.addEventListener('click', function (ev) {
        ev.preventDefault(); // Badge sitzt im Titel-Link, sonst öffnet sich das Ticket
        ev.stopPropagation();
        toggleEstimateFilter(badge.dataset.label);
      });
    }
    if (pinRight) container.prepend(badge); // Float muss vor dem Text stehen
    else if (textNode) textNode.after(badge);
    else container.appendChild(badge);
    if (!textNode) return;
    badge.ambientTextNode = textNode;
    badge.dataset.ambientOriginal = textNode.data;
    if (stripTitle) textNode.data = textNode.data.match(/^\s*/)[0] + estimate.cleanTitle; // führendes Leerzeichen nach einem Link bleibt
  }

  // Klick auf einen Board-Badge blendet alle Karten mit anderer Schätzung aus; per :has() greift das auch für
  // Karten, die GitLab später nachlädt. Nur bis zum Neuladen, nicht gespeichert.
  let estimateFilter = '';
  function toggleEstimateFilter(label) {
    estimateFilter = estimateFilter === label ? '' : label;
    let style = document.getElementById('ambient-estimate-filter');
    if (!style) {
      style = document.createElement('style');
      style.id = 'ambient-estimate-filter';
      document.head.appendChild(style);
    }
    const match = '.ambient-estimate-badge[data-label="' + CSS.escape(estimateFilter) + '"]';
    style.textContent = estimateFilter
      ? SEL.boardCard + ':not(:has(' + match + ')){display:none !important}' +
        SEL.boardCard + ' ' + match + '{outline:2px solid currentColor;outline-offset:1px}'
      : '';
  }

  // Board-Karten laufen über scanBoard (nur aktive Spalten), hier Issue-Detail/-Drawer und MR-Seite
  function applyEstimateBadges() {
    document.querySelectorAll(SEL.issueTitle).forEach(function (el) {
      applyEstimateBadge(el, true);
    });
    document.querySelectorAll(SEL.mrTitle + ', ' + SEL.mrStickyTitle).forEach(function (el) {
      applyEstimateBadge(el, false);
    });
  }

  function removeEstimateBadges(root) {
    (root || document).querySelectorAll('.ambient-estimate-badge').forEach(function (badge) {
      if (badge.ambientTextNode) badge.ambientTextNode.data = badge.dataset.ambientOriginal;
      badge.remove();
    });
  }

  const SPLIT_LABEL_EXCLUDED = '.gl-new-dropdown-panel, .gl-dropdown-menu, [role="listbox"], [role="menu"], ' +
    '[data-testid*="filtered-search"], .gl-filtered-search-token, .filtered-search-box';
  const SPLIT_LABEL_PATTERN = /^(.+)::(.+)$/;

  function getLabelColor(labelElem) {
    const textElem = labelElem.querySelector('.gl-label-text') || labelElem;
    const candidates = [textElem, labelElem];
    for (let i = 0; i < candidates.length; i++) {
      const bg = getComputedStyle(candidates[i]).backgroundColor;
      if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') return bg;
    }
    const cssVar = getComputedStyle(labelElem).getPropertyValue('--label-background-color').trim();
    return cssVar || '#6b7280';
  }

  // Label-Farbe als Schrift auf dem Seitenhintergrund: zu dunkel/hell → Richtung Weiß (Dark Mode) bzw. Schwarz mischen,
  // bis WCAG-Kontrast 4.5:1 erreicht ist (Farbton bleibt erkennbar)
  function readableOnPageBackground(color) {
    const rgb = parseCssColorToRgb(color);
    if (!rgb) return color;
    const dark = isGitLabDarkModeActive();
    const bg = dark ? {r: 24, g: 23, b: 29} : {r: 255, g: 255, b: 255};
    const lin = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = function (c) { return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b); };
    const ratio = function (c) {
      const a = lum(c), b = lum(bg);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const target = dark ? 255 : 0;
    let c = {r: rgb.r, g: rgb.g, b: rgb.b};
    for (let i = 0; i < 20 && ratio(c) < 4.5; i++) {
      c = {r: Math.round(c.r + (target - c.r) * 0.1), g: Math.round(c.g + (target - c.g) * 0.1), b: Math.round(c.b + (target - c.b) * 0.1)};
    }
    return 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')';
  }

  function createSplitLabel(labelElem, scope, name) {
    const color = getLabelColor(labelElem);
    const textElem = labelElem.querySelector('.gl-label-text') || labelElem;
    const font = getComputedStyle(textElem);
    const originalStyle = getComputedStyle(labelElem);
    const originalHeight = labelElem.getBoundingClientRect().height; // vor dem Ausblenden messen
    const el = document.createElement('span');
    el.className = 'ambient-split-label';
    el.setAttribute('role', 'link');
    el.setAttribute('aria-label', scope + '::' + name);
    el.title = scope + '::' + name; // volle Beschriftung, falls bei langen Namen gekürzt wird
    el.tabIndex = 0;
    applyStyles(el, {
      display: 'inline-flex',
      alignItems: 'stretch',
      border: '1px solid ' + color,
      borderRadius: '999px',
      overflow: 'hidden',
      cursor: 'pointer',
      boxSizing: 'border-box',
      alignSelf: 'center',
      minWidth: '0',
      verticalAlign: originalStyle.verticalAlign,
      height: originalHeight ? originalHeight + 'px' : '',
      margin: originalStyle.margin,
      fontFamily: font.fontFamily,
      fontSize: font.fontSize,
      fontWeight: font.fontWeight,
      lineHeight: font.lineHeight,
      whiteSpace: 'nowrap'
    });
    const left = createTextSpan(scope.charAt(0).toUpperCase() + scope.slice(1), {
      display: 'inline-flex',
      alignItems: 'center',
      background: color,
      color: getContrastTextColor(color, '#1f2937', '#ffffff'),
      padding: '0 8px'
    });
    const right = createTextSpan(name, {
      display: 'block', // Flex-Container können kein text-overflow: ellipsis
      lineHeight: '18px', // Pill 20px minus Rahmen, zentriert den Text
      background: 'var(--gl-background-color-default, #ffffff)',
      color: readableOnPageBackground(color), // wie bei GitLabs Scoped Labels: Label-Farbe als Schrift, bei Bedarf aufgehellt
      padding: '0 8px'
    });
    el.appendChild(left);
    el.appendChild(right);
    // Entfernbares Label (Ticket-Detail): eigenes „×" klickt GitLabs ausgeblendeten Entfernen-Button
    const close = labelElem.querySelector('.gl-label-close');
    if (close) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ambient-split-label-close';
      btn.textContent = '×';
      btn.setAttribute('aria-label', close.getAttribute('aria-label') || 'Remove label');
      applyStyles(btn, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        flex: '0 0 auto',
        width: '14px',
        height: '14px',
        border: '0',
        borderRadius: '50%',
        margin: '0 4px 0 -2px',
        padding: '0',
        background: 'transparent',
        color: right.style.color,
        font: 'inherit',
        lineHeight: '1',
        cursor: 'pointer'
      });
      btn.style.setProperty('--ambient-close-hover-bg', color);
      btn.style.setProperty('--ambient-close-hover-fg', getContrastTextColor(color, '#1f2937', '#ffffff'));
      el.style.background = right.style.background; // Hintergrund hinter dem Button, damit der Kreis frei steht
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        close.click();
      });
      el.appendChild(btn);
    }
    // Klick/Enter an das ausgeblendete Original weiterreichen: behält GitLabs Verhalten (z. B. Board filtern)
    const forward = function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      const link = labelElem.querySelector('a');
      if (link) link.click();
    };
    el.addEventListener('click', forward);
    el.addEventListener('keydown', function (ev) {
      if (ev.target === el && (ev.key === 'Enter' || ev.key === ' ')) forward(ev);
    });
    return el;
  }

  // Eingeklappte Spalten drehen den Label-Text (writing-mode: vertical) – dort bleibt GitLabs Original stehen
  // Erkennung über writing-mode, gedrehte Titel (transform) oder eine „collapsed"-Klasse an einem Vorfahren
  function isVerticalText(elem) {
    if (/vertical|sideways/.test(getComputedStyle(elem).writingMode || '')) return true;
    const title = elem.closest(SEL.listTitle);
    if (title && getComputedStyle(title).transform !== 'none' && getComputedStyle(title).transform !== '') return true;
    // „hide-collapsed" (MR-Sidebar) heißt nur „bei eingeklappter Sidebar ausblenden", nicht eingeklappt;
    // „page-with-super-sidebar-collapsed" sitzt am Seiten-Layout, wenn GitLabs linke Navigation eingeklappt ist
    return Boolean(elem.closest('[class*="collapsed"]:not(.hide-collapsed):not(.page-with-super-sidebar-collapsed)'));
  }

  function applySplitLabels(cardElem) {
    // Spalte wurde eingeklappt: Split-Label wieder entfernen, das Original wird sichtbar
    cardElem.querySelectorAll(SEL.cardLabel + '[data-ambient-split="1"]').forEach(function (labelElem) {
      if (!isVerticalText(labelElem)) return;
      const sibling = labelElem.nextElementSibling;
      if (sibling && sibling.classList.contains('ambient-split-label')) sibling.remove();
      labelElem.removeAttribute('data-ambient-split');
    });
    // verwaiste Split-Labels (Original wurde von GitLab neu gerendert) entfernen
    cardElem.querySelectorAll('.ambient-split-label').forEach(function (el) {
      const prev = el.previousElementSibling;
      if (!prev || prev.getAttribute('data-ambient-split') !== '1' || !prev.isConnected) el.remove();
    });
    cardElem.querySelectorAll(SEL.cardLabel + ':not([data-ambient-split])').forEach(function (labelElem) {
      // Dropdowns, Filterleiste: dort bleibt GitLabs Original (Auswahl/Filter funktionieren darüber)
      if (labelElem.closest(SPLIT_LABEL_EXCLUDED) || isVerticalText(labelElem)) return;
      const match = normalizeWhitespace(labelElem.textContent).match(SPLIT_LABEL_PATTERN);
      if (!match) {
        labelElem.setAttribute('data-ambient-split', '0'); // kein Scoped Label → nicht erneut prüfen
        return;
      }
      labelElem.after(createSplitLabel(labelElem, match[1], match[2].trim()));
      labelElem.setAttribute('data-ambient-split', '1');
    });
    cardElem.querySelectorAll(SEL.boardListHeader + ' .ambient-split-label').forEach(fitSplitLabel);
  }

  // Reicht der Platz im Spalten-Header nicht, fällt der Scope-Teil („Workflow") weg, damit mehr vom Namen
  // sichtbar bleibt (der volle Text steht im Tooltip)
  function fitSplitLabel(el) {
    const left = el.firstElementChild;
    const right = el.children[1];
    if (!left || !right) return;
    left.style.display = ''; // erst mit Scope probieren
    if (right.scrollWidth > right.clientWidth + 1) left.style.display = 'none';
  }

  function removeSplitLabels() {
    document.querySelectorAll('.ambient-split-label').forEach(function (el) { el.remove(); });
    document.querySelectorAll('[data-ambient-split]').forEach(function (el) { el.removeAttribute('data-ambient-split'); });
  }

  let scanRunCounter = 0;
  let totalFetchesSincePageLoad = 0;

  function scanBoard(projectSettings) {
    scanRunCounter += 1;
    issueNumberFontStylesCache = null;

    const rootBoardsApp = document.querySelector(SEL.boardsApp);
    if (!rootBoardsApp) {
      log(
        'scanBoard run #' +
        scanRunCounter +
        ', keine .boards-app gefunden – Board noch nicht initialisiert?'
      );
      return;
    }

    const boardLists = rootBoardsApp.querySelectorAll(SEL.boardList);
    log('scanBoard run #' + scanRunCounter + ', Listen gefunden:', boardLists.length);
    if (!boardLists.length) {
      qs(document, 'boardList'); // einmalige Warnung im Debug-Modus, falls GitLab das Markup geändert hat
      return;
    }

    if (!showEnabled) {
      // Spalten-Buttons (Auge + Sortierung) komplett entfernen; bei „an" baut ensureListSelectionCheckbox sie neu auf
      rootBoardsApp.querySelectorAll('.ambient-progress-list-toggle, .ambient-progress-sort-toggle')
        .forEach(function (button) { button.remove(); });
      rootBoardsApp.querySelectorAll('[data-ambient-hold]').forEach(function (el) { el.removeAttribute('data-ambient-hold'); });
      return;
    }

    const allowedLookup = projectSettings.allowedListLookup || {};
    loadAgeHighlightLookup(projectSettings.projectKey);
    loadHoldLookup(projectSettings.projectKey);
    const hasAllowedFilters = Object.keys(allowedLookup).length > 0;

    let newFetchesThisScan = 0;
    let limitReached = false;

    for (let li = 0; li < boardLists.length; li++) {
      if (limitReached) break;
      const boardListElem = boardLists[li];
      const header = getBoardListHeaderElement(boardListElem);
      const listName = getListNameFromBoardListElem(boardListElem, header);
      const displayListName = listName || '<unbekannt>';
      const listNameLower = listName ? normalizeListNameForMatching(listName) : '';
      const columnLabelText = getColumnLabelText(boardListElem, header);
      if (columnLabelText) boardColumnLabelSet[normalizeLabelNameForMatching(columnLabelText)] = true;

      if (header) updateColumnSp(boardListElem, header, projectSettings);
      if (listName && header) {
        ensureListSelectionCheckbox(
          header,
          listName,
          listNameLower,
          projectSettings
        );
      }

      let isAllowed = false;
      if (listNameLower && hasAllowedFilters) {
        isAllowed = Boolean(allowedLookup[listNameLower]);
      }
      const avgElem = header && header.querySelector('.ambient-column-avg');
      if (avgElem && !isAllowed) {
        avgElem.remove();
      }

      // Closed-Spalte: Script nur auf kürzlich geschlossenen Karten (null = Liste lädt noch)
      const isClosedList = isAllowed && isClosedListHeader(header, listNameLower);
      const closedIids = isClosedList ? getRecentlyClosedIids(projectSettings) : null;

      const cards = boardListElem.querySelectorAll(SEL.boardCard);
      log('Liste #' + li + ' "' + displayListName + '" allowed: ' + isAllowed + ', Karten: ' + cards.length);

      for (let k = 0; k < cards.length; k++) {
        const cardElem = cards[k];
        applyHoldDimming(cardElem);
        const titleLink = isFeatureOn('estimateBadge') && cardElem.querySelector(SEL.cardTitleLink);
        if (!isAllowed || (isClosedList && !(closedIids && closedIids.has(getIssueIidFromCard(cardElem))))) {
          markCardSkipped(cardElem);
          // inaktive Spalten (z. B. Closed): SP-Badge ja, rotes „? SP" nein
          if (titleLink) applyEstimateBadge(titleLink, false, true);
          continue;
        }
        cardElem.removeAttribute('data-ambient-skip');
        if (titleLink) applyEstimateBadge(titleLink, true, true);

        // in andere Spalte gezogen → Verweildauer neu bestimmen
        const trackedIid = getIssueIidFromCard(cardElem);
        const previousList = trackedIid ? lastListByIid[trackedIid] : undefined;
        if (trackedIid) lastListByIid[trackedIid] = columnLabelText || '';
        if (previousList !== undefined && previousList !== (columnLabelText || '')) {
          const movedIid = trackedIid;
          if (movedIid && projectSettings.projectPath) clearEnteredAtCaches(projectSettings.projectPath, movedIid);
          cardElem.querySelectorAll('.ambient-column-age, .ambient-activity').forEach(function (el) { el.remove(); });
          cardElem.removeAttribute('data-ambient-entered-at');
          cardElem.removeAttribute('data-ambient-progress-processed');
          cardElem.setAttribute('data-ambient-moved', '1');
          scheduleColumnAgeAverage(boardListElem);
        }

        if (cardElem.getAttribute('data-ambient-progress-processed') === '1') {
          continue;
        }

        const issueIid = getIssueIidFromCard(cardElem);

        if (!issueIid) {
          warn('Konnte Issue-IID für Karte nicht bestimmen, Karte wird übersprungen.');
          cardElem.setAttribute('data-ambient-progress-processed', '1');
          continue;
        }

        if (isFeatureOn('mrBadge')) {
          fetchAndDisplayMrInfo(projectSettings, issueIid, cardElem);
        }
        if (isFeatureOn('columnAge') && !isClosedList) { // Liegezeit in Closed sagt nichts
          fetchAndDisplayColumnAge(projectSettings, issueIid, cardElem, columnLabelText);
        }
        if (isFeatureOn('lastActivity') && !isClosedList) fetchAndDisplayLastActivity(projectSettings, issueIid, cardElem);
        if (isFeatureOn('cardActions')) injectCardActions(cardElem, issueIid, projectSettings);

        if (!isFeatureOn('progress')) {
          cardElem.setAttribute('data-ambient-progress-processed', '1');
          continue;
        }

        if (newFetchesThisScan >= MAX_NEW_FETCHES_PER_SCAN) {
          limitReached = true;
          break;
        }

        cardElem.setAttribute('data-ambient-progress-processed', '1');
        if (fetchAndDisplayProgress(projectSettings, issueIid, cardElem)) {
          newFetchesThisScan++;
          totalFetchesSincePageLoad++;
        }
      }
    }

    if (debugEnabled) { // Guard bleibt: die Zählung kostet zwei querySelectorAll pro Scan
      log(
        'scanBoard run #' + scanRunCounter + ': Listen ' + boardLists.length +
        ', Karten ' + rootBoardsApp.querySelectorAll(SEL.boardCard).length +
        ', Badges ' + rootBoardsApp.querySelectorAll('.ambient-progress-badge').length +
        ', neue Fetches ' + newFetchesThisScan + '/' + MAX_NEW_FETCHES_PER_SCAN +
        (limitReached ? ' (Limit erreicht)' : '') +
        ', gesamt seit Seitenaufruf ' + totalFetchesSincePageLoad
      );
    }

    if (limitReached) {
      log(
        'Scan-Limit erreicht (' + MAX_NEW_FETCHES_PER_SCAN +
        '), weitere Karten werden erst im nächsten Scan verarbeitet.'
      );
      // Ohne DOM-Änderung käme kein nächster Scan → selbst nachlegen, gedrosselt auf einen pro SCAN_LIMIT_RETRY_MS
      if (!scanLimitRetryTimer) {
        scanLimitRetryTimer = setTimeout(function () {
          scanLimitRetryTimer = null;
          if (rescanHook) rescanHook();
        }, SCAN_LIMIT_RETRY_MS);
      }
      setRateLimitWarning(true, boardLists.length);
      const now = Date.now();
      if (now - lastRateLimitToastAt >= RATE_LIMIT_TOAST_COOLDOWN_MS) {
        lastRateLimitToastAt = now;
        showToast({
          text:
            'Viele Tickets gleichzeitig geladen (' + MAX_NEW_FETCHES_PER_SCAN +
            '+) – bitte weniger Spalten auswählen.',
          variant: 'warning'
        });
      }
    } else {
      const cachedWarning = getCachedRateLimitWarning();
      if (cachedWarning && Date.now() - cachedWarning.triggeredAt >= RATE_LIMIT_WARNING_MIN_VISIBLE_MS) {
        setRateLimitWarning(false);
      }
    }
  }

  function shouldAttemptIssueDetailInjection() {
    const path = window.location.pathname;
    if (/\/work_items\/\d+/.test(path)) {
      return true;
    }
    const search = window.location.search || '';
    return search.includes('show=');
  }

  let lastDetailHref = null;
  let lastMrHref = null;

  function scanIssueDetail(projectSettings) {
    if (window.location.href !== lastDetailHref) {
      lastDetailHref = window.location.href;
      detailRetry.reset(); // SPA-Navigation: neue Ansicht bekommt wieder alle Versuche
    }
    if (!projectSettings) {
      log('scanIssueDetail übersprungen (Host/Project fehlt).');
      return;
    }
    if (!showEnabled) {
      log('scanIssueDetail übersprungen (Anzeigen-Toggle aus).');
      return;
    }
    if (!isFeatureOn('issueDetail')) {
      return;
    }
    if (!shouldAttemptIssueDetailInjection()) {
      return;
    }

    const wrapperList = document.querySelectorAll(SEL.detailWrapper);
    if (!wrapperList || !wrapperList.length) {
      log('scanIssueDetail: Attribute-Wrapper nicht gefunden.');
      detailRetry.schedule();
      return;
    }
    detailRetry.reset();

    for (let i = 0; i < wrapperList.length; i++) {
      const wrapper = wrapperList[i];
      const issueIid = getIssueIidFromDetailView(wrapper);
      if (!issueIid) {
        log('scanIssueDetail: IssueIID nicht bestimmbar für Attribute-Wrapper', wrapper);
        continue;
      }

      const alreadyInjected = wrapper.dataset.ambientProgressIssueIid;
      if (alreadyInjected === issueIid) {
        continue;
      }

      loadDetailProgress(projectSettings, issueIid, wrapper, 'ambientProgressIssueIid', function (data, url, tsUrl) {
        injectProgressIntoIssueDetail(wrapper, data, url, tsUrl, issueIid);
      });
    }
  }

  function getIssueIidFromMRTitle() {
    const titleEl = document.querySelector(SEL.mrTitle);
    if (!titleEl) return null;

    // Priorität 1: <a data-iid="..."> Link im Titel
    const issueLink = titleEl.querySelector('a[data-iid]');
    if (issueLink) {
      const iid = issueLink.getAttribute('data-iid');
      if (iid) return iid;
    }

    // Priorität 2: Text-Pattern "#<ID>" im Titel – nur eindeutig (genau eine verschiedene ID), sonst raten wir falsch
    const text = titleEl.textContent || '';
    const ids = (text.match(/#(\d+)/g) || []).filter(function (id, i, all) { return all.indexOf(id) === i; });
    return ids.length === 1 ? ids[0].slice(1) : null;
  }

  // "[Label]\n/quick\n/actions" → [{label, body}]
  function parseTicketActions(text) {
    const actions = [];
    let current = null;
    String(text || '').split('\n').forEach(function (line) {
      const header = line.trim().match(/^\[(.+)\]$/);
      if (header) {
        current = {label: header[1].trim(), lines: []};
        actions.push(current);
      } else if (current) {
        current.lines.push(line);
      }
    });
    return actions
      .map(function (a) {
        return {label: a.label, body: a.lines.join('\n').trim()};
      })
      .filter(function (a) {
        return a.body;
      });
  }

  // Postet Quick Actions als Kommentar aufs Ticket – nutzt die GitLab-Session, kein Token.
  function runTicketAction(projectPath, issueIid, body) {
    if (!isNumericId(issueIid)) return Promise.reject(new Error('Ungültige Issue-IID'));
    return glApi(projectPath, '/issues/' + issueIid + '/notes', 'Ticket-Aktion',
      {method: 'POST', body: JSON.stringify({body: body})});
  }

  // Quick Actions, die Tickets schließen/umhängen, vor dem Absenden bestätigen lassen
  const DESTRUCTIVE_QUICK_ACTION = /^\/(close|reopen|merge|delete|move)\b/im;

  // Führt eine Ticket-Aktion aus (mit Rückfrage bei schließenden Aktionen) und meldet das Ergebnis als Toast
  function runTicketActionWithFeedback(projectSettings, issueIid, action, onDone) {
    if (DESTRUCTIVE_QUICK_ACTION.test(action.body) &&
      !window.confirm('„' + action.label + '“ auf #' + issueIid + ' ausführen?\n\n' + action.body)) {
      if (onDone) onDone();
      return;
    }
    runTicketAction(projectSettings.projectPath, issueIid, action.body)
      .then(function () {
        showToast({text: '„' + action.label + '“ auf #' + issueIid + ' ausgeführt', variant: 'success'});
      })
      .catch(function (err) {
        error('Ticket-Aktion fehlgeschlagen:', err);
        showToast({text: '„' + action.label + '“ fehlgeschlagen: ' + err.message, variant: 'warning'});
      })
      .then(function () {
        if (onDone) onDone();
      });
  }

  function createTicketActionsRow(projectSettings, issueIid) {
    const actions = parseTicketActions(projectSettings && projectSettings.ticketActions);
    if (!actions.length || !issueIid) return null;

    const row = document.createElement('div');
    row.className = 'ambient-ticket-actions-row';
    applyStyles(row, {
      display: 'flex',
      gap: '0.35rem',
      flexWrap: 'wrap',
      marginTop: '0.5rem'
    });

    actions.forEach(function (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.title = action.body;
      button.className = 'ambient-btn btn gl-button btn-default btn-sm';
      button.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        runTicketActionWithFeedback(projectSettings, issueIid, action, function () {
          button.disabled = false;
        });
      });
      row.appendChild(button);
    });
    return row;
  }

  // Menü im GitLab-Stil an einen Toggle-Button hängen. Das Menü hängt am body (position: fixed), damit es nicht
  // vom Karten-Container abgeschnitten wird. Maus-/Pointer-Events werden gestoppt, weil GitLabs Board-Karte das
  // Ticket schon bei mouseup öffnet und Sortable bei pointerdown mit dem Ziehen beginnt.
  function attachDropdownMenu(toggle, buildItems, title) {
    toggle.classList.add('js-no-trigger');
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('data-ambient-menu-toggle', '');
    toggle.setAttribute('aria-expanded', 'false');
    let menu = null;

    function onOutside(ev) {
      if (menu && !menu.contains(ev.target) && !toggle.contains(ev.target)) close();
    }

    function onKey(ev) {
      if (!menu) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        close();
        toggle.focus();
      } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        const items = Array.prototype.slice.call(menu.querySelectorAll('[role="menuitem"]'));
        const index = items.indexOf(document.activeElement);
        const next = ev.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
        items[next].focus();
      }
    }

    function close() {
      if (!menu) return;
      menu.remove();
      menu = null;
      toggle.setAttribute('aria-expanded', 'false');
      document.removeEventListener('click', onOutside, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', close, true);
    }

    function open() {
      menu = document.createElement('div');
      menu.className = 'ambient-dropdown-menu';
      menu.setAttribute('role', 'menu');
      if (title) {
        const header = createTextSpan(title);
        header.className = 'ambient-dropdown-title';
        menu.appendChild(header);
      }
      const list = document.createElement('div');
      list.className = 'ambient-dropdown-list';
      menu.appendChild(list);
      buildItems().forEach(function (entry) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'ambient-dropdown-item js-no-trigger';
        item.setAttribute('role', 'menuitem');
        item.appendChild(createTextSpan(entry.label, {fontWeight: entry.sub ? '600' : '400'}));
        if (entry.sub) item.appendChild(createTextSpan(entry.sub, {fontSize: '12px', opacity: '0.7'}));
        if (entry.title) item.title = entry.title;
        item.addEventListener('click', function (ev) {
          ev.stopPropagation();
          ev.preventDefault();
          close();
          entry.onSelect();
        });
        if (entry.onMiddleSelect) {
          // Mittelklick: Eintrag öffnen, Menü bleibt offen (wie Links im Browser)
          item.addEventListener('mousedown', function (ev) {
            if (ev.button === 1) ev.preventDefault(); // kein Autoscroll-Cursor
          });
          item.addEventListener('auxclick', function (ev) {
            if (ev.button !== 1) return;
            ev.stopPropagation();
            ev.preventDefault();
            entry.onMiddleSelect();
          });
        }
        list.appendChild(item);
      });
      document.body.appendChild(menu);
      const rect = toggle.getBoundingClientRect();
      menu.style.top = Math.round(rect.bottom + 4) + 'px';
      menu.style.left = Math.max(8, Math.min(Math.round(rect.left), window.innerWidth - menu.offsetWidth - 8)) + 'px';
      toggle.setAttribute('aria-expanded', 'true');
      document.addEventListener('click', onOutside, true);
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('scroll', close, true);
      const first = menu.querySelector('[role="menuitem"]');
      if (first) first.focus();
    }

    // mousedown & Co. fängt installNoTriggerGuard ab (sonst startet GitLab Drag oder öffnet die Karte)
    toggle.addEventListener('click', function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      if (menu) {
        close();
      } else {
        open();
      }
    });
  }

  // Dropdown im GitLab-Stil (Blitz-Icon): zeigt die Ticket-Aktionen als Menü; Karten-Footer und Issue-Detail.
  // Das Menü hängt am body (position: fixed), damit es nicht vom Karten-Container abgeschnitten wird.
  function createTicketActionsDropdown(projectSettings, issueIid, withLabel) {
    const actions = parseTicketActions(projectSettings && projectSettings.ticketActions);
    if (!actions.length || !issueIid) return null;
    const wrap = document.createElement('span');
    wrap.className = 'ambient-card-actions';
    // position + z-index: GitLabs Karte legt einen unsichtbaren Link (a.board-card-button, inset-0) über alles, was
    // nicht darüber liegt – ohne das würde jeder Klick das Ticket öffnen
    applyStyles(wrap, {display: 'inline-flex', alignItems: 'center', marginLeft: withLabel ? '0' : '6px', position: 'relative', zIndex: '25'});
    wrap.classList.add('js-no-trigger');

    const toggle = document.createElement('button');
    toggle.type = 'button';
    // GitLabs eigene Button-Klassen: Karte = Icon-Button wie das Zahnrad, Detail = Button mit Text
    toggle.className = 'ambient-btn ambient-dropdown-toggle btn gl-button btn-sm ' +
      (withLabel ? 'btn-default' : 'btn-default btn-default-tertiary btn-icon');
    toggle.title = t('Ticket-Aktionen');
    toggle.setAttribute('aria-label', t('Ticket-Aktionen'));
    toggle.innerHTML = KEBAB_ICON_SVG +
      (withLabel ? '<span class="gl-button-text">' + t('Ticket-Aktionen') + '</span>' + CHEVRON_DOWN_ICON_SVG : '');
    if (!withLabel) {
      applyStyles(toggle, {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        minWidth: '24px', width: '24px', height: '24px', padding: '0', flex: '0 0 auto'
      });
    }

    attachDropdownMenu(toggle, function () {
      return actions.map(function (action) {
        return {
          label: action.label,
          title: action.body,
          onSelect: function () { runTicketActionWithFeedback(projectSettings, issueIid, action); }
        };
      });
    }, t('Ticket-Aktionen'));
    wrap.appendChild(toggle);
    return wrap;
  }

  // GitLabs Board-Karte öffnet das Ticket bei mouseup und startet das Ziehen bei pointerdown. Events auf unseren
  // Aktions-Elementen werden deshalb schon in der Capture-Phase am document gestoppt (der Klick selbst läuft weiter).
  function installNoTriggerGuard() {
    ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'dragstart'].forEach(function (type) {
      document.addEventListener(type, function (ev) {
        const target = ev.target;
        if (target && target.closest && target.closest('.ambient-card-actions, .ambient-dropdown-menu, [data-ambient-menu-toggle]')) {
          ev.stopPropagation();
        }
      }, true);
    });
  }

  function injectCardActions(cardElem, issueIid, projectSettings) {
    if (cardElem.querySelector('.ambient-card-actions')) return;
    const footer = cardElem.querySelector(SEL.cardFooter);
    const dropdown = footer && createTicketActionsDropdown(projectSettings, issueIid, false);
    if (dropdown) footer.appendChild(dropdown);
  }

  // Ticket- und MR-Seitenleiste: Balken-Zeile in den (schon platzierten) Container zeichnen
  function fillDetailBadge(container, progressData, portalUrl, timesheetUrl, buttonsFeature) {
    const theme = getThemeAwareBarStyles({barOverrides: {flex: '1 1 auto', minWidth: '0'}});
    container.style.display = showEnabled ? '' : 'none';
    container.style.color = theme.textColor;
    container.innerHTML = '';
    container.appendChild(buildProgressRow('ambient-progress-row ambient-progress-row-detail', progressData, theme.styles,
      portalUrl, timesheetUrl, buttonsFeature));
  }

  function injectProgressIntoMRDetail(assigneeBlock, progressData, portalUrl, timesheetUrl, projectSettings, issueIid) {
    const parent = assigneeBlock && assigneeBlock.parentElement;
    if (!parent || !progressData) return;
    let container = parent.querySelector('.ambient-progress-mr-badge');
    if (!container) {
      container = document.createElement('div');
      container.className = 'ambient-progress-mr-badge';
      parent.insertBefore(container, assigneeBlock);
    }
    fillDetailBadge(container, progressData, portalUrl, timesheetUrl, 'mrPortalButtons');
    const actionsRow = isFeatureOn('mrActions') && createTicketActionsRow(projectSettings, issueIid);
    if (actionsRow) container.appendChild(actionsRow);
  }

  // Ticket- und MR-Seitenleiste: aus dem Cache zeichnen oder einmal laden. markElem.dataset[markKey] bekommt die IID,
  // damit der Scan die Ansicht überspringt – schon vor dem Request, sonst fragt jeder Scan nach Fehler erneut an.
  function loadDetailProgress(projectSettings, issueIid, markElem, markKey, render) {
    if (!issueIid || !markElem) return;
    const url = buildPortalUrl(projectSettings, issueIid);
    const cacheKey = buildProgressCacheKey(projectSettings, issueIid);
    if (!url || !cacheKey) {
      warn('Keine Portal-Basis oder Projekt-ID für', projectSettings.projectPath, '; Detail-Fortschritt wird nicht geladen.');
      return;
    }
    const timesheetUrl = buildTimesheetUrl(projectSettings, issueIid);
    const cached = findProgressCacheEntryForIssue(projectSettings, issueIid);
    if (!cached && isProjectRequestBlocked(projectSettings.projectKey)) return;
    markElem.dataset[markKey] = issueIid;
    if (cached) {
      log('Detail liest Cache (Projekt', projectSettings.projectPath + ', Issue', issueIid + ')');
      render(cached, url, timesheetUrl);
      return;
    }
    log('Detail lädt Progress-Daten (Projekt', projectSettings.projectPath + ', Issue', issueIid + ')');
    totalFetchesSincePageLoad++;
    loadProgressData(url, issueIid)
      .then(function (progressData) {
        clearProjectRequestBlock(projectSettings.projectKey);
        if (!progressData) return;
        setProgressCacheEntry(cacheKey, progressData);
        render(progressData, url, timesheetUrl);
      })
      .catch(function (err) {
        error('Request-Fehler für Issue ' + issueIid + ' (Detailansicht):', err);
        if (err && err.status) blockProjectRequests(projectSettings.projectKey, err.status);
      });
  }

  /******************************************************************
   * Ticket-Assignee-Umzuweisen auf der MR-Detailseite
   ******************************************************************/

  function loadMergeRequestDetails(projectPath, mrIid) {
    if (!isNumericId(mrIid)) return Promise.reject(new Error('Ungültige MR-IID'));
    return glApi(projectPath, '/merge_requests/' + mrIid, 'MR')
      .then(function (mr) {
        return {
          author: mr.author || null,
          assignee: (mr.assignees && mr.assignees[0]) || mr.assignee || null,
          reviewer: (mr.reviewers && mr.reviewers[0]) || null
        };
      });
  }

  function getMrIidFromLocation() {
    const match = window.location.pathname.match(/\/merge_requests\/(\d+)/);
    return match ? match[1] : null;
  }

  function loadIssueAssignees(projectPath, issueIid) {
    if (!isNumericId(issueIid)) return Promise.reject(new Error('Ungültige Issue-IID'));
    return glApi(projectPath, '/issues/' + issueIid, 'Ticket').then(function (issue) {
      return issue.assignees || [];
    });
  }

  function updateIssueAssignee(projectPath, issueIid, userId) {
    if (!isNumericId(issueIid)) return Promise.reject(new Error('Ungültige Issue-IID'));
    return glApi(projectPath, '/issues/' + issueIid, 'Assignee setzen',
      {method: 'PUT', body: JSON.stringify({assignee_ids: [userId]})});
  }

  function createTicketAssigneeContainer() {
    const container = document.createElement('div');
    container.className = 'ambient-ticket-assignee-badge';
    applyStyles(container, {
      padding: '0.5rem 0',
      borderBottomStyle: 'solid',
      borderBottomWidth: '1px',
      borderColor: 'var(--gl-border-color-subtle)',
      background: THEME_BG,
      fontSize: '12px',
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '0.4rem'
    });
    return container;
  }

  // Inhalt des Ticket-Assignee-Blocks: data = {status} (Laden/Fehler) oder {assignees, mrInfo}.
  // Auch die Einstellungs-Vorschau nutzt das mit Beispieldaten, damit sie genau wie die MR-Seite aussieht.
  function renderTicketAssigneeBlock(container, data, onAssign) {
    container.innerHTML = '';
    const label = document.createElement('span');
    label.textContent = 'Ticket-Assignee:';
    applyStyles(label, {fontWeight: '600', opacity: '0.8'});
    container.appendChild(label);

    const currentWrap = document.createElement('span');
    applyStyles(currentWrap, {display: 'inline-flex', alignItems: 'center', gap: '0.25rem'});
    container.appendChild(currentWrap);

    const quickActionsWrap = document.createElement('span');
    applyStyles(quickActionsWrap, {display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem'});
    container.appendChild(quickActionsWrap);

    if (data.status) {
      currentWrap.textContent = data.status;
      return;
    }

    const assignees = data.assignees;
    const currentId = assignees[0] ? assignees[0].id : null;
    if (assignees.length) {
      const avatar = document.createElement('img');
      avatar.src = assignees[0].avatar_url;
      avatar.alt = assignees[0].name;
      applyStyles(avatar, {width: '16px', height: '16px', borderRadius: '50%'});
      currentWrap.appendChild(avatar);
      const name = document.createElement('span');
      name.textContent = assignees[0].name;
      currentWrap.appendChild(name);
    } else {
      currentWrap.textContent = 'Niemand zugewiesen';
    }

    const shownIds = {};
    [
      [data.mrInfo.assignee, 'MR-Assignee zuweisen'],
      [data.mrInfo.author, 'MR-Author zuweisen'],
      [data.mrInfo.reviewer, 'MR-Reviewer zuweisen']
    ].forEach(function (entry) {
      const user = entry[0];
      if (!user || shownIds[user.id] || user.id === currentId) return;
      shownIds[user.id] = true;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ambient-btn btn gl-button btn-default btn-sm';
      applyStyles(button, {display: 'inline-flex', alignItems: 'center', gap: '0.25rem'});

      const avatar = document.createElement('img');
      avatar.src = user.avatar_url;
      avatar.alt = user.name;
      applyStyles(avatar, {width: '14px', height: '14px', borderRadius: '50%'});
      button.appendChild(avatar);

      const text = document.createElement('span');
      text.textContent = entry[1] + ': ' + user.name;
      applyStyles(text, {fontSize: '11px'});
      button.appendChild(text);

      if (onAssign) {
        button.addEventListener(
          'click',
          function (ev) {
            ev.stopPropagation();
            ev.preventDefault();
            onAssign(user, button);
          },
          true
        );
      }
      quickActionsWrap.appendChild(button);
    });
  }

  function injectIssueAssigneeBlock(assigneeBlock, projectPath, issueIid) {
    const parent = assigneeBlock.parentElement;
    if (!parent || !projectPath || !issueIid) return;

    let container = parent.querySelector('.ambient-ticket-assignee-badge');
    if (!container) {
      container = createTicketAssigneeContainer();
      parent.insertBefore(container, assigneeBlock);
    }
    parent.dataset.ambientTicketAssigneeIid = issueIid;
    renderTicketAssigneeBlock(container, {status: 'Lädt…'});

    const mrIid = getMrIidFromLocation();

    Promise.all([
      loadIssueAssignees(projectPath, issueIid),
      mrIid
        ? loadMergeRequestDetails(projectPath, mrIid)
        : Promise.resolve({author: null, assignee: null, reviewer: null})
    ])
      .then(function (results) {
        renderTicketAssigneeBlock(container, {assignees: results[0], mrInfo: results[1]}, function (user, button) {
          button.disabled = true;
          updateIssueAssignee(projectPath, issueIid, user.id)
            .then(function () {
              injectIssueAssigneeBlock(assigneeBlock, projectPath, issueIid);
            })
            .catch(function (err) {
              button.disabled = false;
              error('Konnte Ticket-Assignee nicht aktualisieren für Issue', issueIid, err);
            });
        });
      })
      .catch(function (err) {
        error('Konnte Ticket-Assignee-Infos nicht laden für Issue', issueIid, err);
        renderTicketAssigneeBlock(container, {status: 'Fehler beim Laden'});
      });
  }

  function scanMergeRequestPage(projectSettings) {
    if (window.location.href !== lastMrHref) {
      lastMrHref = window.location.href;
      mrRetry.reset();
    }
    if (!projectSettings) {
      log('scanMergeRequestPage übersprungen (Host/Project fehlt).');
      return;
    }
    if (!showEnabled) {
      log('scanMergeRequestPage übersprungen (Anzeigen-Toggle aus).');
      return;
    }

    const issueIid = getIssueIidFromMRTitle();
    if (!issueIid) {
      log('scanMergeRequestPage: Keine Issue-IID im MR-Titel gefunden.');
      return;
    }

    const assigneeBlock = document.querySelector(SEL.mrAssigneeBlock);
    if (!assigneeBlock) {
      log('scanMergeRequestPage: Assignee-Block nicht gefunden, retry...');
      mrRetry.schedule();
      return;
    }

    mrRetry.reset();

    const parent = assigneeBlock.parentElement;
    if (isFeatureOn('mrPageProgress') && (!parent || parent.dataset.ambientProgressMrIssueIid !== issueIid)) {
      loadDetailProgress(projectSettings, issueIid, parent, 'ambientProgressMrIssueIid', function (data, url, tsUrl) {
        injectProgressIntoMRDetail(assigneeBlock, data, url, tsUrl, projectSettings, issueIid);
      });
    }
    if (isFeatureOn('mrAssigneeButtons') && (!parent || parent.dataset.ambientTicketAssigneeIid !== issueIid)) {
      injectIssueAssigneeBlock(assigneeBlock, projectSettings.projectPath, issueIid);
    }
  }

  function getIssueIidFromDetailView(detailElem) {
    const fromShow = parseIssueIidFromShowParam();
    if (fromShow) return fromShow;

    const pathMatch = window.location.pathname.match(/\/work_items\/(\d+)/);
    if (pathMatch) {
      return pathMatch[1];
    }

    if (detailElem) {
      const ancestor =
        detailElem.closest('[work-item-iid]') ||
        detailElem.closest('[data-work-item-iid]');
      if (ancestor) {
        return (
          ancestor.getAttribute('work-item-iid') ||
          ancestor.getAttribute('data-work-item-iid') ||
          null
        );
      }
    }

    return null;
  }

  function parseIssueIidFromShowParam() {
    try {
      const params = new URLSearchParams(window.location.search);
      const encoded = params.get('show');
      if (!encoded) return null;
      const decoded = atob(decodeURIComponent(encoded));
      const parsed = JSON.parse(decoded);
      if (parsed && parsed.iid) {
        return String(parsed.iid);
      }
    } catch (e) {
      log('Konnte show-Parameter nicht parsen:', e);
    }
    return null;
  }

  // settingsOverride: nur die Einstellungs-Vorschau (Beispiel-Ticket-Aktionen)
  // SP aus dem Titel der Ticketansicht (Seite oder Board-Drawer)
  function getDetailSp() {
    const titleEl = document.querySelector(SEL.issueTitle);
    const parsed = titleEl ? parseEstimate(titleEl.textContent, getEstimatePatterns()) : null;
    return parsed && parsed.kind === 'sp' ? extractHourNumber(parsed.label) : null;
  }

  function injectProgressIntoIssueDetail(detailWrapperElem, progressData, portalUrl, timesheetUrl, issueIid, settingsOverride) {
    if (!detailWrapperElem || !progressData) return;
    if (!settingsOverride && !progressData.costInfo) { // Geldgrenzen wie auf der Karte (Vorschau bringt eigene Daten mit)
      const ps = currentScanContext && currentScanContext.projectSettings;
      const costInfo = costInfoForSp(ps, getDetailSp(), progressData);
      if (costInfo) progressData = Object.assign({}, progressData, {costInfo: costInfo});
    }

    let container = detailWrapperElem.querySelector('.ambient-progress-detail-badge');
    if (!container) {
      container = document.createElement('div');
      container.className = 'ambient-progress-detail-badge';
      const assigneesSection = detailWrapperElem.querySelector(SEL.detailAssignees);
      detailWrapperElem.insertBefore(container, assigneesSection || detailWrapperElem.firstChild);
    }
    fillDetailBadge(container, progressData, portalUrl, timesheetUrl, 'issuePortalButtons');

    const actionSettings = settingsOverride || (currentScanContext && currentScanContext.projectSettings);
    if (issueIid && actionSettings && isFeatureOn('issueActions')) {
      const dropdown = createTicketActionsDropdown(actionSettings, issueIid, true);
      if (dropdown) {
        applyStyles(dropdown, {marginTop: '0.5rem'});
        container.appendChild(dropdown);
      }
    }
  }

  function applyShowFlagToDetailBadges() {
    const badges = document.querySelectorAll('.ambient-progress-detail-badge, .ambient-progress-mr-badge');
    for (let i = 0; i < badges.length; i++) {
      badges[i].style.display = showEnabled ? '' : 'none';
    }
  }

  function ensureListSelectionCheckbox(
    header,
    listName,
    listNameLower,
    projectSettings
  ) {
    if (!header || !listName || !listNameLower) return;
    // Als Icon-Button in GitLabs Button-Gruppe (+ / ⚙); eingeklappte Spalten blenden die Gruppe selbst aus
    let buttonGroup = header.querySelector(SEL.boardListButtons);
    // GitLabs Closed-Liste hat keine Button-Gruppe → eigene neben dem Zähler, sonst ist das Auge dort nicht schaltbar
    if (isClosedListHeader(header, listNameLower)) {
      const ownGroup = header.querySelector('.ambient-closed-buttons');
      const countBadge = header.querySelector(SEL.issueCountBadge);
      if (isVerticalText(header) || !countBadge) {
        if (ownGroup) ownGroup.remove();
        return;
      }
      if (!buttonGroup) {
        buttonGroup = document.createElement('div');
        buttonGroup.className = 'ambient-closed-buttons board-list-button-group gl-flex gl-pl-2';
        countBadge.after(buttonGroup);
      }
    }
    if (!buttonGroup) return;

    let button = buttonGroup.querySelector('button.ambient-progress-list-toggle');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'ambient-progress-list-toggle btn gl-button btn-default btn-sm btn-icon';
      buttonGroup.insertBefore(button, buttonGroup.firstChild);
      button.addEventListener('click', function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        const key = button.dataset.ambientProgressList;
        const updatedLookup = Object.assign({}, projectSettings.allowedListLookup || {});
        if (updatedLookup[key]) {
          delete updatedLookup[key];
        } else {
          updatedLookup[key] = true;
        }
        projectSettings.allowedListLookup = updatedLookup;
        projectSettings.listFilterMode = 'explicit';
        writeListSelectionEntry(projectSettings.projectKey, updatedLookup, true);
        scanBoard(projectSettings);
      });
    }

    const active = Boolean(projectSettings.allowedListLookup && projectSettings.allowedListLookup[listNameLower]);
    button.dataset.ambientProgressList = listNameLower;
    if (button.dataset.ambientActive !== String(active)) {
      button.dataset.ambientActive = String(active);
      button.innerHTML = gitlabIconSvg(active ? 'eye' : 'eye-slash', 'gl-button-icon gl-icon s16 gl-fill-current');
    }
    const label = active ? 'Script für diese Spalte ausschalten' : 'Script für diese Spalte einschalten';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(active));
    // ohne Portal-URL + Projekt-ID hat das Auge nichts zu schalten; Sortieren bleibt
    button.style.display = projectSettings.projectId && projectSettings.portalBaseUrl ? '' : 'none';
    ensureColumnSortButton(header, buttonGroup, button, projectSettings);
  }

  // Sortier-Menü pro Spalte (nur für Label-Spalten): Unassigned nach oben / nach Assignee gruppieren
  function ensureColumnSortButton(header, buttonGroup, eyeButton, projectSettings) {
    const hasLabel = Boolean(header.querySelector(SEL.listTitleLabel));
    let sortButton = buttonGroup.querySelector('button.ambient-progress-sort-toggle');
    if (!hasLabel) {
      if (sortButton) sortButton.remove();
      return;
    }
    if (sortButton) return;
    sortButton = document.createElement('button');
    sortButton.type = 'button';
    sortButton.className = 'ambient-progress-sort-toggle btn gl-button btn-default btn-sm btn-icon';
    sortButton.title = t('Spalte sortieren');
    sortButton.setAttribute('aria-label', t('Spalte sortieren'));
    sortButton.innerHTML = gitlabIconSvg('sort-lowest', 'gl-button-icon gl-icon s16 gl-fill-current');
    eyeButton.insertAdjacentElement('afterend', sortButton);
    attachDropdownMenu(sortButton, function () {
      const column = getColumnLabelText(header.closest(SEL.boardList), header);
      return [
        {
          label: t('Unassigned nach oben'),
          title: 'Ändert die Reihenfolge in dieser Spalte für das ganze Team',
          onSelect: function () { sortBoardColumns(projectSettings, 'unassigned', column); }
        },
        {
          label: t('Nach Assignee gruppieren'),
          title: 'Ändert die Reihenfolge in dieser Spalte für das ganze Team',
          onSelect: function () { sortBoardColumns(projectSettings, 'assignee', column); }
        }
      ];
    }, t('Spalte sortieren'));
  }

  /******************************************************************
   * Toolbar (Debug/Anzeigen – Dark Mode)
   ******************************************************************/

  function refreshPortalBaseWarning(projectSettings) {
    if (!isBoardView() && !isIssueDetailView()) {
      return;
    }
    const baseUrl = getPortalBaseUrl(projectSettings);
    if (!baseUrl && projectSettings.portalWarning !== false) {
      showPortalWarningToast();
    }
  }

  // Jetzt aktualisieren: alles verwerfen und neu scannen, ohne die Seite neu zu laden (Scroll bleibt erhalten)
  function softRefresh(projectSettings) {
    clearProgressCache();
    if (projectSettings) clearProjectRequestBlock(projectSettings.projectKey);
    Object.keys(fetchRetryState).forEach(function (key) { delete fetchRetryState[key]; });
    Object.keys(mrListCache).forEach(function (key) { delete mrListCache[key]; });
    Object.keys(mrListFailedAt).forEach(function (key) { delete mrListFailedAt[key]; });
    Object.keys(columnEnteredAtCache).forEach(function (key) { delete columnEnteredAtCache[key]; });
    Object.keys(labelEventsCache).forEach(function (key) { delete labelEventsCache[key]; });
    Object.keys(mrPipelineRequests).forEach(function (key) { delete mrPipelineRequests[key]; });
    enteredAtStore = {};
    storageRemove(LS_KEY_ENTERED_AT);
    updateLastRefreshLabel();
    showToast({text: t('Cache geleert, aktualisiere…'), variant: 'info'});
    applyExperimentChange();
  }

  let switchIdCounter = 0;

  // Ganze Zeile ist ein <label>: Klick irgendwo schaltet um, die Checkbox (role=switch) trägt Zustand und Fokus.
  // options: desc (zweite Zeile), where (Chip hinter dem Label), child (Unter-Feature, eingerückt), compact (Pill im Kopf)
  function makeSwitch(labelText, checked, onChange, options) {
    const opts = options || {};
    switchIdCounter += 1;
    const labelId = 'ambient-switch-label-' + switchIdCounter;
    const wrapper = document.createElement('label');
    wrapper.className = 'ambient-setting-row ambient-switch-row' + (opts.compact ? ' ambient-switch-compact' : '');

    if (opts.child) {
      const elbow = document.createElement('span');
      elbow.className = 'ambient-switch-elbow';
      elbow.setAttribute('aria-hidden', 'true');
      // ↳-Pfeil; fill per style, weil GitLabs CSS SVGs sonst flächig füllt
      elbow.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" style="fill:none;stroke:currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path style="fill:none" d="M3 2v5a3 3 0 0 0 3 3h7M10 7l3 3-3 3"/></svg>';
      wrapper.appendChild(elbow);
    }

    const text = createRowText(labelText, opts.desc, opts.where);
    const labelSpan = text.firstChild.firstChild;
    labelSpan.id = labelId;
    wrapper.ambientLabel = labelSpan;

    // natives Checkbox-Element, als Schalter gezeichnet (.ambient-switch-input im Stylesheet)
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'ambient-switch-input';
    checkbox.setAttribute('role', 'switch');
    checkbox.setAttribute('aria-labelledby', labelId);
    if (opts.desc) {
      text.lastChild.id = labelId + '-desc';
      checkbox.setAttribute('aria-describedby', text.lastChild.id);
    }
    checkbox.checked = checked;
    checkbox.addEventListener('change', function () {
      onChange(checkbox.checked);
    });

    wrapper.appendChild(text);
    wrapper.appendChild(checkbox);
    return wrapper;
  }

  // 20px-Icon für die Buttons in der Breadcrumb-Zeile (Zahnrad, MR-Links)
  function createHeaderIcon(svgHtml) {
    const icon = document.createElement('span');
    icon.className = 'ambient-header-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = svgHtml;
    const svg = icon.querySelector('svg');
    if (svg) svg.setAttribute('focusable', 'false');
    return icon;
  }

  /******************************************************************
   * Monatsberichte: Timesheets je Zeitraum + Level-Historie je Person (Preis nach dem Level zum Buchungsdatum)
   ******************************************************************/
  const LS_KEY_LEVEL_HISTORY = 'ambientProgressLevelHistory';
  const LEVEL_HISTORY_TTL_MS = 24 * 60 * 60 * 1000;
  const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  // „1:30“ (Std:Min) → 1.5; sonst als Dezimalzahl
  function parseHoursHM(text) {
    const m = /^\s*(\d+):(\d{2})\s*$/.exec(String(text || ''));
    return m ? Number(m[1]) + Number(m[2]) / 60 : parseLooseNumber(text);
  }

  function monthKeyOf(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function addMonthsKey(key, n) {
    const parts = key.split('-');
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1 + n, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function monthLabel(key) {
    const parts = key.split('-');
    return MONTH_NAMES[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  // Datumsfilter des Portals: TT/MM/JJJJ (Anfang des ersten bis Ende des letzten Monats)
  function monthRangeParams(firstKey, lastKey) {
    const first = firstKey.split('-');
    const last = lastKey.split('-');
    const endDay = new Date(Number(last[0]), Number(last[1]), 0).getDate();
    return {start: '01/' + first[1] + '/' + first[0], end: String(endDay).padStart(2, '0') + '/' + last[1] + '/' + last[0]};
  }

  // Tab „NewPay-Level History“ des Mitarbeiterprofils: [{from: ts, role}] neueste zuerst
  function parseLevelHistoryFromHtml(htmlText) {
    try {
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      const entries = [];
      Array.from(doc.querySelectorAll('table')).forEach(function (table) {
        const heads = Array.from(table.querySelectorAll('th')).map(function (th) { return th.textContent.trim().toLowerCase(); });
        const iFrom = heads.findIndex(function (h) { return /^(valid from|gültig ab)/.test(h); });
        const iLevel = heads.findIndex(function (h) { return /level/.test(h); });
        if (iFrom < 0 || iLevel < 0) return;
        table.querySelectorAll('tbody tr').forEach(function (row) {
          const from = parseBookingDate(row.cells[iFrom] ? row.cells[iFrom].textContent : '');
          const role = row.cells[iLevel] ? row.cells[iLevel].textContent.trim() : '';
          if (from && role) entries.push({from: from, role: role});
        });
      });
      return entries.sort(function (a, b) { return b.from - a.from; });
    } catch (e) {
      return [];
    }
  }

  // Rolle zum Datum: jüngster Eintrag mit „gültig ab“ ≤ Datum; davor der älteste, ohne Historie die aktuelle Rolle
  function roleAtDate(history, ts, fallbackRole) {
    if (!history || !history.length) return fallbackRole || null;
    for (let i = 0; i < history.length; i++) {
      if (history[i].from <= ts) return history[i].role;
    }
    return history[history.length - 1].role;
  }

  // Timesheets → Monat → Person: Stunden und Kosten. rows: [{name, path, ts, hours}], histories: {path: [{from, role}]}
  function buildMonthReport(rows, histories, people, roleOverrides, internalRates, mode) {
    const byName = {};
    (people || []).forEach(function (p) { byName[p.name.toLowerCase()] = p; });
    const months = {};
    const rolesSeen = {};
    rows.forEach(function (row) {
      const key = monthKeyOf(row.ts);
      const month = months[key] || (months[key] = {hours: 0, cost: 0, persons: {}});
      const known = byName[row.name.toLowerCase()];
      const role = (roleOverrides || {})[row.name] || roleAtDate(histories[row.path], row.ts, known && known.role);
      if (role) rolesSeen[role] = true;
      let rate = null;
      if (role) {
        const person = mode === 'external'
          ? known || (people || []).filter(function (p) { return p.role === role && p.daily > 0; })[0]
          : {role: role};
        rate = personHourlyRate(person && {role: role, daily: person.daily}, internalRates, mode);
      }
      const entry = month.persons[row.name] || (month.persons[row.name] = {hours: 0, cost: 0, role: role, missing: false});
      entry.hours += row.hours;
      entry.role = role || entry.role;
      month.hours += row.hours;
      if (rate === null) entry.missing = true;
      else {
        entry.cost += row.hours * rate;
        month.cost += row.hours * rate;
      }
    });
    Object.keys(months).forEach(function (key) {
      months[key].cost = Math.round(months[key].cost * 100) / 100;
      Object.keys(months[key].persons).forEach(function (name) {
        months[key].persons[name].cost = Math.round(months[key].persons[name].cost * 100) / 100;
      });
    });
    return {months: months, roles: Object.keys(rolesSeen)};
  }

  // --- Zeitabrechnung: Stundenlimit je Ticket aus den Escalation-Limits des Portals (SP → Warn-/Eskalationsstunden)
  const DEFAULT_HOURS_PER_SP = 8;

  // Formularwerte der Portal-Seite (story_point_configuration-N-story_points | hours_warning | hours_escalation) → [{sp, warn, limit}] aufsteigend
  function escalationLimitsFromFields(fields) {
    const byIndex = {};
    (fields || []).forEach(function (f) {
      const m = /story_point_configuration-(\d+)-(story_points|hours_warning|hours_escalation)$/.exec(String(f.name || ''));
      const value = Number(String(f.value).replace(',', '.'));
      if (!m || !Number.isFinite(value)) return;
      (byIndex[m[1]] = byIndex[m[1]] || {})[m[2]] = value;
    });
    return Object.keys(byIndex).map(function (i) {
      const e = byIndex[i];
      return {sp: e.story_points, warn: e.hours_warning, limit: e.hours_escalation};
    }).filter(function (e) { return Number.isFinite(e.sp) && Number.isFinite(e.limit); })
      .sort(function (a, b) { return a.sp - b.sp; });
  }

  // Limit für ein Ticket mit sp Story Points: Stufe der Tabelle, dazwischen linear, darüber/darunter mit der Steigung der nächsten Stufe;
  // ohne Tabelle sp × hoursPerSp (Standard 1 SP = 8 h), Warnung bei WARN_PCT des Limits
  function limitForSp(table, sp, hoursPerSp) {
    const perSp = hoursPerSp > 0 ? hoursPerSp : DEFAULT_HOURS_PER_SP;
    const steps = (table || []).filter(function (e) { return e.limit > 0; });
    if (!(sp > 0)) return null;
    if (!steps.length) return {limit: sp * perSp, warn: sp * perSp * WARN_PCT / 100, fromPortal: false};
    const exact = steps.filter(function (e) { return e.sp === sp; })[0];
    if (exact) return {limit: exact.limit, warn: exact.warn > 0 ? exact.warn : exact.limit * WARN_PCT / 100, fromPortal: true};
    const anchors = [{sp: 0, warn: 0, limit: 0}].concat(steps);
    const lower = anchors.filter(function (e) { return e.sp < sp; }).pop();
    const upper = anchors.filter(function (e) { return e.sp > sp; })[0];
    let a = lower;
    let b = upper;
    if (!upper) { a = anchors[anchors.length - 2]; b = anchors[anchors.length - 1]; } // über der größten Stufe: weiter mit deren Steigung
    const at = function (field) { return a[field] + (b[field] - a[field]) * (sp - a.sp) / (b.sp - a.sp); };
    return {limit: Math.round(at('limit') * 100) / 100, warn: Math.round(at('warn') * 100) / 100, fromPortal: true};
  }

  // Stand eines Tickets gegen sein Stundenlimit: grün bis zur Warnschwelle, gelb ab dort, rot ab dem Eskalationslimit
  function buildTimeLimit(hours, sp, table, hoursPerSp) {
    const lim = limitForSp(table, sp, hoursPerSp);
    if (!lim) return null;
    const used = Math.round(hours * 100) / 100;
    return {hours: used, limit: lim.limit, warn: lim.warn, fromPortal: lim.fromPortal, tone: used >= lim.limit ? 'ambient-cost-over' : used >= lim.warn ? 'ambient-cost-tight' : 'ambient-cost-ok'};
  }

  // Wartungsprojekt: Zeile „Hour quota“ der Financial data („Remaining: 8.50 h Quota 32 h · booked 23.50 h 01.10.2026 – 31.12.2026 16 h per month …“)
  function parseQuotaText(text) {
    const t = String(text || '').replace(/\s+/g, ' ');
    const num = function (re) { const m = re.exec(t); return m ? parseLooseNumber(m[1]) : null; };
    const quota = num(/(?:quota|kontingent)\s*:?\s*([\d.,]+)\s*h/i);
    if (!(quota > 0)) return null;
    const booked = num(/(?:booked|gebucht)\s*:?\s*([\d.,]+)\s*h/i);
    const remaining = num(/(?:remaining|verbleibend|rest)\s*:?\s*(-?[\d.,]+)\s*h/i);
    const period = /(\d{2}\.\d{2}\.\d{4})\s*[–-]\s*(\d{2}\.\d{2}\.\d{4})/.exec(t);
    return {
      quota: quota,
      booked: booked !== null ? booked : remaining !== null ? quota - remaining : 0,
      remaining: remaining !== null ? remaining : booked !== null ? quota - booked : quota,
      perMonth: num(/([\d.,]+)\s*h\s*(?:per month|pro monat)/i),
      from: period ? period[1] : '', to: period ? period[2] : '',
      expires: (/expires every (\d+) months?/i.exec(t) || /verfällt alle (\d+) monate/i.exec(t) || [])[1] || ''
    };
  }

  // Anzahl Monate von first bis last (beide einschließlich, 'YYYY-MM')
  function monthSpanLength(first, last) {
    const a = first.split('-');
    const b = last.split('-');
    return (Number(b[0]) - Number(a[0])) * 12 + (Number(b[1]) - Number(a[1])) + 1;
  }

  // Zeitraum-Auswahl → {first, last, len} in Monaten, null = Gesamt. period: 'all' | 'current' | 'YYYY-MM' | 'last:N' | 'year' | 'custom' (from/to)
  function resolvePeriodSpan(period, nowKey, from, to) {
    if (!period || period === 'all') return null;
    let first = period;
    let last = period;
    if (period === 'current') { first = nowKey; last = nowKey; }
    else if (/^last:\d+$/.test(period)) { first = addMonthsKey(nowKey, -(Number(period.slice(5)) - 1)); last = nowKey; }
    else if (period === 'year') { first = nowKey.slice(0, 4) + '-01'; last = nowKey; }
    else if (period === 'custom') {
      first = from || nowKey;
      last = to || nowKey;
      if (first > last) { const t = first; first = last; last = t; }
    }
    return {first: first, last: last, len: monthSpanLength(first, last)};
  }

  // Monate eines Berichts über eine Spanne summieren (Personen: Stunden und Kosten addiert, jüngste Rolle); undefined ohne Buchungen
  function sumMonthSpan(months, first, last) {
    const total = {hours: 0, cost: 0, persons: {}};
    let found = false;
    for (let key = first; key <= last; key = addMonthsKey(key, 1)) {
      const m = months[key];
      if (!m) continue;
      found = true;
      total.hours += m.hours;
      total.cost += m.cost;
      Object.keys(m.persons).forEach(function (name) {
        const src = m.persons[name];
        const dst = total.persons[name] || (total.persons[name] = {hours: 0, cost: 0, role: '', missing: false});
        dst.hours += src.hours;
        dst.cost += src.cost;
        dst.role = src.role || dst.role;
        dst.missing = dst.missing || src.missing;
      });
    }
    if (!found) return undefined;
    total.cost = Math.round(total.cost * 100) / 100;
    Object.keys(total.persons).forEach(function (name) { total.persons[name].cost = Math.round(total.persons[name].cost * 100) / 100; });
    return total;
  }

  const timesheetCache = {}; // key → {at, rows}

  // Alle Timesheets des Projekts im Zeitraum (50 je Seite), über den Portal-Limiter
  let timesheetKeysLogged = false;
  function fetchTimesheetRows(projectSettings, firstKey, lastKey, onProgress) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !projectSettings.projectId) return Promise.reject({message: 'Portal-URL und Projekt-ID in den Einstellungen eintragen'});
    const cacheKey = projectSettings.projectId + '|' + firstKey + '|' + lastKey;
    const cached = timesheetCache[cacheKey];
    if (cached && Date.now() - cached.at < FINANCE_CACHE_MS) return Promise.resolve(cached.rows);
    const range = monthRangeParams(firstKey, lastKey);
    const pageUrl = function (offset) {
      return base + '/management/timesheet/table-grid/data/?1=1&project=' + encodeURIComponent(String(projectSettings.projectId)) +
        '&start_date=' + encodeURIComponent(range.start) + '&end_date=' + encodeURIComponent(range.end) + '&limit=50&offset=' + offset;
    };
    const getPage = function (offset) {
      return portalLimiter(function () {
        return new Promise(function (resolve, reject) {
          GM_xmlhttpRequest({
            method: 'GET',
            url: pageUrl(offset),
            withCredentials: true,
            timeout: PORTAL_REQUEST_TIMEOUT_MS,
            onload: function (response) {
              if (response.status !== 200) return reject({message: 'Portal antwortet mit ' + response.status});
              if (looksLikeLoginPage(response)) return reject({message: 'Portal verlangt Login'});
              try {
                resolve(JSON.parse(response.responseText));
              } catch (e) {
                reject({message: 'Timesheet-Antwort ist kein JSON'});
              }
            },
            onerror: function () { reject({message: 'Netzwerkfehler'}); },
            ontimeout: function () { reject({message: 'Zeitüberschreitung'}); }
          });
        });
      });
    };
    const toRows = function (results) {
      if (results && results[0] && !timesheetKeysLogged) { timesheetKeysLogged = true; log('Timesheet-Felder:', Object.keys(results[0]).join(', ')); }
      return (results || []).map(function (r) {
        const link = /href="?(\/account\/employee\/detail\/\d+\/?)/.exec(String(r.employee || ''));
        return {name: String(r.employee_name || '').trim(), path: link ? link[1] : '', ts: parseBookingDate(r.start_date), hours: parseHoursHM(r.hours_spent), tag: String(r.booking_tag || r.booking_tags || r.tag || '').replace(/<[^>]*>/g, '').trim()};
      }).filter(function (r) { return r.name && r.ts && r.hours !== null; });
    };
    return getPage(0).then(function (first) {
      const total = Number(first.count) || 0;
      const offsets = [];
      for (let o = 50; o < total && o < 50 * 200; o += 50) offsets.push(o); // ponytail: max. 10.000 Timesheets je Bericht
      let done = 1;
      if (onProgress) onProgress(done, offsets.length + 1, total);
      return Promise.all(offsets.map(function (offset) {
        // Seite zu kurz (Portal liefert gelegentlich weniger als 50 Zeilen): bis zu 3 Mal nachladen
        const want = Math.min(50, total - offset);
        const loadFull = function (tries) {
          return getPage(offset).then(function (page) {
            if ((page.results || []).length >= want || tries <= 1) return page;
            return loadFull(tries - 1);
          });
        };
        return loadFull(3).then(function (page) {
          done += 1;
          if (onProgress) onProgress(done, offsets.length + 1, total);
          return page;
        });
      })).then(function (pages) {
        const rows = [].concat(toRows(first.results), ...pages.map(function (page) { return toRows(page.results); })); // erste Seite gehört dazu
        timesheetCache[cacheKey] = {at: Date.now(), rows: rows};
        return rows;
      });
    });
  }

  // Level-Historie einer Person (24 h im localStorage; Rollen sind kein Geheimnis); ohne Zugriff leer → aktuelle Rolle
  function fetchLevelHistory(projectSettings, path) {
    const cache = storageRead(LS_KEY_LEVEL_HISTORY, {});
    const hit = cache[path];
    if (hit && Date.now() - hit.at < LEVEL_HISTORY_TTL_MS) return Promise.resolve(hit.entries);
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !EMPLOYEE_PATH.test(path)) return Promise.resolve([]);
    return portalLimiter(function () {
      return new Promise(function (resolve) {
        GM_xmlhttpRequest({
          method: 'GET',
          url: base + path.replace(/\/?$/, '/') + 'tab/new-pay-history/',
          headers: {'HX-Request': 'true'},
          withCredentials: true,
          timeout: PORTAL_REQUEST_TIMEOUT_MS,
          onload: function (response) {
            if (response.status !== 200 || looksLikeLoginPage(response)) return resolve([]);
            const entries = parseLevelHistoryFromHtml(response.responseText);
            const next = storageRead(LS_KEY_LEVEL_HISTORY, {});
            next[path] = {at: Date.now(), entries: entries};
            storageWrite(LS_KEY_LEVEL_HISTORY, next);
            resolve(entries);
          },
          onerror: function () { resolve([]); },
          ontimeout: function () { resolve([]); }
        });
      });
    });
  }

  const FINANCE_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" role="img" aria-label="Finanzen"><g fill="none" stroke="currentColor" stroke-width="1.0" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/><path d="M10.2 6.2A2.6 2.6 0 0 0 8 5.2c-1.2 0-2.2.8-2.2 2.8s1 2.8 2.2 2.8a2.6 2.6 0 0 0 2.2-1M5 7.3h3.6M5 8.7h3.6"/></g></svg>';
  const FINANCE_CACHE_MS = 30 * 60 * 1000; // „Neu laden“ umgeht den Cache
  const financeStore = {}; // projectId → {loaded, monthData}
  const FINANCE_COLORS = ['#1f75cb', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#ef4444', '#84cc16', '#6366f1', '#f97316'];

  // Für die Fehlermeldung: Spaltenköpfe aller Tabellen der Portal-Antwort, damit unbekannte Sprachen/Layouts sichtbar werden
  function financeHeadsSeen(htmlText) {
    try {
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      return Array.from(doc.querySelectorAll('table')).filter(function (t) { return !t.querySelector('table'); }).map(function (t) {
        return Array.from(t.querySelectorAll('th')).map(function (th) { return th.textContent.trim(); }).filter(Boolean).slice(0, 8).join(' | ');
      }).filter(Boolean).join(' // ') || 'keine Tabellen';
    } catch (e) {
      return 'nicht lesbar';
    }
  }

  function fetchProjectFinance(projectSettings) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !projectSettings.projectId) return Promise.reject({message: 'Portal-URL und Projekt-ID in den Einstellungen eintragen'});
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: base + '/management/project/financial-rows/load/' + encodeURIComponent(String(projectSettings.projectId)) + '/',
        headers: {'HX-Request': 'true'},
        withCredentials: true,
        timeout: PORTAL_REQUEST_TIMEOUT_MS,
        onload: function (response) {
          if (response.status !== 200) return reject({message: 'Portal antwortet mit ' + response.status});
          if (looksLikeLoginPage(response)) return reject({message: 'Portal verlangt Login'});
          const data = parseProjectFinanceFromHtml(response.responseText);
          if (!data.hours.length) return reject({message: 'Keine Tabelle „Hours per employee“ gefunden (Spalten im Portal: ' + financeHeadsSeen(response.responseText) + ')'});
          resolve(data);
        },
        onerror: function () { reject({message: 'Netzwerkfehler'}); },
        ontimeout: function () { reject({message: 'Zeitüberschreitung'}); }
      });
    });
  }

  // --- Escalation-Limits (Zeitabrechnung) und Stundenkontingent (Wartung) aus dem Portal
  const escalationTried = {}; // projectKey → true: pro Seitenaufruf nur ein automatischer Versuch

  // Formular „Edit escalation limits“ des Projekts → [{sp, warn, limit}]; leer = nichts gepflegt (dann gilt Standard-h pro SP)
  function fetchEscalationLimits(projectSettings) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !projectSettings.projectId) return Promise.reject({message: 'Portal-URL und Projekt-ID in den Einstellungen eintragen'});
    return fetchPortalPage('/management/project/' + encodeURIComponent(String(projectSettings.projectId)) + '/ticket-story-points/escalation-limits', base).then(function (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const fields = Array.from(doc.querySelectorAll('input:not([type=hidden])')).map(function (i) { return {name: i.getAttribute('name'), value: i.value}; });
      return escalationLimitsFromFields(fields);
    });
  }

  // Automatisch einmal laden, wenn die Zeitabrechnung an ist und noch keine Tabelle gespeichert wurde
  function ensureEscalationLimits(ps) {
    if (!ps || !ps.timeLimits || (ps.escalationLimits && ps.escalationLimits.length) || escalationTried[ps.projectKey]) return;
    escalationTried[ps.projectKey] = true;
    fetchEscalationLimits(ps).then(function (table) {
      if (!table.length) return;
      ps.escalationLimits = table;
      writeProjectConfigEntry(ps.projectKey, {escalationLimits: table});
      rerenderProgressFromCache();
    }).catch(function (err) { warn('Escalation-Limits nicht ladbar:', err); });
  }

  const quotaCache = {};

  // Stundenkontingent eines Portal-Projekts (Wartung) aus den Financial data; null ohne Kontingent. 10 min im Speicher.
  function fetchProjectQuota(projectSettings, pid) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !pid) return Promise.resolve(null);
    return memoPromise(quotaCache, String(pid), 10 * 60 * 1000, function () {
      return new Promise(function (resolve) {
        GM_xmlhttpRequest({
          method: 'GET',
          url: base + '/management/project/financial-rows/load/' + encodeURIComponent(String(pid)) + '/',
          headers: {'HX-Request': 'true'},
          withCredentials: true,
          timeout: PORTAL_REQUEST_TIMEOUT_MS,
          onload: function (response) {
            if (response.status !== 200 || looksLikeLoginPage(response)) return resolve(null);
            resolve(parseProjectFinanceFromHtml(response.responseText));
          },
          onerror: function () { resolve(null); },
          ontimeout: function () { resolve(null); }
        });
      });
    });
  }

  function createQuotaPill(quota) {
    const pill = createTextSpan(formatHours(quota.booked) + ' / ' + formatHours(quota.quota) + ' h');
    pill.className = 'ambient-margin-pill ambient-quota-pill ' + costTone(quota.booked, quota.quota);
    pill.title = 'Stundenkontingent: ' + formatHours(quota.booked) + ' h gebucht von ' + formatHours(quota.quota) + ' h, noch ' + formatHours(quota.remaining) + ' h' +
      (quota.from ? ' (' + quota.from + ' – ' + quota.to + ')' : '') + (quota.perMonth ? ', ' + formatHours(quota.perMonth) + ' h pro Monat' : '') +
      (quota.expires ? ', verfällt alle ' + quota.expires + ' Monate' : '');
    return pill;
  }

  // Kontingent-Pille an eine Balkenzeile hängen (Wartungsprojekte); ersetzt dort die Kosten-Pille
  function attachQuotaPill(row, ps, pid, isExtra) {
    if (!ps || !ps.costShow || !pid || !isFeatureOn('costPill')) return;
    fetchProjectQuota(ps, pid).then(function (fin) {
      if (!fin || !row.isConnected) return;
      const quota = fin.quota;
      if (!quota) { // nur Extra-Zeilen (Wartung); Hauptzeile bleibt unverändert. Budget statt Kontingent: Verbrauch steht schon in der Pille, Restbudget des Portals anhängen
        const pill = isExtra ? row.querySelector('.ambient-margin-pill') : null;
        if (pill && fin.residual !== null) {
          pill.textContent += ' · Rest ' + formatEuro(fin.residual);
          pill.title = 'Budgetverbrauch dieser Zeile (externe Tagessätze) · Restbudget des Projekts laut Portal: ' + formatEuro(fin.residual);
        }
        return;
      }
      Array.prototype.slice.call(row.querySelectorAll('.ambient-margin-pill')).forEach(function (el) { el.remove(); });
      const link = row.querySelector('.ambient-icon-btn:last-child');
      const pill = createQuotaPill(quota);
      if (link) row.insertBefore(pill, link);
      else row.appendChild(pill);
    });
  }

  // Rolle einer Person aus ihrem Portal-Profil (Zeile „Level“); null wenn nicht lesbar
  function fetchEmployeeRole(projectSettings, path) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !EMPLOYEE_PATH.test(path)) return Promise.resolve(null);
    return new Promise(function (resolve) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: base + path,
        withCredentials: true,
        timeout: PORTAL_REQUEST_TIMEOUT_MS,
        onload: function (response) {
          if (response.status !== 200 || looksLikeLoginPage(response)) return resolve(null);
          try {
            const doc = new DOMParser().parseFromString(response.responseText, 'text/html');
            const row = Array.from(doc.querySelectorAll('tr')).filter(function (tr) {
              return tr.cells.length === 2 && /^(level|rolle)$/i.test(tr.cells[0].textContent.trim());
            })[0];
            resolve(row ? row.cells[1].textContent.trim() || null : null);
          } catch (e) {
            resolve(null);
          }
        },
        onerror: function () { resolve(null); },
        ontimeout: function () { resolve(null); }
      });
    });
  }

  // --- Interne Sätze aus dem Django-Admin des Portals (nur Staff). Keine feste Admin-URL: der Weg wird über Links gefunden
  // (Portal-Seite → Link „Django Admin“ → Admin-Startseite → Link der Level-Kostensätze → Tabelle).
  const ADMIN_PAGE_LIMIT = 5;

  // Portal-Seite als Text laden (Browser-Login); nur auf dem Portal-Host, sonst gehen Cookies an fremde Ziele
  function fetchPortalPage(url, base) {
    let target;
    try {
      target = new URL(url, base + '/');
      if (target.origin !== new URL(base).origin) return Promise.reject({message: 'Link zeigt auf einen fremden Host'});
    } catch (e) {
      return Promise.reject({message: 'Ungültiger Link'});
    }
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: target.href,
        withCredentials: true,
        timeout: PORTAL_REQUEST_TIMEOUT_MS,
        onload: function (response) {
          if (looksLikeLoginPage(response)) return reject({message: 'Nicht im Portal angemeldet'});
          if (response.status === 403 || response.status === 404) return reject({message: 'Kein Zugriff (nur für Portal-Staff)'});
          if (response.status !== 200) return reject({message: 'Portal antwortete mit ' + response.status});
          const text = String(response.responseText || '');
          if (text.length > MAX_PORTAL_RESPONSE_CHARS) return reject({message: 'Antwort zu groß'});
          resolve(text);
        },
        onerror: function () { reject({message: 'Portal nicht erreichbar'}); },
        ontimeout: function () { reject({message: 'Zeitüberschreitung'}); }
      });
    });
  }

  // Erster Link der Seite, den test(Text, href) akzeptiert
  function findPageLink(htmlText, test) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const hit = Array.from(doc.querySelectorAll('a[href]')).filter(function (a) { return test(a.textContent.trim(), a.getAttribute('href')); })[0];
    return hit ? hit.getAttribute('href') : null;
  }

  // Zeilen {level, role, internal} → {'Rolle (Level X)': €/h}; Sätze ≤ 0 zählen als nicht gepflegt
  function adminRatesFromRows(rows) {
    const rates = {};
    rows.forEach(function (row) {
      const rate = Number(String(row.internal).replace(/\s/g, '').replace(',', '.'));
      if (row.role && row.level && rate > 0) rates[row.role.trim() + ' (Level ' + row.level.trim() + ')'] = rate;
    });
    return rates;
  }

  let lastAdminHeads = ''; // für die Fehlermeldung, wenn eine Admin-Tabelle (andere Sprache/Spalten) nicht passt

  function parseAdminRateRows(htmlText) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const table = doc.querySelector('#result_list') || doc.querySelector('table');
    if (!table) return [];
    const heads = Array.from(table.querySelectorAll('thead th')).map(function (th) { return th.textContent.trim(); });
    lastAdminHeads = heads.join(' | ');
    const iLevel = heads.findIndex(function (h) { return /^(level|stufe)$/i.test(h); });
    const iRole = heads.findIndex(function (h) { return /project role|projektrolle|^(role|rolle)$/i.test(h); });
    const iInternal = heads.findIndex(function (h) { return /internal cost|interne kosten|kosten.*intern|intern.*kosten/i.test(h); });
    const iExternal = heads.findIndex(function (h) { return /extern.*(kosten|cost|satz)|external.*(cost|rate)/i.test(h); }); // „Externer Kostensatz (€/h)“
    if (iLevel < 0 || iRole < 0 || iInternal < 0) return [];
    return Array.from(table.querySelectorAll('tbody tr')).map(function (tr) {
      const cell = function (i) { return tr.children[i] ? tr.children[i].textContent.trim() : ''; };
      return {level: cell(iLevel), role: cell(iRole), internal: cell(iInternal), external: iExternal < 0 ? '' : cell(iExternal)};
    });
  }

  function fetchAdminRates(projectSettings) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !projectSettings.projectId) return Promise.reject({message: 'Portal-URL und Projekt-ID in den Einstellungen eintragen'});
    return fetchPortalPage('/management/project/detail/' + encodeURIComponent(String(projectSettings.projectId)) + '/', base).then(function (html) {
      const adminHref = findPageLink(html, function (text, href) { return /django[\s-]*admin/i.test(text) || /^(\/|https?:\/\/[^/]+\/)admin\/?$/i.test(href); }); // „Django Admin“ / „Django-Administration“
      if (!adminHref) throw {message: 'Im Portal gibt es keinen „Django Admin“-/„Django-Administration“-Link (kein Staff-Zugang?)'};
      return fetchPortalPage(adminHref, base);
    }).then(function (indexHtml) {
      const listHref = findPageLink(indexHtml, function (text, href) {
        return /role.?level/i.test(href) && !/history|\/add\/|\/\d+\//i.test(href) && /cost|rate|level|kosten|satz|stufe/i.test(text + href);
      });
      if (!listHref) throw {message: 'Im Admin keine Level-Kostensätze gefunden'};
      const rows = [];
      const loadPage = function (page) {
        const url = new URL(listHref, base + '/');
        if (page > 1) url.searchParams.set('p', String(page - 1)); // Djangos Paginierung zählt ab 0
        return fetchPortalPage(url.href, base).then(function (html) {
          parseAdminRateRows(html).forEach(function (row) { rows.push(row); });
          const hasNext = page < ADMIN_PAGE_LIMIT && new DOMParser().parseFromString(html, 'text/html').querySelector('.paginator a[href*="p=' + page + '"]');
          return hasNext ? loadPage(page + 1) : rows;
        });
      };
      return loadPage(1);
    }).then(function (rows) {
      const rates = adminRatesFromRows(rows);
      const external = adminRatesFromRows(rows.map(function (row) { return {level: row.level, role: row.role, internal: row.external}; })); // gleiche Zahlenlogik, Spalte „extern“
      if (!Object.keys(rates).length) throw {message: 'Im Admin keine Sätze gefunden (Tabellenspalten: ' + (lastAdminHeads || 'keine Tabelle') + ')'};
      return {internal: rates, external: external};
    });
  }

  // Wer Stunden gebucht hat, aber nicht in der Personentabelle des Projekts steht, bekommt die Rolle aus dem Profil; sie landet bei den
  // Rollen der Kostensätze (extra: true), damit Karten, Sätze-Tabelle und Dashboard sie gleich behandeln
  function loadMissingPeople(projectSettings, hours, onProgress) {
    const known = {};
    projectSettings.costPeople.forEach(function (p) { known[p.name.toLowerCase()] = true; });
    const missing = hours.filter(function (h) { return h.path && !known[h.name.toLowerCase()]; });
    let done = 0;
    let added = false;
    if (onProgress) onProgress(0, missing.length);
    // über den Portal-Limiter (5 parallel): bei internen Projekten sind es schnell 30 Profile à ~300 KB
    return Promise.all(missing.map(function (h) {
      return portalLimiter(function () { return fetchEmployeeRole(projectSettings, h.path); }).then(function (role) {
        done += 1;
        if (onProgress) onProgress(done, missing.length);
        if (!role) return;
        const sameRole = projectSettings.costPeople.filter(function (p) { return p.role === role && p.daily > 0; })[0];
        projectSettings.costPeople = projectSettings.costPeople.concat({name: h.name, role: role, projectRole: role, daily: sameRole ? sameRole.daily : null, extra: true});
        writeProjectConfigEntry(projectSettings.projectKey, {costPeople: projectSettings.costPeople}); // gleich merken: nächstes Öffnen ist sofort fertig
        added = true;
      });
    })).then(function () { return added; });
  }

  const LOADING_DONE_MS = 800;

  // Ladeanzeige mit Schritten (Finanzdaten → Timesheets → Level-Historien …): Häkchen, Spinner, Zähler und Gesamtbalken
  function createLoadingSteps(defs) {
    const el = document.createElement('div');
    el.className = 'ambient-fin-loading';
    el.setAttribute('role', 'status');
    const overall = document.createElement('div');
    overall.className = 'ambient-fin-track ambient-fin-overall';
    const overallFill = document.createElement('div');
    overallFill.className = 'ambient-fin-fill';
    overall.appendChild(overallFill);
    const list = document.createElement('div');
    list.className = 'ambient-fin-steps';
    const steps = {};
    defs.forEach(function (def) {
      const row = document.createElement('div');
      row.className = 'ambient-fin-step';
      row.dataset.state = 'pending';
      const icon = document.createElement('span');
      icon.className = 'ambient-fin-step-icon';
      const text = document.createElement('div');
      text.className = 'ambient-fin-step-text';
      const line = document.createElement('div');
      line.className = 'ambient-fin-step-line';
      const label = createTextSpan(def.label);
      const count = createTextSpan('');
      count.className = 'ambient-fin-step-count';
      line.appendChild(label);
      line.appendChild(count);
      const track = document.createElement('div');
      track.className = 'ambient-fin-track ambient-fin-step-track';
      const fill = document.createElement('div');
      fill.className = 'ambient-fin-fill';
      track.appendChild(fill);
      text.appendChild(line);
      text.appendChild(track);
      row.appendChild(icon);
      row.appendChild(text);
      list.appendChild(row);
      fill.style.transition = 'none'; // der Balken läuft über die Animationsschleife unten
      steps[def.id] = {row: row, count: count, fill: fill, target: 0, shown: 0, finishing: false, settled: false};
    });
    overallFill.style.transition = 'none';
    el.appendChild(overall);
    el.appendChild(list);

    // Angezeigter Fortschritt läuft dem echten hinterher: ohne neue Meldung kriecht er langsam weiter (nie eingefroren),
    // ein fertiger Schritt läuft zügig bis 100 % zu Ende, bevor das Häkchen kommt. complete() wartet darauf.
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let waiters = [];
    function paintBars() {
      let sum = 0;
      defs.forEach(function (def) {
        const st = steps[def.id];
        st.fill.style.width = (st.shown * 100).toFixed(1) + '%';
        sum += st.shown;
      });
      overallFill.style.width = (sum / defs.length * 100).toFixed(1) + '%';
    }
    function flushIfSettled() {
      if (!defs.every(function (def) { return steps[def.id].settled; })) return;
      if (!waiters.length) return;
      const done = waiters;
      waiters = [];
      if (!reduced) el.classList.add('is-complete'); // Abschluss-Animation (fix LOADING_DONE_MS), danach öffnet das Dashboard
      setTimeout(function () { done.forEach(function (resolve) { resolve(); }); }, reduced ? 0 : LOADING_DONE_MS);
    }
    function frame(now) {
      raf = 0;
      const dt = Math.min(64, last ? now - last : 16.7) / 16.7;
      last = now;
      let running = false;
      defs.forEach(function (def) {
        const st = steps[def.id];
        if (st.settled || (!st.finishing && st.row.dataset.state !== 'active')) return;
        if (st.finishing) {
          st.shown = Math.min(1, st.shown + Math.max((1 - st.shown) * 0.3, 0.03) * dt);
          if (st.shown >= 0.999) {
            st.shown = 1;
            st.settled = true;
            st.row.dataset.state = 'done';
            return;
          }
        } else if (st.shown < st.target) {
          st.shown = Math.min(st.target, st.shown + Math.max((st.target - st.shown) * 0.18, 0.004) * dt); // aufholen
        } else {
          const ceiling = st.target > 0 ? Math.min(0.95, st.target + 0.1) : 0.9; // weiterkriechen, solange nichts Neues kommt
          st.shown += (ceiling - st.shown) * 0.008 * dt;
        }
        running = true;
      });
      paintBars();
      if (running && el.isConnected) raf = requestAnimationFrame(frame);
      else flushIfSettled();
    }
    function kick() {
      if (reduced) {
        defs.forEach(function (def) { if (steps[def.id].finishing) { steps[def.id].shown = 1; steps[def.id].settled = true; steps[def.id].row.dataset.state = 'done'; } });
        paintBars();
        flushIfSettled();
      } else if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    }
    return {
      element: el,
      progress: function (id, done, total) { // total unbekannt (0): nur Spinner, der Balken kriecht
        const step = steps[id];
        if (step.finishing) return;
        step.row.dataset.state = 'active';
        step.target = total > 0 ? Math.min(1, done / total) : 0;
        step.count.textContent = total > 0 ? done.toLocaleString('de-DE') + ' / ' + total.toLocaleString('de-DE') : '';
        kick();
      },
      finish: function (id) {
        const step = steps[id];
        step.finishing = true;
        if (step.row.dataset.state === 'pending') step.row.dataset.state = 'active';
        kick();
      },
      // alles zu Ende laufen lassen (auch Schritte, die nie gemeldet haben); löst danach auf, spätestens nach 2 s
      complete: function () {
        defs.forEach(function (def) { if (!steps[def.id].finishing) steps[def.id].finishing = true; if (steps[def.id].row.dataset.state === 'pending') steps[def.id].row.dataset.state = 'active'; });
        return new Promise(function (resolve) {
          waiters.push(resolve);
          setTimeout(resolve, 2000);
          kick();
        });
      }
    };
  }

  // Finanz-Dashboard als zweites Seitenpanel (wie die Einstellungen): wer verbraucht wie viel vom Budget, mit den Kostensätzen aus den Einstellungen
  // Kleine Auswahlliste im GitLab-Look (GitLabs GlCollapsibleListbox ist eine Vue-Komponente, hier nicht nutzbar).
  // entries: [[value, label]] oder {heading: 'Text'} als Gruppenüberschrift mit Trennlinie; liefert {element, value, disabled, onChange(fn)}
  function createListbox(ariaLabel, entries) {
    const options = entries.filter(function (e) { return Array.isArray(e); });
    const root = document.createElement('div');
    root.className = 'ambient-listbox';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn gl-button btn-default btn-md ambient-listbox-btn';
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', ariaLabel);
    const text = document.createElement('span');
    text.className = 'ambient-listbox-text';
    const caret = document.createElement('span');
    caret.className = 'ambient-listbox-caret';
    caret.setAttribute('aria-hidden', 'true');
    button.appendChild(text);
    button.appendChild(caret);
    const menu = document.createElement('div');
    menu.className = 'ambient-listbox-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    root.appendChild(button);
    root.appendChild(menu);

    let current = options[0][0];
    let handler = null;
    const items = [];
    entries.forEach(function (e) {
      if (!Array.isArray(e)) {
        const heading = createTextSpan(e.heading);
        heading.className = 'ambient-listbox-heading';
        heading.setAttribute('role', 'presentation');
        menu.appendChild(heading);
        return;
      }
      const item = document.createElement('div');
      item.className = 'ambient-listbox-item';
      item.setAttribute('role', 'option');
      item.tabIndex = -1;
      item.dataset.value = String(e[0]);
      item.appendChild(createTextSpan(e[1]));
      item.addEventListener('click', function () { choose(e[0], true); });
      menu.appendChild(item);
      items.push(item);
    });
    function paint() {
      items.forEach(function (item, i) {
        const on = String(options[i][0]) === String(current);
        item.setAttribute('aria-selected', String(on));
        if (on) text.textContent = options[i][1];
      });
    }
    function setMenu(open) {
      menu.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        const sel = items.filter(function (i) { return i.getAttribute('aria-selected') === 'true'; })[0];
        if (sel) { sel.focus(); sel.scrollIntoView({block: 'nearest'}); }
        document.addEventListener('mousedown', outside, true);
      } else document.removeEventListener('mousedown', outside, true);
    }
    function outside(event) { if (!root.contains(event.target)) setMenu(false); }
    function choose(value, notify) {
      const changed = String(value) !== String(current);
      current = value;
      paint();
      setMenu(false);
      button.focus();
      if (changed && notify && handler) handler();
    }
    button.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('keydown', function (event) {
      const i = items.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') items[Math.min(items.length - 1, i + 1)].focus();
      else if (event.key === 'ArrowUp') items[Math.max(0, i - 1)].focus();
      else if (event.key === 'Enter' || event.key === ' ') { if (i >= 0) choose(options[i][0], true); }
      else if (event.key === 'Escape') { setMenu(false); button.focus(); event.stopPropagation(); }
      else if (event.key === 'Tab') setMenu(false);
      else return;
      event.preventDefault();
    });
    paint();
    return {
      element: root,
      get value() { return String(current); },
      set value(v) { current = v; paint(); },
      get disabled() { return button.disabled; },
      set disabled(d) { button.disabled = d; if (d) setMenu(false); },
      onChange: function (fn) { handler = fn; }
    };
  }

  // Dropdown mit Mehrfachauswahl (statt Pillen-Meer): Menü bleibt offen, Knopf fasst die Auswahl zusammen
  // isOn(key) → bool, onToggle(key); setOptions([{key, text, disabled}]) füllt das Menü
  function createMultiselect(ariaLabel, emptyText, isOn, onToggle) {
    const root = document.createElement('div');
    root.className = 'ambient-listbox ambient-multiselect';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn gl-button btn-default btn-md ambient-listbox-btn';
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', ariaLabel);
    const text = document.createElement('span');
    text.className = 'ambient-listbox-text';
    const caret = document.createElement('span');
    caret.className = 'ambient-listbox-caret';
    caret.setAttribute('aria-hidden', 'true');
    button.appendChild(text);
    button.appendChild(caret);
    const menu = document.createElement('div');
    menu.className = 'ambient-listbox-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-multiselectable', 'true');
    menu.hidden = true;
    root.appendChild(button);
    root.appendChild(menu);
    let options = [];
    let items = [];

    function paint() {
      const names = options.filter(function (o) { return isOn(o.key); }).map(function (o) { return o.text; });
      text.textContent = !options.length ? emptyText : !names.length ? 'Keine ausgewählt' : names.length <= 2 ? names.join(', ') : names.length + ' ausgewählt';
      text.title = names.join(', ');
      items.forEach(function (item, i) { item.setAttribute('aria-selected', String(isOn(options[i].key))); });
      button.disabled = !options.length || options.every(function (o) { return o.disabled; });
    }
    function setMenu(open) {
      menu.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        if (items[0]) items[0].focus();
        document.addEventListener('mousedown', outside, true);
      } else document.removeEventListener('mousedown', outside, true);
    }
    function outside(event) { if (!root.contains(event.target)) setMenu(false); }
    function toggle(i) {
      if (options[i].disabled) return;
      onToggle(options[i].key);
      paint();
    }
    button.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('keydown', function (event) {
      const i = items.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') items[Math.min(items.length - 1, i + 1)].focus();
      else if (event.key === 'ArrowUp') items[Math.max(0, i - 1)].focus();
      else if (event.key === 'Enter' || event.key === ' ') { if (i >= 0) toggle(i); }
      else if (event.key === 'Escape') { setMenu(false); button.focus(); event.stopPropagation(); }
      else if (event.key === 'Tab') setMenu(false);
      else return;
      event.preventDefault();
    });
    return {
      element: root,
      setOptions: function (next) {
        options = next;
        menu.textContent = '';
        items = options.map(function (o, i) {
          const item = document.createElement('div');
          item.className = 'ambient-listbox-item';
          item.setAttribute('role', 'option');
          item.tabIndex = -1;
          item.appendChild(createTextSpan(o.text));
          item.addEventListener('click', function () { toggle(i); });
          menu.appendChild(item);
          return item;
        });
        paint();
      }
    };
  }

  function createFinanceDrawer(projectSettings, onOpen) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = 'Finanzen';
    button.setAttribute('aria-label', 'Finanz-Dashboard');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'ambient-progress-finance');
    button.className = 'btn gl-button btn-default btn-md btn-default-tertiary btn-icon ambient-header-btn';
    button.appendChild(createHeaderIcon(FINANCE_ICON_SVG));
    button.hidden = !projectSettings.costShow || !isFeatureOn('financeButton'); // ohne „Kosten anzeigen“ gibt es kein Finanz-Dashboard

    const panel = document.createElement('div');
    panel.id = 'ambient-progress-finance';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Finanz-Dashboard');
    const header = document.createElement('div');
    applyStyles(header, {display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.9rem 1.25rem', position: 'sticky', top: '0', zIndex: '2', background: THEME_BG, borderBottom: SETTINGS_BORDER});
    const titleBox = document.createElement('div');
    applyStyles(titleBox, {flex: '1 1 auto', minWidth: '0', display: 'flex', flexDirection: 'column'});
    titleBox.appendChild(createTextSpan('Finanzen', {fontSize: '1.05rem', fontWeight: '600'}));
    titleBox.appendChild(createTextSpan(projectSettings.projectPath || '', {fontSize: '0.78rem', color: SETTINGS_SUBTLE_TEXT}));
    const reload = document.createElement('button');
    reload.type = 'button';
    reload.textContent = 'Neu laden';
    reload.className = 'ambient-btn btn gl-button btn-default btn-sm';
    const close = document.createElement('button');
    close.type = 'button';
    close.title = 'Schließen';
    close.setAttribute('aria-label', 'Schließen');
    close.className = 'ambient-btn btn gl-button btn-default btn-default-tertiary btn-icon btn-sm';
    close.innerHTML = '<svg class="gl-button-icon gl-icon s16" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    [titleBox, reload, close].forEach(function (el) { header.appendChild(el); });
    const content = document.createElement('div');
    applyStyles(content, {display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem 1.5rem 2rem'});
    const tabs = document.createElement('div');
    tabs.className = 'ambient-fin-tabs';
    tabs.setAttribute('role', 'tablist');
    let activeTab = 'costs';
    const tabButtons = {};
    [['costs', 'Kosten'], ['burnup', 'Burn-up']].forEach(function (def) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.className = 'ambient-fin-tab';
      b.textContent = def[1];
      b.addEventListener('click', function () { setTab(def[0]); });
      tabButtons[def[0]] = b;
      tabs.appendChild(b);
    });
    tabButtons.costs.setAttribute('aria-selected', 'true');
    tabButtons.burnup.setAttribute('aria-selected', 'false');
    panel.appendChild(header);
    panel.appendChild(tabs);
    panel.appendChild(content);

    // Daten überleben ein Neuaufbauen der Toolbar (SPA-Navigation): Speicher pro Projekt
    const store = financeStore[projectSettings.projectId] || (financeStore[projectSettings.projectId] = {loaded: null, monthData: null});
    let open = false;

    function tile(label, value, title, tone) {
      const el = document.createElement('div');
      el.className = 'ambient-fin-tile';
      el.title = title ? label + ' – ' + title : label;
      el.appendChild(createTextSpan(label));
      el.firstChild.className = 'ambient-fin-label';
      const b = document.createElement('b');
      b.textContent = value;
      if (tone) b.classList.add('ambient-fin-tone', tone);
      el.appendChild(b);
      return el;
    }

    function roleSelect(name) { // Rolle unbekannter Personen von Hand wählen (aus den Rollen der Sätze-Tabelle)
      const select = document.createElement('select');
      select.className = FORM_INPUT_CLASSES;
      select.setAttribute('aria-label', 'Rolle von ' + name);
      select.appendChild(new Option('Rolle wählen …', ''));
      const roles = {};
      projectSettings.costPeople.forEach(function (p) { roles[p.role] = true; });
      Object.keys(readInternalRates(projectSettings.projectKey)).forEach(function (r) { roles[r] = true; });
      Object.keys(roles).sort().forEach(function (role) { select.appendChild(new Option(role, role)); });
      select.value = projectSettings.costRoleOverrides[name] || '';
      select.addEventListener('change', function () {
        if (select.value) projectSettings.costRoleOverrides[name] = select.value;
        else delete projectSettings.costRoleOverrides[name];
        writeProjectConfigEntry(projectSettings.projectKey, {costRoleOverrides: projectSettings.costRoleOverrides});
        render();
      });
      return select;
    }

    // Link zur vorgefilterten Timesheet-Tabelle im Portal (Projekt + Person + Zeitraum)
    function timesheetLink(name, range) {
      const base = getPortalBaseUrl(projectSettings);
      const sources = (store.loaded ? store.loaded.data.hours : []).concat(store.monthData ? store.monthData.rows : []);
      const hit = sources.filter(function (r) { return r.name === name && r.path; })[0];
      const id = hit && /(\d+)\/?$/.exec(hit.path);
      if (!base || !projectSettings.projectId || !id) return null;
      const a = document.createElement('a');
      a.href = base + '/management/timesheet/?1=1&project=' + encodeURIComponent(String(projectSettings.projectId)) + '&employee=' + id[1] +
        '&start_date=' + encodeURIComponent(range ? range.start : '01/01/2015') + (range ? '&end_date=' + encodeURIComponent(range.end) : '');
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'ambient-fin-link';
      a.textContent = '↗';
      a.title = 'Buchungen von ' + name + ' im Portal ansehen';
      a.setAttribute('aria-label', a.title);
      return a;
    }

    // Stundenzahl als Link auf dieselbe vorgefilterte Timesheet-Tabelle wie das ↗ (ohne Link: normaler Text)
    function hoursCell(text, tsLink, name) {
      if (!tsLink) return createTextSpan(text);
      const a = document.createElement('a');
      a.href = tsLink.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'ambient-fin-hours-link';
      a.textContent = text;
      a.title = 'Buchungen von ' + name + ' im Portal ansehen';
      return a;
    }

    // Kosten pro SP (Kosten ÷ SP der im Zeitraum geschlossenen Tickets) gegen den VP: unter dem VP ist gut, sinkend über die Zeit noch besser
    function closedTicketData() { return loadClosedTickets(projectSettings); }

    function closedStats(first, last, mode) {
      return closedTicketData().then(function (data) {
        const stats = closedTicketStats(data.tickets, first, last, projectSettings.costPeople, readInternalRates(projectSettings.projectKey), mode);
        stats.truncated = data.truncated;
        stats.needsToken = data.needsToken;
        return stats;
      });
    }

    const TOKEN_HINT = 'braucht API-Token (Zahnrad → Portal-Verbindung)';
    const PER_SP_HELP = 'Kosten pro SP = Kosten der Buchungen auf den geschlossenen Tickets (mit SP) ÷ deren Story Points, verglichen mit dem Verkaufspreis (VP) pro SP. Die Kosten gehören zum Zeitraum, in dem das Ticket geschlossen wurde. Voll (nur „gesamt“) = alle Projektkosten ÷ fertige SP plus anteilig die SP in PO Review (Einstellung „PO Review zählt anteilig“). Die Monats- und Zeitraum-Kacheln zählen PO Review nicht, weil es kein Fertig-Datum hat. Nicht zugeordnet = Gesamtkosten minus diese Ticketkosten: offene Tickets, Termine und Rollen ohne Ticket (PO, Design, SM) sowie Tickets ohne SP.';

    function perSpTile(first, last, spPrice, label, modeText, mode, fullCost) {
      const tileEl = tile('Kosten pro SP (' + label + ')', '…', PER_SP_HELP);
      const sub = createTextSpan('VP ' + formatEuro(spPrice));
      sub.className = 'ambient-fin-sub';
      tileEl.appendChild(sub);
      const reviewP = fullCost > 0 && projectSettings.poReviewWeight > 0 ? fetchPoReviewSp(projectSettings).catch(function () { return 0; }) : Promise.resolve(0);
      Promise.all([closedStats(first, last, mode), reviewP]).then(function (res) {
        const st = res[0];
        const reviewSp = res[1];
        const b = tileEl.querySelector('b');
        if (st.needsToken) { b.textContent = '—'; sub.textContent = 'VP ' + formatEuro(spPrice) + ' · ' + TOKEN_HINT; return; }
        if (!st.sp) { b.textContent = '—'; sub.textContent = 'VP ' + formatEuro(spPrice) + ' · keine SP geschlossen'; return; }
        const perSp = st.cost / st.sp;
        const fullSp = weightedDoneSp(st.sp, reviewSp, projectSettings.poReviewWeight); // fertige SP plus anteilig PO Review
        const fullPerSp = fullCost > 0 ? fullCost / fullSp : 0; // Voll (alle Projektkosten) ist die Zahl, die zählt: groß; Ticket-€/SP nur darunter
        b.textContent = formatEuro(fullPerSp || perSp);
        b.className = 'ambient-fin-tone ' + costTone(fullPerSp || perSp, spPrice);
        if (fullPerSp) b.title = 'ACHTUNG: Das rechnet gesamt (ganzes Projekt) und nicht auf einen Meilenstein begrenzt.\n\nVoll-€/SP = alle Projektkosten ' + formatEuro(fullCost) + ' (auch PO, SCRUM, Meetings, offene Tickets) ÷ ' + fullSp + (reviewSp ? ' SP (' + st.sp + ' fertig + ' + projectSettings.poReviewWeight + ' % von ' + reviewSp + ' SP in PO Review)' : ' fertige SP') + ' = ' + formatEuro(fullPerSp) + ' pro SP. Der Wert am Board-Chip („Voll“) ist dagegen auf den Zeitraum des Meilensteins begrenzt und kann deshalb abweichen.';
        sub.textContent = 'VP ' + formatEuro(spPrice) + ' · ' + st.sp + ' SP, ' + formatEuro(st.cost) + ' auf ' + st.tickets + ' Tickets' + (st.sp < PER_SP_MIN_SP ? ' (wenig Aussage)' : '') + (st.missing ? ' · ' + st.missing + ' ohne Buchungsdaten' : '');
        if (fullPerSp) {
          const fullLine = createTextSpan('Voll: ' + formatEuro(fullCost) + ' ÷ ' + fullSp + ' SP' + (reviewSp ? ' (inkl. ' + projectSettings.poReviewWeight + ' % PO Review)' : '') + ' · Ticket-€/SP nur ' + formatEuro(perSp));
          fullLine.className = 'ambient-fin-sub';
          tileEl.appendChild(fullLine);
        }
        tileEl.title = 'Kosten pro SP – ' + formatEuro(st.cost) + ' (' + modeText + ') ÷ ' + st.sp + ' SP = ' + formatEuro(perSp) + ' gegen VP ' + formatEuro(spPrice) + (st.truncated ? ' (nur die 300 jüngsten geschlossenen Tickets)' : '') + '. ' + PER_SP_HELP;
      }).catch(function (err) { warn('Kosten pro SP fehlgeschlagen:', err); sub.textContent = 'VP ' + formatEuro(spPrice) + ' · Laden fehlgeschlagen'; });
      return tileEl;
    }

    // Verkauft-Sicht: verkaufte SP × VP als Budget gegen die Projektkosten und die fertigen SP.
    // Mit Gruppen-Eintrag (z. B. Gen1 + Gen2): nur dessen Zeitraum, Meilensteine und Tickets ohne Meilenstein; sonst Summe aller Meilensteine gegen alle Kosten
    function soldTile(spPrice, total, modeText, mode) {
      const group = projectSettings.milestoneSp.filter(function (e) { return e.name && e.members && e.members.length; })[0];
      const soldSp = group ? group.sold : projectSettings.milestoneSp.reduce(function (sum, e) { return e.name ? sum + e.sold : sum; }, 0);
      if (!(soldSp > 0)) return null;
      const budget = soldSp * spPrice;
      const label = group ? group.name : 'Verkauft';
      const tileEl = tile(label + ' (' + soldSp + ' SP)', '…', (group ? 'Gruppe ' + group.members.join(' + ') + ': ' : '') + 'Verkaufte SP × VP ' + formatEuro(spPrice) + ' = Budget, dagegen die Projektkosten (' + modeText + ').');
      const sub = createTextSpan('VP ' + formatEuro(spPrice));
      sub.className = 'ambient-fin-sub';
      tileEl.appendChild(sub);
      const reviewP = projectSettings.poReviewWeight > 0 ? fetchPoReviewSp(projectSettings, group && group.name).catch(function () { return 0; }) : Promise.resolve(0);
      const costP = group ? fetchMilestoneWindowCost(projectSettings, group.name) : Promise.resolve({cost: total});
      Promise.all([closedTicketData(), costP, reviewP]).then(function (res) {
        const data = res[0];
        const cost = res[1].cost;
        const b = tileEl.querySelector('b');
        b.classList.add('ambient-fin-wrap');
        b.textContent = formatEuro(cost).replace(/\s/g, '\u00a0') + ' / ' + formatEuro(budget).replace(/\s/g, '\u00a0'); // Umbruch nur am Schrägstrich
        b.className = 'ambient-fin-tone ambient-fin-wrap ' + costTone(cost, budget);
        if (data.needsToken) { sub.textContent = Math.round(cost / budget * 100) + ' % verbraucht · ' + TOKEN_HINT; return; }
        const doneSp = Math.round(data.tickets.reduce(function (sum, t) {
          const inScope = group ? (msMatches(projectSettings, group.name, t.ms) || !t.ms) && t.at >= res[1].from && t.at <= res[1].to : true;
          return inScope ? sum + t.sp : sum;
        }, 0) * 10) / 10;
        const done = weightedDoneSp(doneSp, res[2], projectSettings.poReviewWeight);
        sub.textContent = Math.round(cost / budget * 100) + ' % verbraucht · ' + done + ' von ' + soldSp + ' SP fertig (' + Math.round(done / soldSp * 100) + ' %)' + (done > 0 ? ' · ' + formatEuro(cost / done) + ' pro SP' : '');
      }).catch(function (err) { warn('Verkauft-Kachel fehlgeschlagen:', err); sub.textContent = 'Laden fehlgeschlagen'; });
      return tileEl;
    }

    // Gesamtkosten minus Kosten der geschlossenen SP-Tickets
    function unassignedTile(total, modeText, mode) {
      const tileEl = tile('Nicht zugeordnet', '…', PER_SP_HELP);
      const sub = createTextSpan('offene Tickets, Termine, PO/SM');
      sub.className = 'ambient-fin-sub';
      tileEl.appendChild(sub);
      closedStats(null, null, mode).then(function (st) {
        if (st.needsToken) { tileEl.querySelector('b').textContent = '—'; sub.textContent = TOKEN_HINT; return; }
        const rest = Math.max(0, total - st.cost);
        tileEl.querySelector('b').textContent = formatEuro(rest);
        sub.textContent = (total > 0 ? Math.round(rest / total * 100) + ' % der Kosten · ' : '') + 'offene Tickets, Termine, PO/SM';
        tileEl.title = 'Nicht zugeordnet – ' + formatEuro(total) + ' Gesamtkosten (' + modeText + ') − ' + formatEuro(st.cost) + ' auf geschlossenen Tickets. ' + PER_SP_HELP;
      }).catch(function () { sub.textContent = 'Laden fehlgeschlagen'; });
      return tileEl;
    }

    // Stunden und Kosten je Rolle samt Anteil (z. B. Umsetzung gegen PO, Design, SM), für Gesamt und Zeiträume
    function roleCard(rows) {
      const roles = buildRoleShares(rows);
      if (roles.length < 2) return null;
      const card = document.createElement('div');
      card.className = 'ambient-fin-card';
      const head = document.createElement('div');
      head.className = 'ambient-fin-row is-head';
      ['Nach Rolle', 'Stunden', 'Anteil Std.', 'Anteil Kosten'].forEach(function (text, i) {
        const cell = createTextSpan(text);
        if (i > 0) cell.className = 'num';
        head.appendChild(cell);
      });
      card.appendChild(head);
      roles.forEach(function (e) {
        const row = document.createElement('div');
        row.className = 'ambient-fin-row';
        row.appendChild(createTextSpan(e.role));
        [e.hours.toLocaleString('de-DE', {maximumFractionDigits: 1}), (Math.round(e.hoursShare * 10) / 10).toLocaleString('de-DE') + ' %', (Math.round(e.costShare * 10) / 10).toLocaleString('de-DE') + ' %'].forEach(function (text) {
          const cell = createTextSpan(text);
          cell.className = 'num';
          row.appendChild(cell);
        });
        card.appendChild(row);
      });
      return card;
    }

    function renderTotal() {
      content.textContent = '';
      if (!store.loaded) return;
      const data = store.loaded.data;
      const mode = financeCostMode(projectSettings, Boolean(data.quota));
      const model = buildFinanceRows(data.hours, projectSettings.costPeople, projectSettings.costRoleOverrides, readInternalRates(projectSettings.projectKey), mode);
      const budget = data.budget;
      const modeText = mode === 'external' ? 'extern (Tagessatz ÷ 8)' : 'intern';
      const share = function (cost) { return budget > 0 ? cost / budget * 100 : null; };

      const summary = document.createElement('div');
      summary.className = 'ambient-fin-summary';
      summary.appendChild(tile('Budget', budget === null ? '—' : formatEuro(budget),
        budget === null ? 'Kein „Initial budget“ im Portal (Abrechnung nach Aufwand?)' : data.accumulated !== null && data.accumulated !== budget ? 'Initial budget; Gesamt inkl. Nachträgen: ' + formatEuro(data.accumulated) : 'Initial budget'));
      const costTile = tile('Kosten (' + modeText + ')', formatEuro(model.total), model.missing ? model.missing + ' Personen ohne Satz sind nicht enthalten' : '');
      if (budget > 0) costTile.querySelector('b').className = costTone(model.total, budget);
      summary.appendChild(costTile);
      const restTile = tile('Rest', budget === null ? '—' : formatSignedEuro(budget - model.total));
      if (budget > 0) restTile.querySelector('b').className = costTone(model.total, budget); // gleiche Ampel wie die Kosten
      summary.appendChild(restTile);
      if (data.quota) { // Wartungsprojekt: Stundenkontingent über die ganze Breite
        const q = data.quota;
        const quotaTile = tile('Stundenkontingent' + (q.from ? ' ' + q.from + ' – ' + q.to : ''), formatHours(q.booked) + ' / ' + formatHours(q.quota) + ' h · noch ' + formatHours(q.remaining) + ' h' + (q.perMonth ? ' · ' + formatHours(q.perMonth) + ' h pro Monat' : ''),
          q.expires ? 'Kontingent verfällt alle ' + q.expires + ' Monate' : '');
        quotaTile.querySelector('b').className = costTone(q.booked, q.quota);
        quotaTile.style.gridColumn = '1 / -1';
        summary.appendChild(quotaTile);
      }
      const spPrice = effectiveSpPrice(projectSettings);
      if (spPrice && model.total > 0 && projectSettings.projectPath) {
        summary.appendChild(perSpTile(null, null, spPrice, 'gesamt', modeText, mode, model.total));
        const sold = soldTile(spPrice, model.total, modeText, mode);
        if (sold) summary.appendChild(sold);
        summary.appendChild(unassignedTile(model.total, modeText, mode));
      }
      content.appendChild(summary);

      if (budget > 0) { // Balken = Budget, Segmente = Personen (nach Kosten), Rest bleibt frei; über Budget: Skala wächst, roter Strich am Budget
        const basis = Math.max(budget, model.total);
        const stack = document.createElement('div');
        stack.className = 'ambient-fin-stack';
        stack.setAttribute('role', 'img');
        stack.setAttribute('aria-label', Math.round(share(model.total) * 10) / 10 + ' % des Budgets verbraucht');
        model.rows.forEach(function (r, i) {
          if (!r.cost) return;
          const seg = document.createElement('div');
          seg.className = 'ambient-fin-seg';
          seg.style.width = r.cost / basis * 100 + '%';
          seg.style.background = FINANCE_COLORS[i % FINANCE_COLORS.length];
          seg.title = r.name + ': ' + formatEuro(r.cost) + ' (' + (Math.round(share(r.cost) * 10) / 10).toLocaleString('de-DE') + ' % des Budgets)';
          stack.appendChild(seg);
        });
        if (model.total > budget) {
          const mark = document.createElement('div');
          mark.className = 'ambient-fin-budget-mark';
          mark.style.left = budget / basis * 100 + '%';
          mark.title = 'Budget ' + formatEuro(budget);
          stack.appendChild(mark);
        }
        content.appendChild(stack);
      }

      const table = document.createElement('div');
      table.className = 'ambient-fin-card';
      const head = document.createElement('div');
      head.className = 'ambient-fin-row is-head';
      ['Person', 'Stunden', '€/h ' + (mode === 'external' ? 'extern' : 'intern'), 'Kosten ' + (mode === 'external' ? 'extern' : 'intern'), budget > 0 ? 'Anteil am Budget' : ''].forEach(function (text, i) {
        const cell = createTextSpan(text);
        if (i > 0 && i < 4) cell.className = 'num';
        head.appendChild(cell);
      });
      table.appendChild(head);
      const maxShare = model.rows.reduce(function (m, r) { return Math.max(m, r.cost && budget > 0 ? share(r.cost) : 0); }, 0);
      model.rows.forEach(function (r) {
        const row = document.createElement('div');
        row.className = 'ambient-fin-row';
        const who = document.createElement('div');
        const nameLine = document.createElement('span');
        nameLine.className = 'ambient-fin-name';
        if (r.cost) {
          const dot = document.createElement('span');
          dot.className = 'ambient-fin-dot';
          dot.style.background = FINANCE_COLORS[model.rows.indexOf(r) % FINANCE_COLORS.length];
          nameLine.appendChild(dot);
        }
        nameLine.appendChild(createTextSpan(r.name, {overflow: 'hidden', textOverflow: 'ellipsis', minWidth: '0'}));
        const tsLink = timesheetLink(r.name, null);
        if (tsLink) nameLine.appendChild(tsLink);
        who.appendChild(nameLine);
        if (r.known || projectSettings.costRoleOverrides[r.name]) {
          const role = createTextSpan(r.role || '');
          role.className = 'ambient-fin-role';
          who.appendChild(role);
        } else {
          who.appendChild(roleSelect(r.name));
        }
        who.style.display = 'flex';
        who.style.flexDirection = 'column';
        row.appendChild(who);
        const noRate = r.rate === null && r.known;
        [r.hours.toLocaleString('de-DE', {maximumFractionDigits: 2}), r.rate === null ? (noRate ? '⚠️ kein Satz' : '—') : r.rate.toLocaleString('de-DE', {maximumFractionDigits: 2}), r.cost === null ? '—' : formatEuro(r.cost)].forEach(function (text, i) {
          const cell = i === 0 ? hoursCell(text, tsLink, r.name) : createTextSpan(text);
          cell.classList.add('num');
          if (noRate && text !== '—') cell.title = 'Für die Rolle „' + r.role + '“ ist kein ' + (mode === 'external' ? 'Tagessatz' : 'interner Satz') + ' hinterlegt (Einstellungen → Kostensätze).';
          row.appendChild(cell);
        });
        const shareCell = document.createElement('div');
        shareCell.className = 'ambient-fin-share';
        if (r.cost !== null && budget > 0) {
          shareCell.appendChild(createTextSpan((Math.round(share(r.cost) * 10) / 10).toLocaleString('de-DE') + ' %'));
          const track = document.createElement('div');
          track.className = 'ambient-fin-track';
          const fill = document.createElement('div');
          fill.className = 'ambient-fin-fill';
          fill.style.width = (maxShare > 0 ? share(r.cost) / maxShare * 100 : 0) + '%'; // relativ zum größten Anteil, damit Unterschiede sichtbar bleiben
          track.appendChild(fill);
          shareCell.appendChild(track);
        }
        row.appendChild(shareCell);
        table.appendChild(row);
      });
      content.appendChild(table);

      const totalRoles = roleCard(model.rows);
      if (totalRoles) content.appendChild(totalRoles);

      const notes = [];
      if (spPrice && model.total > 0) notes.push(PER_SP_HELP);
      if (!projectSettings.costPeople.length) notes.push('Keine Rollen geladen: unter Einstellungen → Kostensätze „Rollen aus Portal laden“.');
      const unrated = model.rows.filter(function (r) { return r.known && r.rate === null; });
      if (unrated.length) { // Rolle bekannt, aber kein Satz: Kosten und Balken fehlen, daher laut sagen welche Rollen
        const roles = Object.keys(unrated.reduce(function (m, r) { m[r.role || '?'] = true; return m; }, {}));
        notes.push('⚠️ Kein ' + (mode === 'external' ? 'Tagessatz' : 'interner Satz') + ' für ' + roles.join(', ') + ' (' + unrated.length + ' ' + (unrated.length === 1 ? 'Person' : 'Personen') + '): deren Kosten fehlen in Summe, Tabelle und Balken. Eintragen unter Einstellungen → Kostensätze.');
      }
      if (model.rows.some(function (r) { return !r.known && !projectSettings.costRoleOverrides[r.name]; })) notes.push('Personen ohne Rolle im Projekt: Rolle oben wählen, dann zählen sie mit.');
      if (data.portalInternalCost !== null) notes.push('Zum Abgleich: das Portal nennt interne Kosten von ' + formatEuro(data.portalInternalCost) + '.');
      notes.push('Stand ' + formatStand(store.loaded.at) + ' Uhr, Sätze und Modus aus den Einstellungen (Kostensätze).');
      notes.forEach(function (text) {
        const note = createTextSpan(text);
        note.className = 'ambient-fin-note';
        content.appendChild(note);
      });
    }

    // --- Zeitraum: Gesamt (Portal-Summen) oder ein Monat mit Vergleich zu den Vormonaten (Timesheets + Level-Historie)
    function periodSpan() {
      return resolvePeriodSpan(projectSettings.financePeriod, monthKeyOf(Date.now()), projectSettings.financeFrom, projectSettings.financeTo);
    }
    function spanLabel(sp) { return sp.len === 1 ? monthLabel(sp.first) : monthLabel(sp.first) + ' – ' + monthLabel(sp.last); }
    function prevSpanOf(sp) { return {first: addMonthsKey(sp.first, -sp.len), last: addMonthsKey(sp.first, -1), len: sp.len}; }
    // Erster zu ladender Monat: bei einem Monat die Vergleichsmonate (+1 für das Δ der ältesten Zeile), bei einer Spanne die Vorperiode
    function loadFirst(sp) { return addMonthsKey(sp.first, -(sp.len === 1 ? loadSpan() : sp.len)); }
    function windowKey(sp) { return loadFirst(sp) + '|' + sp.last; }

    const controls = document.createElement('div');
    applyStyles(controls, {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem 1.25rem', padding: '0.8rem 1.5rem', borderBottom: SETTINGS_BORDER});
    function labeledControl(label, box) {
      const wrap = document.createElement('div');
      applyStyles(wrap, {display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem'});
      wrap.appendChild(createTextSpan(label, {color: SETTINGS_SUBTLE_TEXT}));
      wrap.appendChild(box.element);
      return wrap;
    }
    const nowKey = monthKeyOf(Date.now());
    const monthOptions = [];
    const pastMonths = [];
    for (let i = 0; i < 24; i++) {
      const key = addMonthsKey(nowKey, -i);
      monthOptions.push([key, monthLabel(key)]);
      if (i >= 1 && i <= 12) pastMonths.push([key, monthLabel(key)]);
    }
    const periodOptions = [
      ['all', 'Gesamt (ganzes Projekt)'],
      {heading: 'Zeitraum'},
      ['current', 'Dieser Monat (' + monthLabel(nowKey) + ')'], ['last:3', 'Letzte 3 Monate'], ['last:6', 'Letzte 6 Monate'], ['last:12', 'Letzte 12 Monate'],
      ['year', 'Dieses Jahr (' + nowKey.slice(0, 4) + ')'], ['custom', 'Eigene Spanne …'],
      {heading: 'Einzelner Monat'}
    ].concat(pastMonths);
    const periodSelect = createListbox('Zeitraum', periodOptions);
    const fromSelect = createListbox('Spanne von', monthOptions);
    const toSelect = createListbox('Spanne bis', monthOptions);
    const compareSelect = createListbox('Vergleich mit Vormonaten', [[0, 'Kein Vergleich'], [1, 'nur Vormonat'], [3, 'letzte 3 Monate'], [6, 'letzte 6 Monate'], [12, 'letzte 12 Monate']]);
    const customBox = document.createElement('div');
    applyStyles(customBox, {display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem'});
    customBox.appendChild(createTextSpan('von', {color: SETTINGS_SUBTLE_TEXT}));
    customBox.appendChild(fromSelect.element);
    customBox.appendChild(createTextSpan('bis', {color: SETTINGS_SUBTLE_TEXT}));
    customBox.appendChild(toSelect.element);
    function syncControls() {
      periodSelect.value = projectSettings.financePeriod;
      compareSelect.value = String(projectSettings.financeCompare);
      fromSelect.value = projectSettings.financeFrom || addMonthsKey(monthKeyOf(Date.now()), -2);
      toSelect.value = projectSettings.financeTo || monthKeyOf(Date.now());
      customBox.hidden = projectSettings.financePeriod !== 'custom';
    }
    function saveControls() {
      projectSettings.financePeriod = periodSelect.value;
      projectSettings.financeCompare = Number(compareSelect.value);
      projectSettings.financeFrom = fromSelect.value;
      projectSettings.financeTo = toSelect.value;
      writeProjectConfigEntry(projectSettings.projectKey, {financePeriod: projectSettings.financePeriod, financeCompare: projectSettings.financeCompare, financeFrom: projectSettings.financeFrom, financeTo: projectSettings.financeTo});
      syncControls();
      load(false);
    }
    periodSelect.onChange(saveControls);
    fromSelect.onChange(saveControls);
    toSelect.onChange(saveControls);
    // Nur der Vergleich geändert: der Rest des Dashboards bleibt stehen, nur der Verlauf lädt (falls nötig) nach
    compareSelect.onChange(function () {
      projectSettings.financeCompare = Number(compareSelect.value);
      writeProjectConfigEntry(projectSettings.projectKey, {financeCompare: projectSettings.financeCompare});
      const sp = periodSpan();
      const head = content.querySelector('.ambient-fin-verlauf-head');
      const covered = sp && store.monthData && store.monthData.key === windowKey(sp);
      if (!sp || !head || !store.loaded) return load(false);
      if (covered) return renderMonth();
      const oldBodies = Array.prototype.slice.call(content.querySelectorAll('.ambient-fin-verlauf-body'));
      const keepHeight = oldBodies.reduce(function (sum, n) { return sum + n.offsetHeight; }, 0); // Platz halten, damit die Seite darunter nicht springt
      oldBodies.forEach(function (n) { n.remove(); });
      const loader = createLoadingSteps([{id: 'timesheets', label: 'Timesheet-Buchungen'}, {id: 'levels', label: 'Level-Historien der Personen'}]);
      loader.element.classList.add('ambient-fin-verlauf-body', 'ambient-fin-roles-loader');
      loader.element.style.minHeight = keepHeight + 'px';
      loader.element.style.boxSizing = 'border-box';
      loader.element.style.alignContent = 'center';
      head.parentNode.insertBefore(loader.element, head.nextSibling);
      loadMonthData(sp, loader).then(function () {
        registerHistoryRoles(monthModel().report.roles);
        return loader.complete();
      }).then(renderMonth).catch(showError);
    });
    controls.appendChild(labeledControl('Zeitraum', periodSelect));
    controls.appendChild(customBox);
    syncControls();
    panel.insertBefore(controls, content);


    // Tooltip der Δ-Zellen: Stunden-Differenz und womit verglichen wird
    function hoursDeltaTitle(curHours, prevHours, prevLabel) {
      const d = Math.round((curHours - prevHours) * 100) / 100;
      const fmt = function (n) { return n.toLocaleString('de-DE', {maximumFractionDigits: 2}); };
      return 'Δ gegenüber ' + prevLabel + ': ' + (d > 0 ? '+' : '') + fmt(d) + ' h (' + fmt(prevHours) + ' h → ' + fmt(curHours) + ' h)';
    }

    function deltaText(cur, prev) {
      if (prev === undefined || prev === null) return '—';
      const d = cur - prev;
      if (Math.abs(d) < 0.5) return '±0 €';
      return (d > 0 ? '▲ ' : '▼ ') + formatSignedEuro(d);
    }

    // Δ-Zelle: Pfeil in fester Spalte, Betrag rechtsbündig, damit alle Zeilen untereinander stehen; Kosten steigen = rot, sinken = grün
    function deltaCell(cur, prev, title) {
      const cell = document.createElement('span');
      cell.className = 'ambient-fin-delta';
      if (title) cell.title = title;
      const arrow = document.createElement('span');
      const value = document.createElement('span');
      value.className = 'val';
      if (prev === undefined || prev === null) {
        cell.classList.add('is-flat');
        value.textContent = '—';
      } else {
        const d = cur - prev;
        if (Math.abs(d) < 0.5) {
          cell.classList.add('is-flat');
          arrow.textContent = '▬';
          value.textContent = '±0 €';
        } else {
          cell.classList.add(d > 0 ? 'is-up' : 'is-down');
          arrow.textContent = d > 0 ? '▲' : '▼';
          value.textContent = formatSignedEuro(d);
        }
      }
      cell.appendChild(arrow);
      cell.appendChild(value);
      return cell;
    }

    function monthModel() {
      const sp = periodSpan();
      const report = buildMonthReport(store.monthData.rows, store.monthData.histories, projectSettings.costPeople, projectSettings.costRoleOverrides, readInternalRates(projectSettings.projectKey), financeCostMode(projectSettings, Boolean(store.loaded.data.quota)));
      const names = {};
      Object.keys(report.months).forEach(function (key) {
        Object.keys(report.months[key].persons).forEach(function (name) { names[name] = (names[name] || 0) + report.months[key].persons[name].cost; });
      });
      const order = Object.keys(names).sort(function (a, b) { return names[b] - names[a]; }); // stabile Farben über alle Monate
      return {sp: sp, report: report, order: order};
    }

    function renderMonth() {
      content.textContent = '';
      if (!store.loaded || !store.monthData) return;
      const model = monthModel();
      const mode = financeCostMode(projectSettings, Boolean(store.loaded.data.quota));
      const modeText = mode === 'external' ? 'extern' : 'intern';
      const budget = store.loaded.data.budget;
      const empty = {hours: 0, cost: 0, persons: {}};
      const sp = model.sp;
      const label = spanLabel(sp);
      const prevSpan = prevSpanOf(sp);
      const prevLabel = spanLabel(prevSpan);
      const cur = sumMonthSpan(model.report.months, sp.first, sp.last) || empty;
      const prev = sumMonthSpan(model.report.months, prevSpan.first, prevSpan.last);
      const color = function (name) { return FINANCE_COLORS[model.order.indexOf(name) % FINANCE_COLORS.length]; };

      const summary = document.createElement('div');
      summary.className = 'ambient-fin-summary';
      summary.appendChild(tile('Budget', budget === null ? '—' : formatEuro(budget), 'Initial budget des ganzen Projekts'));
      summary.appendChild(tile('Kosten ' + label + ' (' + modeText + ')', formatEuro(cur.cost), cur.hours.toLocaleString('de-DE', {maximumFractionDigits: 2}) + ' Stunden'));
      summary.appendChild(tile(sp.len === 1 ? 'Δ zum ' + prevLabel : 'Δ zur Vorperiode', prev ? deltaText(cur.cost, prev.cost) : '—', prev ? hoursDeltaTitle(cur.hours, prev.hours, prevLabel) : 'Keine Buchungen in ' + prevLabel, prev && Math.abs(cur.cost - prev.cost) >= 0.5 ? (cur.cost > prev.cost ? 'is-up' : 'is-down') : null));
      const monthSpPrice = effectiveSpPrice(projectSettings);
      if (monthSpPrice && cur.cost > 0 && projectSettings.projectPath) summary.appendChild(perSpTile(sp.first, sp.last, monthSpPrice, label, modeText, mode));
      content.appendChild(summary);

      const people = Object.keys(cur.persons).filter(function (n) { return cur.persons[n].hours > 0; })
        .sort(function (a, b) { return cur.persons[b].cost - cur.persons[a].cost || cur.persons[b].hours - cur.persons[a].hours; });

      if (budget > 0) { // Balken = Budget, Segmente = Personen dieses Monats
        const basis = Math.max(budget, cur.cost);
        const stack = document.createElement('div');
        stack.className = 'ambient-fin-stack';
        stack.setAttribute('role', 'img');
        stack.setAttribute('aria-label', Math.round(cur.cost / budget * 1000) / 10 + ' % des Budgets in ' + label);
        people.forEach(function (name) {
          if (!cur.persons[name].cost) return;
          const seg = document.createElement('div');
          seg.className = 'ambient-fin-seg';
          seg.style.width = cur.persons[name].cost / basis * 100 + '%';
          seg.style.background = color(name);
          seg.title = name + ': ' + formatEuro(cur.persons[name].cost) + ' (' + (Math.round(cur.persons[name].cost / budget * 1000) / 10).toLocaleString('de-DE') + ' % des Budgets)';
          stack.appendChild(seg);
        });
        content.appendChild(stack);
      }

      // Personen, die in diesem Monat gebucht haben (wer nichts gebucht hat, fehlt)
      const table = document.createElement('div');
      table.className = 'ambient-fin-card';
      const head = document.createElement('div');
      head.className = 'ambient-fin-row is-month is-head';
      ['Person', 'Stunden', 'Ø €/h ' + modeText, 'Kosten ' + modeText, sp.len === 1 ? 'Δ ' + monthLabel(prevSpan.first).split(' ')[0] : 'Δ Vorperiode', budget > 0 ? 'Anteil' : ''].forEach(function (text, i) {
        const cell = createTextSpan(text);
        if (i > 0 && i < 5) cell.className = 'num';
        head.appendChild(cell);
      });
      table.appendChild(head);
      if (!people.length) table.appendChild(createTextSpan('Keine Buchungen in diesem Zeitraum.', {padding: '.8rem 1.1rem', color: SETTINGS_SUBTLE_TEXT}));
      people.forEach(function (name) {
        const p = cur.persons[name];
        const row = document.createElement('div');
        row.className = 'ambient-fin-row is-month';
        const who = document.createElement('div');
        who.style.display = 'flex';
        who.style.flexDirection = 'column';
        const nameLine = document.createElement('span');
        nameLine.className = 'ambient-fin-name';
        const dot = document.createElement('span');
        dot.className = 'ambient-fin-dot';
        dot.style.background = color(name);
        nameLine.appendChild(dot);
        nameLine.appendChild(createTextSpan(name, {overflow: 'hidden', textOverflow: 'ellipsis', minWidth: '0'}));
        const tsLink = timesheetLink(name, monthRangeParams(sp.first, sp.last));
        if (tsLink) nameLine.appendChild(tsLink);
        who.appendChild(nameLine);
        if (p.role) {
          const role = createTextSpan(p.role);
          role.className = 'ambient-fin-role';
          role.title = p.role;
          who.appendChild(role);
        } else {
          who.appendChild(roleSelect(name));
        }
        row.appendChild(who);
        const prevPerson = prev && prev.persons[name];
        const avg = p.hours > 0 && !p.missing ? p.cost / p.hours : null;
        [p.hours.toLocaleString('de-DE', {maximumFractionDigits: 2}), avg === null ? '—' : avg.toLocaleString('de-DE', {maximumFractionDigits: 2}), p.missing && !p.cost ? '—' : formatEuro(p.cost)].forEach(function (text, i) {
          const cell = i === 0 ? hoursCell(text, tsLink, name) : createTextSpan(text);
          cell.classList.add('num');
          if (i === 1 && avg !== null) cell.title = 'Blended, wenn sich das Level im Monat geändert hat';
          row.appendChild(cell);
        });
        row.appendChild(prevPerson
          ? deltaCell(p.cost, prevPerson.cost, hoursDeltaTitle(p.hours, prevPerson.hours, prevLabel))
          : createTextSpan('neu', {color: SETTINGS_SUBTLE_TEXT, textAlign: 'right', fontSize: '0.85rem'}));
        row.appendChild(createTextSpan(budget > 0 && p.cost ? (Math.round(p.cost / budget * 1000) / 10).toLocaleString('de-DE') + ' %' : '', {fontSize: '0.85rem'}));
        table.appendChild(row);
      });
      content.appendChild(table);

      const periodRoles = roleCard(Object.keys(cur.persons).map(function (n) { return {role: cur.persons[n].role, hours: cur.persons[n].hours, cost: cur.persons[n].cost}; }));
      if (periodRoles) content.appendChild(periodRoles);

      const n = projectSettings.financeCompare;
      // Verlauf-Kopf mit der Vergleichsauswahl (wirkt nur auf den Verlauf), unter der Personentabelle; immer sichtbar, auch bei „Kein Vergleich“
      const verlaufHead = document.createElement('div');
      verlaufHead.className = 'ambient-fin-verlauf-head';
      applyStyles(verlaufHead, {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap'});
      verlaufHead.appendChild(createTextSpan('Verlauf', {fontWeight: '600'}));
      if (sp.len === 1) verlaufHead.appendChild(compareSelect.element); // bei einer Spanne zeigt der Verlauf deren Monate
      content.appendChild(verlaufHead);
      if (sp.len > 1 || n > 0) { // Verlauf: ein Balken je Monat in Personenfarben, Δ zum jeweiligen Vormonat
        const keys = [];
        const shown = sp.len > 1 ? sp.len : n === 1 ? 2 : n; // Spanne: alle ihre Monate; sonst gewählter Monat plus Vergleichsmonate
        for (let i = 0; i < shown; i++) keys.push(addMonthsKey(sp.last, -i));
        const maxCost = keys.reduce(function (m, k) { return Math.max(m, (model.report.months[k] || empty).cost); }, 0);
        const cmp = document.createElement('div');
        cmp.className = 'ambient-fin-card';
        const chead = document.createElement('div');
        const showPerSp = Boolean(monthSpPrice && projectSettings.projectPath);
        chead.className = 'ambient-fin-row is-compare is-head' + (showPerSp ? ' has-sp' : '');
        ['Monat', 'Stunden', 'Kosten ' + modeText, 'Δ Vormonat'].concat(showPerSp ? ['€ / SP'] : [], ['']).forEach(function (text, i) {
          const cell = createTextSpan(text);
          if (i > 0 && i < (showPerSp ? 5 : 4)) cell.className = 'num';
          chead.appendChild(cell);
        });
        cmp.appendChild(chead);
        keys.forEach(function (key) {
          const m = model.report.months[key] || empty;
          const before = model.report.months[addMonthsKey(key, -1)];
          const row = document.createElement('div');
          row.className = 'ambient-fin-row is-compare' + (showPerSp ? ' has-sp' : '');
          row.appendChild(createTextSpan(monthLabel(key)));
          [m.hours.toLocaleString('de-DE', {maximumFractionDigits: 2}), formatEuro(m.cost)].forEach(function (text) {
            const cell = createTextSpan(text);
            cell.className = 'num';
            row.appendChild(cell);
          });
          row.appendChild(deltaCell(m.cost, before ? before.cost : null, before ? hoursDeltaTitle(m.hours, before.hours, monthLabel(addMonthsKey(key, -1))) : ''));
          if (showPerSp) { // Trend der Kosten pro SP: Kosten des Monats ÷ SP der in dem Monat geschlossenen Tickets
            const spCell = createTextSpan('…');
            spCell.className = 'num';
            row.appendChild(spCell);
            closedStats(key, key, mode).then(function (st) {
              if (st.needsToken) { spCell.textContent = '—'; spCell.title = 'Braucht einen API-Token (Zahnrad → Portal-Verbindung)'; return; }
              if (!st.sp) { spCell.textContent = '—'; spCell.title = 'Keine SP in diesem Monat geschlossen'; return; }
              spCell.textContent = formatEuro(st.cost / st.sp);
              spCell.className = 'num ' + costTone(st.cost / st.sp, monthSpPrice);
              spCell.title = formatEuro(st.cost) + ' auf geschlossenen Tickets ÷ ' + st.sp + ' SP gegen VP ' + formatEuro(monthSpPrice);
            }).catch(function () { spCell.textContent = '—'; });
          }
          const stack = document.createElement('div');
          stack.className = 'ambient-fin-stack is-mini';
          Object.keys(m.persons).sort(function (a, b) { return model.order.indexOf(a) - model.order.indexOf(b); }).forEach(function (name) {
            if (!m.persons[name].cost) return;
            const seg = document.createElement('div');
            seg.className = 'ambient-fin-seg';
            seg.style.width = (maxCost > 0 ? m.persons[name].cost / maxCost * 100 : 0) + '%';
            seg.style.background = color(name);
            seg.title = name + ': ' + formatEuro(m.persons[name].cost);
            stack.appendChild(seg);
          });
          row.appendChild(stack);
          cmp.appendChild(row);
        });
        cmp.classList.add('ambient-fin-verlauf-body');
        content.appendChild(cmp);
      }

      const notes = [];
      if (monthSpPrice && cur.cost > 0) notes.push(PER_SP_HELP);
      const noRate = Object.keys(cur.persons).filter(function (name) { return cur.persons[name].missing; });
      if (noRate.length) notes.push('Ohne Satz (Rolle oder Satz fehlt, nicht in den Kosten): ' + noRate.join(', ') + '. Sätze unter Einstellungen → Kostensätze.');
      notes.push('Preis nach dem Level zum Buchungsdatum (Level-Historie im Portal); ohne Historie zählt das aktuelle Level. Δ = Kosten gegenüber dem Vormonat.');
      notes.push('Stand ' + formatStand(store.monthData.at) + ' Uhr.');
      notes.forEach(function (text) {
        const note = createTextSpan(text);
        note.className = 'ambient-fin-note';
        content.appendChild(note);
      });
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';
    function svgEl(name, attrs, text) {
      const el = document.createElementNS(SVG_NS, name);
      Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
      if (text) el.textContent = text;
      return el;
    }
    const fmtDate = function (ts) { return new Date(ts).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: 'numeric'}); };
    const PO_REVIEW_LABEL = /^po[\s_-]*review$/i; // Label der PO-Review-Spalte
    let burnupIndex = 0;
    let burnupToken = 0;

    function setTab(name) {
      activeTab = name;
      Object.keys(tabButtons).forEach(function (k) { tabButtons[k].setAttribute('aria-selected', String(k === name)); });
      controls.hidden = name === 'burnup';
      if (name === 'burnup') renderBurnup();
      else load(false);
    }

    // Burn-up je Meilenstein-Eintrag (oder „Gesamt“): fertige SP pro Woche gegen den Scope, mit Plan, Prognose, Zieldatum und Budget-Ende
    function renderBurnup() {
      content.textContent = '';
      const entries = projectSettings.milestoneSp;
      if (!entries.length) {
        content.appendChild(createTextSpan('Trag unter Zahnrad → Verkaufte SP einen Meilenstein oder „Gesamt“ ein, dann zeigt das Burn-up dessen Verlauf.', {}));
        content.firstChild.className = 'ambient-fin-note';
        return;
      }
      burnupIndex = Math.min(burnupIndex, entries.length - 1);
      const pick = document.createElement('select');
      pick.className = FORM_INPUT_CLASSES;
      pick.setAttribute('aria-label', 'Meilenstein für das Burn-up');
      entries.forEach(function (e, i) { pick.appendChild(new Option(milestoneSpLabel(e), String(i))); });
      pick.value = String(burnupIndex);
      pick.addEventListener('change', function () { burnupIndex = Number(pick.value); renderBurnup(); });
      content.appendChild(pick);
      const body = document.createElement('div');
      applyStyles(body, {display: 'flex', flexDirection: 'column', gap: '1.25rem'});
      content.appendChild(body);
      paintBurnup(entries[burnupIndex], body);
    }

    function paintBurnup(entry, body) {
      const token = ++burnupToken;
      body.appendChild(createTextSpan('Lade Tickets …', {}));
      body.firstChild.className = 'ambient-fin-note';
      Promise.all([fetchEntrySp(projectSettings, entry),
        entry.name ? fetchMilestoneDates(projectSettings, entry.name) : Promise.resolve({from: null, due: null})]).then(function (res) {
        if (token !== burnupToken) return; // inzwischen anderer Eintrag gewählt
        const total = res[0];
        const dates = res[1];
        const now = Date.now();
        const done = total.items.filter(function (i) { return i.closed || i.labels.some(function (l) { return projectSettings.doneLabels.indexOf(l) >= 0; }); })
          .map(function (i) { return {sp: i.sp, at: i.at}; });
        const scope = entry.sold > 0 ? entry.sold : Math.round(total.sp * 10) / 10;
        const from = dates.from || (done.length ? Math.min.apply(null, done.map(function (i) { return i.at; })) : now - 28 * DAY_MS);
        const series = burnupSeries(done, from, now);
        const pending = Math.round(total.items.filter(function (i) {
          return !i.closed && !i.labels.some(function (l) { return projectSettings.doneLabels.indexOf(l) >= 0; }) && i.labels.some(function (l) { return PO_REVIEW_LABEL.test(l); });
        }).reduce(function (sum, i) { return sum + i.sp; }, 0) * 10) / 10;
        const fc = burnupForecast(done, scope, from, now, pending);
        const price = effectiveSpPrice(projectSettings);
        const budgetAmount = entry.budget || (entry.sold > 0 && price ? entry.sold * price : 0); // ohne Budget: Erlös aus verkauften SP × VP, wie im Chip
        const budgetKind = entry.budget ? 'Budget' : 'Erlös';
        const budgetOn = budgetAmount > 0 && projectSettings.costShow && isFeatureOn('milestoneCost');
        // Budget-Grenzen: der Eintrag selbst (Budget oder Erlös) und, bei einer Gen, zusätzlich das Gesamtbudget des Projekts
        const costOn = projectSettings.costShow && isFeatureOn('milestoneCost');
        const totalEntry = entry.name ? projectSettings.milestoneSp.filter(function (e) { return !e.name && e.budget > 0; })[0] : null;
        const limits = [];
        if (budgetOn) {
          limits.push({tile: budgetKind, short: budgetKind, amount: budgetAmount, from: from, cost: undefined, cls: 'ambient-bu-budget',
            load: entry.name ? fetchMilestoneWindowCost(projectSettings, entry.name).then(function (r) { return r.cost; }) : fetchProjectTotalCost(projectSettings).then(function (r) { return r.total; })});
        }
        if (totalEntry && costOn) { // Verbrauch des Gesamtbudgets seit Projektstart (frühester Meilenstein-Start)
          limits.push({tile: 'Gesamtbudget', short: 'Gesamtbudget', amount: totalEntry.budget, from: from, cost: undefined, cls: 'ambient-bu-budget ambient-bu-budget-total',
            load: Promise.all([fetchProjectTotalCost(projectSettings), Promise.all(projectSettings.milestoneSp.filter(function (e) { return e.name; }).map(function (e) { return fetchMilestoneDates(projectSettings, e.name).catch(function () { return {from: null}; }); }))]).then(function (res) {
              const starts = res[1].map(function (d) { return d.from; }).filter(Boolean);
              limits[limits.length - 1].from = starts.length ? Math.min.apply(null, starts) : from;
              return res[0].total;
            })});
        }
        let perSpState = null; // Ticketdaten + Zeitfenster-Kosten des Meilensteins für die Kachel „Kosten pro SP“
        if (entry.name && costOn && projectSettings.costPeople.length) {
          loadClosedTickets(projectSettings).then(function (data) {
            const own = data.tickets.filter(function (t) { return msMatches(projectSettings, entry.name, t.ms); });
            perSpState = {needsToken: data.needsToken, all: data.tickets, own: own, st: closedTicketStats(own, null, null, projectSettings.costPeople, readInternalRates(projectSettings.projectKey), effectiveCostMode(projectSettings))};
            if (projectSettings.poReviewWeight > 0) fetchPoReviewSp(projectSettings, entry.name).then(function (r) { perSpState.reviewSp = r; draw(); }, function () {});
            draw();
            return fetchMilestoneWindowCost(projectSettings, entry.name).then(function (r) { perSpState.genCost = r; }, function (err) { perSpState.genFail = (err && err.message) || 'unbekannt'; });
          }).then(function () { if (perSpState) draw(); }, function (err) { warn('Kosten pro SP (Burn-up) fehlgeschlagen:', err); });
        }
        limits.forEach(function (l) {
          l.load.then(function (cost) { l.cost = cost; }, function () { l.cost = null; }).then(function () { draw(); });
        });
        const draw = function () {
          if (token !== burnupToken) return;
          body.textContent = '';
          limits.forEach(function (l) { l.ts = l.cost === undefined ? null : budgetEndTs(l.amount, l.cost, l.from, now); });
          const reached = scope > 0 ? Math.round(fc.done / scope * 100) : 0;
          // Zwei Reihen mit je 4 Spalten: Umfang, Tempo und Reichweite; Kosten pro SP steht unter dem Chart
          const summary = document.createElement('div');
          summary.className = 'ambient-fin-summary ambient-fin-summary-4';
          const pace = document.createElement('div');
          pace.className = 'ambient-fin-summary ambient-fin-summary-4';
          summary.appendChild(tile('Fertig / Scope', fc.done + ' / ' + scope + ' SP', 'Fertige SP (geschlossen oder mit Label der inoffiziellen Closed-Spalte) gegen ' + (entry.sold > 0 ? 'die verkauften SP' : 'alle SP im Board')));
          summary.appendChild(tile('Verbleibend', fc.remaining + ' SP'));
          if (fc.pending > 0) summary.appendChild(tile('In PO Review', fc.pending + ' SP', 'Offene Tickets mit dem Label „PO Review“. Im Chart (orange): so weit springt die Linie, wenn sie alle abgenommen werden, und die Prognose von dort' + (fc.pendingTs ? ' (fertig ca. ' + fmtDate(fc.pendingTs) + ')' : '')));
          summary.appendChild(tile('Scope erreicht', reached + ' %'));
          pace.appendChild(tile('Tempo', fc.velocity + ' SP/Woche', 'Ø der letzten bis zu 5 Wochen'));
          pace.appendChild(tile('Fertig ca.', fc.remaining === 0 ? 'erreicht' : fc.doneTs ? fmtDate(fc.doneTs) : '—', 'Prognose aus dem Tempo'));
          if (!limits.length) pace.appendChild(tile(budgetKind + ' reicht bis', '—', 'Braucht ein Budget oder verkaufte SP mit Verkaufspreis (Einstellungen → Verkaufte SP) und „Kosten anzeigen“'));
          limits.forEach(function (l) {
            pace.appendChild(tile(l.tile + ' reicht bis', l.cost === undefined ? '…' : l.ts ? fmtDate(l.ts) : '—', l.tile + ' ' + formatEuro(l.amount) + ', bisher ' + (l.cost ? formatEuro(l.cost) : 'unbekannt (Portal nicht ladbar?)') + ' (Verbrauch bis heute hochgerechnet)'));
          });
          [summary, pace].forEach(function (row) { if (row.children.length) body.appendChild(row); });
          if (dates.from && dates.due && scope > 0) {
            const planned = scope * Math.min(1, Math.max(0, (now - dates.from) / (dates.due - dates.from)));
            const gap = Math.round((planned - fc.done) * 10) / 10;
            const weeksOff = fc.doneTs ? Math.round((fc.doneTs - dates.due) / (7 * DAY_MS)) : null;
            const note = createTextSpan((gap > 0 ? gap + ' SP hinter Plan' : -gap + ' SP vor Plan') + (fc.doneTs ? ' · Prognose ' + fmtDate(fc.doneTs) + ' – ' + Math.abs(weeksOff) + ' Wochen ' + (weeksOff > 0 ? 'nach' : 'vor') + ' dem Zieldatum (' + fmtDate(dates.due) + ')' : ''), {});
            note.className = 'ambient-fin-note';
            body.appendChild(note);
          }
          body.appendChild(burnupChart({series: series, scope: scope, fc: fc, from: from, now: now, due: dates.due, plan: Boolean(dates.from && dates.due), limits: limits}));
          if (perSpState) { // Kosten pro SP dieses Meilensteins: große Zahl = Voll, darunter der Rechenweg als Text
            const bd = perSpBreakdown(projectSettings, entry.name, perSpState, perSpState.genCost, perSpState.genFail);
            const ps = tile('Kosten pro SP', bd.state ? '—' : formatEuro(bd.full || bd.perSp));
            ps.style.maxWidth = '16rem';
            if (!bd.state) {
              ps.querySelector('b').className = 'ambient-fin-tone ' + costTone(bd.full || bd.perSp, bd.price);
              if (bd.full) { const fl = createTextSpan('Voll (Meilenstein-Zeitraum) · Ticket-€/SP nur ' + formatEuro(bd.perSp)); fl.className = 'ambient-fin-sub'; ps.appendChild(fl); }
            }
            body.appendChild(ps);
            body.appendChild(bd.state ? createTextSpan(bd.title, {}) : perSpCalcView(bd));
          }
          const foot = createTextSpan('Fertig-Datum: Schließdatum, bei Tickets mit Label der inoffiziellen Closed-Spalte das letzte Update.' + (total.truncated ? ' Nur die ersten 1000 Tickets geladen.' : '') + (entry.name && !dates.from ? ' Der Meilenstein hat kein Startdatum: Start = erstes fertiges Ticket, kein Plan-Verlauf.' : ''), {});
          foot.className = 'ambient-fin-note';
          body.appendChild(foot);
        };
        draw();
      }).catch(function (err) {
        if (token !== burnupToken) return;
        body.textContent = '';
        const e = createTextSpan('Fehlgeschlagen: ' + ((err && err.message) || 'unbekannt'), {});
        e.className = 'ambient-fin-error';
        body.appendChild(e);
      });
    }

    // Monotone kubische Kurve (Fritsch-Carlson) durch die Punkte: glatt, überschwingt aber nie, die Werte an den Stützpunkten bleiben exakt
    function smoothPath(pts) {
      const n = pts.length;
      if (n < 3) return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ',' + p[1]; }).join(' ');
      const dx = [];
      const dy = [];
      const slope = [];
      for (let i = 0; i < n - 1; i++) {
        dx.push(pts[i + 1][0] - pts[i][0]);
        dy.push(pts[i + 1][1] - pts[i][1]);
        slope.push(dx[i] ? dy[i] / dx[i] : 0);
      }
      const m = [slope[0]];
      for (let i = 1; i < n - 1; i++) m.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
      m.push(slope[n - 2]);
      for (let i = 0; i < n - 1; i++) {
        if (slope[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
        const a = m[i] / slope[i];
        const b = m[i + 1] / slope[i];
        const h = a * a + b * b;
        if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * slope[i]; m[i + 1] = t * b * slope[i]; }
      }
      let d = 'M' + pts[0][0] + ',' + pts[0][1];
      for (let i = 0; i < n - 1; i++) {
        d += ' C' + (pts[i][0] + dx[i] / 3) + ',' + (pts[i][1] + m[i] * dx[i] / 3) + ' ' + (pts[i + 1][0] - dx[i] / 3) + ',' + (pts[i + 1][1] - m[i + 1] * dx[i] / 3) + ' ' + pts[i + 1][0] + ',' + pts[i + 1][1];
      }
      return d;
    }

    // SVG-Diagramm: x = Zeit, y = SP. Linien: Scope, Plan (gestrichelt grau), Ist (grün), Prognose (gestrichelt grün), Zieldatum, Budget-Ende (rot)
    function burnupChart(d) {
      const W = 900;
      const H = 300;
      const m = {l: 46, r: 18, t: 14, b: 28};
      const tMin = d.series[0].t;
      const tMax = Math.min(Math.max(d.due || 0, d.fc.doneTs || 0, Math.max.apply(null, [0].concat(d.limits.map(function (l) { return l.ts || 0; }))), d.now) + 7 * DAY_MS, d.now + 52 * 7 * DAY_MS);
      const yMax = Math.max(10, Math.ceil(Math.max(d.scope, d.fc.done + d.fc.pending) * 1.1 / 10) * 10);
      const X = function (t) { return m.l + (Math.min(Math.max(t, tMin), tMax) - tMin) / (tMax - tMin) * (W - m.l - m.r); };
      const Y = function (v) { return H - m.b - v / yMax * (H - m.t - m.b); };
      const svg = svgEl('svg', {viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Burn-up', class: 'ambient-burnup'});
      for (let i = 0; i <= 4; i++) {
        const v = yMax / 4 * i;
        svg.appendChild(svgEl('line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'ambient-bu-grid'}));
        svg.appendChild(svgEl('text', {x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end', class: 'ambient-bu-label'}, Math.round(v) + ''));
      }
      const weeks = Math.max(1, Math.round((tMax - tMin) / (7 * DAY_MS)));
      const step = Math.ceil(weeks / 10);
      for (let t = tMin, i = 0; t <= tMax; t += 7 * DAY_MS * step, i++) {
        svg.appendChild(svgEl('text', {x: X(t), y: H - 8, 'text-anchor': 'middle', class: 'ambient-bu-label'}, new Date(t).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit'})));
      }
      const line = function (pts, cls) { return svgEl('polyline', {points: pts.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' '), class: 'ambient-bu-line ' + cls}); };
      svg.appendChild(line([[tMin, d.scope], [tMax, d.scope]], 'ambient-bu-scope'));
      svg.appendChild(svgEl('text', {x: W - m.r, y: Y(d.scope) - 5, 'text-anchor': 'end', class: 'ambient-bu-label'}, 'Scope ' + d.scope + ' SP'));
      if (d.plan) svg.appendChild(line([[d.from, 0], [d.due, d.scope]], 'ambient-bu-plan'));
      if (d.due) {
        svg.appendChild(svgEl('line', {x1: X(d.due), x2: X(d.due), y1: m.t, y2: H - m.b, class: 'ambient-bu-target'}));
        svg.appendChild(svgEl('text', {x: X(d.due) - 4, y: m.t + 10, 'text-anchor': 'end', class: 'ambient-bu-label'}, 'Ziel ' + fmtDate(d.due)));
      }
      d.limits.forEach(function (l, i) {
        if (!l.ts) return;
        svg.appendChild(svgEl('line', {x1: X(l.ts), x2: X(l.ts), y1: m.t, y2: H - m.b, class: l.cls}));
        svg.appendChild(svgEl('text', {x: X(l.ts) - 4, y: H - m.b - 6 - i * 14, 'text-anchor': 'end', class: 'ambient-bu-label'}, l.short + ' leer ' + fmtDate(l.ts)));
      });
      if (d.fc.doneTs) svg.appendChild(line([[d.now, d.fc.done], [d.fc.doneTs, d.scope]], 'ambient-bu-forecast'));
      if (d.fc.pending > 0) { // PO Review: Sprung auf „done + Review“, danach die Prognose von dort
        const top = Math.min(d.scope, d.fc.done + d.fc.pending);
        svg.appendChild(line([[d.now, d.fc.done], [d.now, top]], 'ambient-bu-review'));
        if (d.fc.pendingTs) svg.appendChild(line([[d.now, top], [d.fc.pendingTs, d.scope]], 'ambient-bu-review ambient-bu-review-fc'));
      }
      const actual = d.series.map(function (p) { return [X(p.t), Y(p.sp)]; });
      const curve = smoothPath(actual);
      svg.appendChild(svgEl('path', {d: curve + ' L' + actual[actual.length - 1][0] + ',' + Y(0) + ' L' + actual[0][0] + ',' + Y(0) + ' Z', class: 'ambient-bu-area'}));
      svg.appendChild(svgEl('path', {d: curve, class: 'ambient-bu-line ambient-bu-actual'}));
      const legend = [['ambient-bu-actual', 'Ist'], ['ambient-bu-forecast', 'Prognose'], ['ambient-bu-plan', 'Plan'], ['ambient-bu-review', 'In PO Review'], ['ambient-bu-scope', 'Scope'], ['ambient-bu-target', 'Zieldatum'], ['ambient-bu-budget', 'Budget-Ende'], ['ambient-bu-budget ambient-bu-budget-total', 'Gesamtbudget-Ende']];
      const box = document.createElement('div');
      box.className = 'ambient-bu-wrap';
      box.appendChild(svg);
      const legendEl = document.createElement('div');
      legendEl.className = 'ambient-bu-legend';
      legend.forEach(function (l) {
        const item = document.createElement('span');
        const sw = svgEl('svg', {width: 22, height: 8, viewBox: '0 0 22 8'});
        sw.appendChild(svgEl('line', {x1: 0, x2: 22, y1: 4, y2: 4, class: 'ambient-bu-line ' + l[0]}));
        item.appendChild(sw);
        item.appendChild(document.createTextNode(' ' + l[1]));
        legendEl.appendChild(item);
      });
      box.appendChild(legendEl);
      return box;
    }

    function render() {
      if (activeTab === 'burnup') return renderBurnup();
      if (periodSpan()) renderMonth();
      else renderTotal();
    }

    // Rollen aus der Level-Historie, für die es noch keinen Satz-Eintrag gibt, erscheinen in der Sätze-Tabelle der Einstellungen
    function registerHistoryRoles(roles) {
      const known = {};
      projectSettings.costPeople.forEach(function (p) { known[p.role] = true; });
      projectSettings.costHistoryRoles.forEach(function (r) { known[r] = true; });
      const fresh = roles.filter(function (r) { return !known[r]; });
      if (!fresh.length) return;
      projectSettings.costHistoryRoles = projectSettings.costHistoryRoles.concat(fresh);
      writeProjectConfigEntry(projectSettings.projectKey, {costHistoryRoles: projectSettings.costHistoryRoles});
      document.dispatchEvent(new Event('ambient-cost-people'));
    }

    function showLoading(defs) {
      content.textContent = '';
      const loader = createLoadingSteps(defs);
      content.appendChild(loader.element);
      return loader;
    }

    function showError(reason) {
      content.textContent = '';
      const error = createTextSpan('Fehlgeschlagen: ' + ((reason && reason.message) || 'unbekannt'));
      error.className = 'ambient-fin-error';
      content.appendChild(error);
    }

    // Monate vor dem gewählten, die geladen werden: alle angezeigten plus einer davor, damit auch die älteste Zeile ein Δ hat
    function loadSpan() {
      const n = projectSettings.financeCompare;
      return n === 1 ? 2 : Math.max(n, 1);
    }

    function loadMonthData(sp, loader) {
      const first = loadFirst(sp);
      if (store.monthData && store.monthData.key === windowKey(sp) && Date.now() - store.monthData.at < FINANCE_CACHE_MS) {
        loader.finish('timesheets');
        loader.finish('levels');
        return Promise.resolve();
      }
      loader.progress('timesheets', 0, 0);
      return fetchTimesheetRows(projectSettings, first, sp.last, function (done, pages, total) { loader.progress('timesheets', Math.min(done * 50, total), total); }).then(function (rows) {
        loader.finish('timesheets');
        const paths = rows.map(function (r) { return r.path; }).filter(function (path, i, all) { return path && all.indexOf(path) === i; });
        let done = 0;
        loader.progress('levels', 0, paths.length);
        return Promise.all(paths.map(function (path) {
          return fetchLevelHistory(projectSettings, path).then(function (history) {
            done += 1;
            loader.progress('levels', done, paths.length);
            return [path, history];
          });
        })).then(function (pairs) {
          loader.finish('levels');
          const histories = {};
          pairs.forEach(function (pair) { histories[pair[0]] = pair[1]; });
          store.monthData = {key: windowKey(sp), rows: rows, histories: histories, at: Date.now()};
        });
      });
    }

    function load(force) {
      const sp = periodSpan();
      const wantKey = sp ? windowKey(sp) : null; // Fenster ändert sich mit Zeitraum und Vergleich
      if (!force && store.loaded && Date.now() - store.loaded.at < FINANCE_CACHE_MS && (!sp || (store.monthData && store.monthData.key === wantKey))) return render();
      const loader = showLoading([{id: 'finance', label: 'Finanzdaten aus dem Portal'}].concat(sp
        ? [{id: 'timesheets', label: 'Timesheet-Buchungen'}, {id: 'levels', label: 'Level-Historien der Personen'}] : []));
      loader.progress('finance', 0, 0);
      const finance = !force && store.loaded && Date.now() - store.loaded.at < FINANCE_CACHE_MS ? Promise.resolve(store.loaded.data) : fetchProjectFinance(projectSettings);
      finance.then(function (data) {
        store.loaded = {data: data, at: store.loaded && store.loaded.data === data ? store.loaded.at : Date.now()};
        loader.finish('finance');
        if (sp) {
          if (force) store.monthData = null;
          return loadMonthData(sp, loader).then(function () {
            registerHistoryRoles(monthModel().report.roles);
            return loader.complete().then(render); // Balken erst zu Ende laufen lassen
          });
        }
        return loader.complete().then(afterTotal);
      }).catch(showError);

      function afterTotal() {
        const data = store.loaded.data;
        render(); // sofort zeigen, fehlende Rollen laden danach nach
        const rolesLoader = createLoadingSteps([{id: 'roles', label: 'Rollen der Buchenden aus den Profilen'}]);
        rolesLoader.element.className = 'ambient-fin-note ambient-fin-roles-loader';
        content.insertBefore(rolesLoader.element, content.firstChild);
        return loadMissingPeople(projectSettings, data.hours, function (done, total) {
          if (!total) rolesLoader.element.remove();
          else rolesLoader.progress('roles', done, total);
        }).then(function (added) {
          rolesLoader.element.remove();
          render(); // immer neu zeichnen: die Tabelle zeigt sonst den Stand von vor dem Nachladen (auch wenn Rollen parallel von anderer Stelle kamen)
          if (added) {
            rerenderProgressFromCache();
            document.dispatchEvent(new Event('ambient-cost-people')); // Sätze-Tabelle in den Einstellungen neu aufbauen
          }
        }).catch(showError);
      }
    }

    function setOpen(next, restoreFocus) {
      open = next;
      if (next) {
        const topbar = document.querySelector('header.super-topbar, header[class*="topbar"], .top-bar-fixed');
        panel.style.top = (topbar ? Math.round(topbar.getBoundingClientRect().bottom) + 1 : 49) + 'px';
        if (onOpen) onOpen();
        if (activeTab === 'burnup') renderBurnup();
        else load(false);
      }
      panel.classList.toggle('ambient-open', next);
      button.setAttribute('aria-expanded', String(next));
      if (next) close.focus();
      else if (restoreFocus) button.focus();
    }

    button.addEventListener('click', function () { setOpen(!open, true); });
    const onShowChanged = function () {
      button.hidden = !projectSettings.costShow || !isFeatureOn('financeButton');
      if (button.hidden) setOpen(false, false);
    };
    document.addEventListener('ambient-cost-show', onShowChanged);
    close.addEventListener('click', function () { setOpen(false, true); });
    reload.addEventListener('click', function () {
      Object.keys(timesheetCache).forEach(function (k) { delete timesheetCache[k]; });
      if (activeTab === 'burnup') {
        [columnSpCache, genWindowCache, milestoneDatesCache].forEach(function (c) { Object.keys(c).forEach(function (k) { delete c[k]; }); });
        renderBurnup();
      } else load(true);
    });
    const onDocumentClick = function (event) {
      if (!open || !event.target.isConnected || button.contains(event.target) || panel.contains(event.target)) return;
      setOpen(false, false);
    };
    const onKeydown = function (event) {
      if (event.key === 'Escape' && open) setOpen(false, true);
    };
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onKeydown);
    document.body.appendChild(panel);
    return {
      button: button,
      close: function () { if (open) setOpen(false, false); },
      cleanup: function () {
        document.removeEventListener('click', onDocumentClick);
        document.removeEventListener('keydown', onKeydown);
        document.removeEventListener('ambient-cost-show', onShowChanged);
        panel.remove();
      }
    };
  }

  let toolbarCleanup = null;
  function createToolbar(projectSettings) {
    const existing = document.getElementById('ambient-progress-toolbar');
    if (existing) return existing;
    // Vue kann die alte Toolbar samt Referenz verwerfen: deren Listener und Panel hier immer abräumen
    if (toolbarCleanup) toolbarCleanup();
    toolbarCleanup = null;


    const insertParent = findToolbarTarget() || document.body;
    log('[createToolbar] Toolbar wird eingefügt in: ' + insertParent.tagName + '#' + insertParent.id);

    const bar = document.createElement('div');
    bar.id = 'ambient-progress-toolbar';
    applyStyles(bar, {
      display: 'flex',
      alignItems: 'center',
      gap: '0.25rem', // wie die MR-Links, damit alle Buttons gleich weit auseinander stehen
      padding: '0 0.25rem 0 0.25rem',
      height: '42px',
      marginLeft: 'auto',
      fontSize: '13px',
      color: THEME_FG
    });

    let refreshAgeHighlightSection = null;

    const showToggle = makeSwitch(showEnabled ? t('Aktiv') : t('Pausiert'), showEnabled, function (val) {
      showEnabled = val;
      saveFeature('show', showEnabled);
      log('Anzeigen geändert auf:', showEnabled);
      if (showEnabled) {
        createMrLinksBar();
      } else {
        const existingMrLinks = document.getElementById('js-my-mr-links');
        if (existingMrLinks) existingMrLinks.remove();
      }
      // entfernt alle Injektionen; Scans fügen bei „aus" nichts mehr ein
      scheduleRerender();
      showToggle.ambientLabel.textContent = showEnabled ? t('Aktiv') : t('Pausiert');
      displayTab.refresh();
    }, {compact: true});

    // Alle Injektionen entfernen und neu scannen – Daten kommen aus den Caches, kein Request-Burst
    function rerenderFeatures() {
      document.querySelectorAll(
        '.ambient-progress-badge, .ambient-mr-badge, .ambient-column-age, .ambient-activity, .ambient-column-avg, .ambient-column-sp,' +
        ' .ambient-progress-detail-badge, .ambient-progress-mr-badge, .ambient-ticket-assignee-badge'
      ).forEach(function (el) { el.remove(); });
      hideActivityPopover();
      removeSplitLabels();
      removeEstimateBadges();
      document.querySelectorAll('[data-ambient-progress-processed]').forEach(clearCardInjections);
      document.querySelectorAll(
        '[data-ambient-progress-issue-iid], [data-ambient-progress-mr-issue-iid], [data-ambient-ticket-assignee-iid]'
      ).forEach(function (el) {
        delete el.dataset.ambientProgressIssueIid;
        delete el.dataset.ambientProgressMrIssueIid;
        delete el.dataset.ambientTicketAssigneeIid;
      });
      if (rescanHook) rescanHook(); // derselbe Scan wie bei DOM-Änderungen (inkl. Split-Labels, Schätzungs-Badges)
    }

    const gearButton = document.createElement('button');
    gearButton.type = 'button';
    gearButton.setAttribute('aria-label', 'Progress-Einstellungen');
    gearButton.setAttribute('aria-haspopup', 'dialog');
    gearButton.setAttribute('aria-expanded', 'false');
    gearButton.setAttribute('aria-controls', 'ambient-progress-settings');
    gearButtonElement = gearButton;
    gearButton.setAttribute('title', 'Einstellungen');
    gearButton.className = 'btn gl-button btn-default btn-md btn-default-tertiary btn-icon ambient-header-btn';
    gearButton.appendChild(createHeaderIcon(TOOLBAR_ICON_SVG));
    // roter Punkt: rechts oben = Update verfügbar, links oben = Rate-Limit
    const releaseBadge = createTextSpan('');
    releaseBadge.className = 'ambient-header-dot';
    releaseBadge.setAttribute('aria-hidden', 'true');
    applyStyles(releaseBadge, {right: '4px', display: 'none'});
    gearButton.appendChild(releaseBadge);
    releaseNotificationElements.badge = releaseBadge;

    const rateLimitBadge = createTextSpan('');
    rateLimitBadge.className = 'ambient-header-dot';
    rateLimitBadge.setAttribute('aria-hidden', 'true');
    applyStyles(rateLimitBadge, {left: '4px', display: 'none'});
    gearButton.appendChild(rateLimitBadge);
    rateLimitNotificationElements.badge = rateLimitBadge;

    const dropdown = document.createElement('div');
    dropdown.id = 'ambient-progress-settings';
    dropdown.setAttribute('role', 'dialog');
    dropdown.setAttribute('aria-label', 'Progress-Einstellungen');
    // Seitenpanel wie GitLabs Ticket-Vorschau (Drawer), Stil in #ambient-progress-settings im Stylesheet
    // Kopf (Titel, Hauptschalter, Schließen, Tabs) und Fuß (Datenstand, Neu laden) bleiben beim Scrollen stehen
    const panelHeader = document.createElement('div');
    applyStyles(panelHeader, {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.6rem',
      padding: '0.9rem 1.25rem 0',
      position: 'sticky',
      top: '0',
      zIndex: '2',
      background: THEME_BG,
      borderBottom: SETTINGS_BORDER
    });
    const titleRow = document.createElement('div');
    applyStyles(titleRow, {display: 'flex', alignItems: 'center', gap: '0.75rem'});
    const titleBox = document.createElement('div');
    applyStyles(titleBox, {flex: '1 1 auto', minWidth: '0', display: 'flex', flexDirection: 'column'});
    titleBox.appendChild(createTextSpan(t('Progress-Einstellungen'), {fontSize: '1.05rem', fontWeight: '600'}));
    titleBox.appendChild(createTextSpan('Version ' + SCRIPT_VERSION, {fontSize: '0.78rem', color: SETTINGS_SUBTLE_TEXT}));
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'ambient-btn btn gl-button btn-default btn-default-tertiary btn-icon btn-sm';
    closeButton.title = t('Schließen');
    closeButton.setAttribute('aria-label', t('Schließen'));
    closeButton.innerHTML = '<svg class="gl-button-icon gl-icon s16" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    showToggle.title = 'Blendet alle Anzeigen des Scripts auf einmal aus (gilt für alle Boards)';
    titleRow.appendChild(titleBox);
    titleRow.appendChild(showToggle);
    titleRow.appendChild(closeButton);
    panelHeader.appendChild(titleRow);
    dropdown.appendChild(panelHeader);

    const content = document.createElement('div');
    applyStyles(content, {
      display: 'flex',
      flexDirection: 'column',
      gap: '1.25rem',
      padding: '1.25rem',
      flex: '1 0 auto'
    });
    dropdown.appendChild(content);

    // Update-Hinweis ganz oben, damit er vor „Daten neu laden" (lädt nur Daten) ins Auge fällt
    const releaseNotificationRow = document.createElement('div');
    applyStyles(releaseNotificationRow, {
      display: 'none',
      flexDirection: 'column',
      gap: '0.3rem',
      padding: '0.6rem 0.75rem',
      borderRadius: '6px',
      border: '1px solid #fbbf24',
      background: 'rgba(251, 191, 36, 0.12)',
      fontSize: '0.8rem',
      lineHeight: '1.35',
      maxHeight: '11rem', // lange Neuerungen scrollen, der feste Kopf bleibt kompakt
      overflowY: 'auto'
    });
    const releaseNotificationText = document.createElement('div');
    applyStyles(releaseNotificationText, {fontWeight: '700'});
    const releaseNotificationSteps = document.createElement('div');
    releaseNotificationSteps.textContent =
      'So updatest du: Tampermonkey-Icon → Dashboard → Script anhaken → „Aktualisieren“ (oder Tab „Installierte Userscripts“ → Updates suchen), danach diese Seite neu laden.';
    const releaseNotificationNotes = document.createElement('div');
    applyStyles(releaseNotificationNotes, {whiteSpace: 'pre-line', opacity: '0.8', fontSize: '0.75rem'});
    releaseNotificationRow.appendChild(releaseNotificationText);
    releaseNotificationRow.appendChild(releaseNotificationSteps);
    releaseNotificationRow.appendChild(releaseNotificationNotes);
    releaseNotificationElements.messageRow = releaseNotificationRow;
    releaseNotificationElements.messageText = releaseNotificationText;
    releaseNotificationElements.messageNotes = releaseNotificationNotes;
    panelHeader.appendChild(releaseNotificationRow); // über den Tabs; Tabs folgen unten

    const rateLimitNotificationRow = document.createElement('div');
    applyStyles(rateLimitNotificationRow, CARD_STYLES);
    applyStyles(rateLimitNotificationRow, {display: 'none', gap: '0.25rem', padding: '0.7rem 0.9rem'});

    const rateLimitNotificationText = document.createElement('div');
    applyStyles(rateLimitNotificationText, {
      fontSize: '0.78rem',
      lineHeight: '1.35',
      opacity: '0.9',
      color: THEME_FG
    });

    rateLimitNotificationRow.appendChild(rateLimitNotificationText);
    rateLimitNotificationElements.messageRow = rateLimitNotificationRow;
    rateLimitNotificationElements.messageText = rateLimitNotificationText;
    content.appendChild(rateLimitNotificationRow);
    updateRateLimitWarningUI(getCachedRateLimitWarning());

    // Tabs (WAI-ARIA-Tabs: Pfeiltasten wechseln, nur der aktive Tab ist in der Tab-Reihenfolge)
    const tabDefs = [['anzeige', t('Anzeige')], ['board', t('Dieses Board')], ['erweitert', t('Global')],
      ['labor', t('Experimente')]];
    const tabList = document.createElement('div');
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', 'Bereiche');
    applyStyles(tabList, {display: 'flex', gap: '0.25rem', overflowX: 'auto'});
    const tabButtons = {};
    const tabBadges = {};
    tabDefs.forEach(function (def) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ambient-tab';
      button.id = 'ambient-tab-' + def[0];
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', 'ambient-tabpanel-' + def[0]);
      button.appendChild(createTextSpan(def[1]));
      const badge = createTextSpan('');
      badge.className = 'ambient-tab-badge';
      button.appendChild(badge);
      button.addEventListener('click', function () {
        selectTab(def[0]);
      });
      tabButtons[def[0]] = button;
      tabBadges[def[0]] = badge;
      tabList.appendChild(button);
    });
    tabList.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const keys = tabDefs.map(function (def) { return def[0]; });
      const step = event.key === 'ArrowRight' ? 1 : keys.length - 1;
      const next = keys[(keys.indexOf(activeSettingsTab) + step) % keys.length];
      selectTab(next);
      tabButtons[next].focus();
      event.preventDefault();
    });
    panelHeader.appendChild(tabList);

    function setTabBadge(key, text, warning) {
      const badge = tabBadges[key];
      if (!badge) return;
      badge.textContent = text;
      badge.classList.toggle('ambient-tab-badge-warning', Boolean(warning));
    }

    // Das Board erst nach dem nächsten Paint neu aufbauen: der Schalter springt sofort um, schnelle Klicks werden
    // gebündelt. Synchron blockierte das Neu-Rendern aller Karten den Klick spürbar.
    let rerenderTimer = null;

    // Reine Geld-Schalter bauen nichts neu auf: Pille/Marker/Tooltip kommen aus dem Fortschritts-Cache, Header und Chip aktualisieren sich selbst
    function scheduleRerender(key) {
      clearTimeout(rerenderTimer);
      rerenderTimer = setTimeout(function () {
        if (key === 'costPill' || key === 'costMarker' || key === 'costTooltip') {
          rerenderProgressFromCache();
          return;
        }
        if (key === 'columnCost' || key === 'milestoneCost' || key === 'financeButton') {
          scheduleMilestoneChipRefresh();
          document.dispatchEvent(new Event('ambient-cost-show'));
          return;
        }
        rerenderFeatures();
        if (refreshAgeHighlightSection) refreshAgeHighlightSection();
        scheduleMilestoneChipRefresh(); // Kosten in Header und Chip hängen an Anzeige-Schaltern
        document.dispatchEvent(new Event('ambient-cost-show')); // Finanz-Button ein-/ausblenden
      }, 120);
    }

    const onFeatureChanged = scheduleRerender;

    const displayTab = createDisplayTab(onFeatureChanged, function () {
      const input = showToggle.querySelector('input');
      input.checked = true;
      input.dispatchEvent(new Event('change')); // speichert und aktualisiert Schalter, Label und Tab
    }, projectSettings);
    const tabPanels = {anzeige: displayTab.element};
    // Vorschau unter den Tabs im festen Kopf: bleibt sichtbar, die Schalter scrollen darunter durch
    const pinnedPreview = document.createElement('div');
    applyStyles(pinnedPreview, {padding: '0.75rem 0 0.9rem'});
    pinnedPreview.appendChild(displayTab.pinned);
    panelHeader.appendChild(pinnedPreview);
    const boardTab = createBoardTab(projectSettings, scheduleAutosave, function (configured) {
      setTabBadge('board', configured ? '' : '!', true);
    });
    refreshAgeHighlightSection = boardTab.refreshAgeHighlight;
    tabPanels.board = boardTab.element;
    tabPanels.erweitert = createAdvancedTab(projectSettings);
    tabPanels.labor = createExperimentsTab(projectSettings, function (count) {
      setTabBadge('labor', count ? String(count) : '', false);
    });
    Object.keys(tabPanels).forEach(function (key) {
      tabPanels[key].id = 'ambient-tabpanel-' + key;
      tabPanels[key].setAttribute('role', 'tabpanel');
      tabPanels[key].setAttribute('aria-labelledby', 'ambient-tab-' + key);
      content.appendChild(tabPanels[key]);
    });

    function selectTab(key) {
      const keys = tabDefs.map(function (def) { return def[0]; });
      const previous = activeSettingsTab;
      activeSettingsTab = key;
      Object.keys(tabButtons).forEach(function (k) {
        const selected = k === key;
        tabButtons[k].setAttribute('aria-selected', String(selected));
        tabButtons[k].tabIndex = selected ? 0 : -1;
        tabPanels[k].style.display = selected ? 'flex' : 'none';
      });
      pinnedPreview.style.display = key === 'anzeige' ? 'block' : 'none';
      if (key === 'anzeige' && previous && previous !== key) displayTab.refresh(); // Board-Overrides neu zählen
      if (previous && previous !== key) {
        const direction = keys.indexOf(key) > keys.indexOf(previous) ? 1 : -1;
        animateTabIn(tabPanels[key], direction);
        if (key === 'anzeige') animateTabIn(pinnedPreview, direction);
      }
    }

    // Ein noch nicht eingerichtetes Board öffnet direkt auf „Dieses Board"
    const boardConfigured = Boolean(projectSettings.projectId && projectSettings.portalBaseUrl);
    selectTab(boardConfigured ? (activeSettingsTab || 'anzeige') : 'board');

    const panelFooter = document.createElement('div');
    applyStyles(panelFooter, {
      display: 'flex',
      alignItems: 'center',
      gap: '0.75rem',
      padding: '0.7rem 1.25rem',
      position: 'sticky',
      bottom: '0',
      zIndex: '2',
      background: THEME_BG,
      borderTop: SETTINGS_BORDER
    });
    const timestampLabel = document.createElement('div');
    applyStyles(timestampLabel, {flex: '1 1 auto', fontSize: '0.8rem', color: SETTINGS_SUBTLE_TEXT});
    lastRefreshLabelElement = timestampLabel;
    updateLastRefreshLabel();
    panelFooter.appendChild(timestampLabel);
    const refreshButton = document.createElement('button');
    refreshButton.type = 'button';
    refreshButton.textContent = '↻ ' + t('Daten neu laden');
    refreshButton.title = 'Cache leeren und Portal-Daten neu laden';
    refreshButton.className = 'ambient-btn btn gl-button btn-default btn-sm';
    refreshButton.addEventListener('click', function () {
      softRefresh(projectSettings);
    });
    manualRefreshButtonElement = refreshButton;
    panelFooter.appendChild(refreshButton);
    dropdown.appendChild(panelFooter);

    // Änderungen werden entprellt sofort übernommen; geänderte Felder leuchten kurz grün
    let autosaveTimer = null;

    // Fehler am Feld anzeigen (aria-invalid + Status mit role="alert"); kein Fokusklau beim Tippen
    function fail(input, statusElement, message) {
      if (statusElement) statusElement.textContent = message;
      [projectIdInputElement, portalUrlInputElement, extraIdsInputElement].forEach(function (el) {
        el.removeAttribute('aria-invalid');
      });
      input.setAttribute('aria-invalid', 'true');
    }

    function commitProjectConfig() {
      if (!projectIdInputElement || !portalUrlInputElement || !extraIdsInputElement) {
        return;
      }
      const projectAttempt = projectIdInputElement.value.trim();
      const portalRaw = portalUrlInputElement.value.trim();
      const extraIds = parseExtraProjectIds(extraIdsInputElement.value);
      const actionsAttempt = ticketActionsInputElement ? ticketActionsInputElement.value.trim() : '';

      // Unvollständige/ungültige Eingaben werden nicht gespeichert (Hinweis am Feld, solange man tippt)
      if (!projectAttempt) {
        return fail(projectIdInputElement, projectStatusElement, 'Bitte gib eine Projekt-ID ein.');
      }
      if (!/^\d+$/.test(projectAttempt)) {
        return fail(projectIdInputElement, projectStatusElement, 'Projekt-ID darf nur Zahlen enthalten.');
      }
      if (!portalRaw) {
        return fail(portalUrlInputElement, portalStatusElement, 'Bitte gib eine Portal-Base URL ein.');
      }
      const portalAttempt = normalizePortalBaseUrl(portalRaw);
      if (!portalAttempt) {
        return fail(
          portalUrlInputElement,
          portalStatusElement,
          'Ungültige URL: nur https:// ohne Benutzername/Passwort erlaubt.'
        );
      }
      if (!extraIds.every(isNumericId)) {
        return fail(extraIdsInputElement, extraIdsStatusElement, 'Nur Zahlen, durch Komma getrennt.');
      }
      if (extraIds.length > 3) {
        return fail(extraIdsInputElement, extraIdsStatusElement, 'Höchstens 3 weitere Projekt-IDs.');
      }

      const entry = {};
      const changedFields = [];
      if (projectAttempt !== projectSettings.projectId) {
        entry.projectId = projectAttempt;
        changedFields.push(projectIdInputElement);
      }
      if (portalAttempt !== projectSettings.portalBaseUrl) {
        entry.portalBaseUrl = portalAttempt;
        changedFields.push(portalUrlInputElement);
      }
      if (extraIds.join(', ') !== projectSettings.extraProjectIds) {
        entry.extraProjectIds = extraIds.join(', ');
        changedFields.push(extraIdsInputElement);
      }
      if (actionsAttempt !== (projectSettings.ticketActions || '').trim()) {
        entry.ticketActions = actionsAttempt;
        changedFields.push(ticketActionsInputElement);
      }
      if (!changedFields.length) return;

      writeProjectConfigEntry(projectSettings.projectKey, entry);
      if (entry.projectId) projectSettings.projectId = entry.projectId;
      if (entry.portalBaseUrl) projectSettings.portalBaseUrl = entry.portalBaseUrl;
      if (entry.extraProjectIds !== undefined) projectSettings.extraProjectIds = entry.extraProjectIds;
      if (entry.ticketActions !== undefined) projectSettings.ticketActions = entry.ticketActions;
      boardTab.updateStatus();
      [projectStatusElement, portalStatusElement, extraIdsStatusElement].forEach(function (el) {
        if (el) el.textContent = '';
      });
      [projectIdInputElement, portalUrlInputElement, extraIdsInputElement].forEach(function (el) {
        el.removeAttribute('aria-invalid');
      });
      changedFields.forEach(function (el) {
        if (el) flashSaved(el);
      });
      // Portal-relevante Änderungen: Cache leeren und neu laden (ohne Seiten-Reload)
      if (entry.projectId || entry.portalBaseUrl || entry.extraProjectIds !== undefined) {
        clearProgressCache();
        clearProjectRequestBlock(projectSettings.projectKey);
        softRefresh(projectSettings);
      }
    }

    function scheduleAutosave() {
      clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(commitProjectConfig, 700);
    }

    document.body.appendChild(dropdown);
    const finance = createFinanceDrawer(projectSettings, function () { setDropdownOpen(false, false); });
    bar.appendChild(finance.button); // Reihenfolge: MR-Links, Finanzen, Einstellungen
    bar.appendChild(gearButton);

    let dropdownLocked = false;

    function updateDropdownVisibility() {
      dropdown.classList.toggle('ambient-open', dropdownLocked);
      gearButton.setAttribute('aria-expanded', String(dropdownLocked));
    }

    function setDropdownOpen(open, restoreFocus) {
      dropdownLocked = open;
      if (open) {
        // unter der GitLab-Top-Bar andocken
        const topbar = document.querySelector('header.super-topbar, header[class*="topbar"], .top-bar-fixed');
        dropdown.style.top = (topbar ? Math.round(topbar.getBoundingClientRect().bottom) + 1 : 49) + 'px';
      }
      if (open && refreshAgeHighlightSection) refreshAgeHighlightSection();
      if (open) displayTab.refreshPreview();
      updateDropdownVisibility();
      if (!open) setTimeout(function () { if (!dropdownLocked) resetSections(); }, 300); // nach dem Wegfahren des Panels, damit nichts sichtbar zuklappt
      if (open) {
        const firstFocusable = dropdown.querySelector('input, button, summary, textarea');
        if (firstFocusable) firstFocusable.focus();
      } else if (restoreFocus) {
        gearButton.focus();
      }
    }

    gearButton.addEventListener('click', function () {
      finance.close();
      setDropdownOpen(!dropdownLocked, true);
    });
    closeButton.addEventListener('click', function () {
      setDropdownOpen(false, true);
    });

    const onDocumentClick = function (event) {
      // Ziel schon aus dem DOM entfernt (Panel baut Listen bei Klick neu auf, z. B. „Entfernen“): war ein Klick im Panel
      if (!dropdownLocked || !event.target.isConnected || gearButton.contains(event.target) || dropdown.contains(event.target)) {
        return;
      }
      setDropdownOpen(false, false);
    };
    const onDocumentKeydown = function (event) {
      if (event.key === 'Escape' && dropdownLocked) {
        setDropdownOpen(false, true);
      }
    };
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onDocumentKeydown);
    // beim Neuaufbau (Theme-Wechsel) Listener wieder entfernen
    toolbarCleanup = function () {
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onDocumentKeydown);
      finance.cleanup();
      dropdown.remove();
    };

    updateReleaseNotificationUI(getCachedReleaseInfo());
    updateGearLabel();
    insertParent.appendChild(bar);
    refreshPortalBaseWarning(projectSettings);
    return bar;
  }

  // erster vorhandener Platz für die Toolbar (Breadcrumb-Zeile, sonst Top-Bar)
  function findToolbarTarget() {
    for (const sel of TOOLBAR_TARGET_SELECTORS) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function repositionToolbarIfNeeded() {
    const bar = document.getElementById('ambient-progress-toolbar');
    const target = bar && findToolbarTarget();
    if (target && bar.parentNode !== target) {
      log('[reposition] Verschiebe Toolbar → ' + target.tagName + '#' + target.id);
      target.appendChild(bar);
    }
  }

  function getCurrentProjectPath() {
    const marker = '/-/';
    const idx = window.location.pathname.indexOf(marker);
    if (idx === -1) return null;
    const projectPath = window.location.pathname.slice(0, idx).replace(/^\/+|\/+$/g, '');
    if (!projectPath) return null;
    return projectPath;
  }

  function buildMrLinksBar(projectPath) {
    const linksBar = document.createElement('div');
    linksBar.id = 'js-my-mr-links';
    applyStyles(linksBar, {
      display: 'flex',
      alignItems: 'center',
      gap: '0.25rem',
      padding: '0 0 0 0.25rem' // rechts kein Padding: Abstand zur Toolbar kommt nur von deren gap
    });

    function makeMrIconLink(queryParam, badgeLabel, badgeColor, tooltip) {
      const link = document.createElement('a');
      const baseHref = '/' + projectPath + '/-/merge_requests/?sort=merged_at_desc&state=opened';
      link.href = baseHref; // bis der eingeloggte User geladen ist: ungefilterte Liste
      getCurrentUser().then(function (user) {
        link.href = baseHref + '&' + queryParam + '=' + encodeURIComponent(user.username);
      }).catch(function (err) {
        warn('MR-Link: aktueller User nicht ladbar', err);
      });
      link.title = tooltip;
      link.setAttribute('aria-label', tooltip);
      link.className = 'btn gl-button btn-default btn-md btn-default-tertiary btn-icon ambient-header-btn ambient-mr-link';
      link.appendChild(createHeaderIcon(mergeRequestIconSvg()));

      const badge = document.createElement('span');
      badge.textContent = badgeLabel;
      badge.setAttribute('aria-hidden', 'true');
      badge.className = 'ambient-mr-link-badge';
      badge.style.background = badgeColor;
      link.appendChild(badge);

      return link;
    }

    linksBar.appendChild(makeMrIconLink('reviewer_username', 'R', '#3b82f6', 'MRs, bei denen ich Reviewer bin'));
    linksBar.appendChild(makeMrIconLink('assignee_username', 'A', '#10b981', 'Meine MRs'));
    return linksBar;
  }

  function insertMrLinksBar(wrapper, linksBar) {
    const toolbar = document.getElementById('ambient-progress-toolbar');
    if (toolbar && toolbar.parentNode === wrapper) {
      wrapper.insertBefore(linksBar, toolbar);
    } else {
      wrapper.appendChild(linksBar);
    }
  }

  function createMrLinksBar() {
    if (!mrLinksEnabled || !showEnabled) {
      log('[createMrLinksBar] MR-Buttons deaktiviert – abbruch');
      return;
    }

    const projectPath = getCurrentProjectPath();
    if (!projectPath) {
      log('[createMrLinksBar] Kein Projekt-Pfad in der URL – MR-Links werden nicht angezeigt');
      return;
    }

    const wrapper = document.querySelector(SEL.breadcrumbsWrapper);
    if (!wrapper) {
      log('[createMrLinksBar] #js-vue-page-breadcrumbs-wrapper nicht gefunden – abbruch');
      return;
    }

    const existing = document.getElementById('js-my-mr-links');
    if (existing) {
      insertMrLinksBar(wrapper, existing);
      return;
    }

    const linksBar = buildMrLinksBar(projectPath);
    insertMrLinksBar(wrapper, linksBar);
  }

  function repositionMrLinksIfNeeded() {
    const linksBar = document.getElementById('js-my-mr-links');
    if (!mrLinksEnabled || !showEnabled) {
      if (linksBar) linksBar.remove();
      return;
    }
    const wrapper = document.getElementById('js-vue-page-breadcrumbs-wrapper');
    if (!linksBar || !wrapper) {
      createMrLinksBar();
      return;
    }
    const toolbar = document.getElementById('ambient-progress-toolbar');
    const needsMove = linksBar.parentNode !== wrapper ||
      (toolbar && toolbar.parentNode === wrapper && linksBar.nextSibling !== toolbar);
    if (needsMove) {
      insertMrLinksBar(wrapper, linksBar);
    }
  }

  // Einstellungs-Panel: Farben aus GitLabs Theme-Variablen, damit Hell und Dunkel ohne eigene Paletten passen
  const SETTINGS_ACCENT = '#1f75cb';
  const SETTINGS_BORDER = '1px solid var(--gl-border-color-default, #4c4b51)';
  const SETTINGS_SUBTLE_TEXT = 'var(--gl-text-color-subtle, rgba(128, 128, 128, 0.95))';
  const SETTINGS_DANGER = 'var(--gl-text-color-danger, #dd2b0e)';
  const SETTINGS_SUCCESS = 'var(--gl-text-color-success, #108548)';
  const SETTINGS_STRONG_BACKGROUND = 'var(--gl-background-color-strong, rgba(128, 128, 128, 0.14))';

  const SETTINGS_SUBHEADING_STYLES = {
    margin: '0',
    padding: '0 0.25rem',
    fontSize: '0.8rem',
    fontWeight: '600',
    color: SETTINGS_SUBTLE_TEXT
  };

  // Beschriftung über Formularfeldern
  const FIELD_LABEL_STYLES = {fontSize: '0.85rem', fontWeight: '600'};
  const FIELD_HINT_STYLES = {fontSize: '0.8rem', color: SETTINGS_SUBTLE_TEXT, lineHeight: '1.4'};
  const CHIP_STYLES = {
    fontSize: '0.7rem',
    fontWeight: '500',
    padding: '0 0.45rem',
    borderRadius: '999px',
    border: SETTINGS_BORDER,
    color: SETTINGS_SUBTLE_TEXT,
    whiteSpace: 'nowrap'
  };
  const TAB_PANEL_STYLES = {display: 'flex', flexDirection: 'column', gap: '1.25rem'};
  // Geschlossenes Panel: ganz rechts aus dem Bild, samt Schatten

  // Neuer Reiter gleitet kurz aus der Richtung ein, in die gewechselt wurde (1 = nach rechts, -1 = nach links)
  function animateTabIn(el, direction) {
    if (!el.animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    el.animate([
      {opacity: 0, transform: 'translateX(' + (direction * 24) + 'px)'},
      {opacity: 1, transform: 'translateX(0)'}
    ], {duration: 200, easing: 'ease-out'});
  }

  const CARD_STYLES = {
    display: 'flex',
    flexDirection: 'column',
    border: SETTINGS_BORDER,
    borderRadius: '10px',
    background: 'var(--gl-background-color-subtle, rgba(128, 128, 128, 0.07))'
  };

  // Gruppe: Überschrift (+ Zusatz rechts) über einer Karte, deren Zeilen per Stylesheet Trennlinien bekommen
  // fold: {key, open} macht die Gruppe einklappbar (beim Schließen des Menüs zurück auf Standard)
  const sectionResets = []; // setzen aufgeklappte Karten und Gruppen beim Schließen des Menüs zurück
  function resetSections() {
    sectionResets.forEach(function (reset) { reset(); });
  }

  function createSettingsGroup(title, aside, fold) {
    if (fold) { // einklappbar: dieselbe Karte wie unter „Dieses Board“, die Liste sitzt randlos darin
      const card = createPanelCard(title, undefined, Boolean(fold.open));
      const list = document.createElement('div');
      list.className = 'ambient-setting-list';
      applyStyles(list, {margin: '0 -1.1rem -1rem', overflow: 'hidden'});
      const asideElement = createTextSpan(aside || '', {fontSize: '0.78rem', color: SETTINGS_SUBTLE_TEXT, marginLeft: 'auto', paddingRight: '0.25rem'});
      card.head.appendChild(asideElement);
      card.element.appendChild(list);
      return {element: card.element, list: list, heading: card.head.querySelector('.ambient-panel-toggle'), aside: asideElement};
    }
    const group = document.createElement('section');
    applyStyles(group, {display: 'flex', flexDirection: 'column', gap: '0.5rem'});
    const head = document.createElement('div');
    applyStyles(head, {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem'});
    const heading = document.createElement('h3');
    heading.textContent = title;
    applyStyles(heading, SETTINGS_SUBHEADING_STYLES);
    const asideElement = createTextSpan(aside || '', {fontSize: '0.78rem', color: SETTINGS_SUBTLE_TEXT});
    head.appendChild(heading);
    head.appendChild(asideElement);
    const list = document.createElement('div');
    list.className = 'ambient-setting-list';
    applyStyles(list, CARD_STYLES);
    applyStyles(list, {overflow: 'hidden'});
    group.appendChild(head);
    group.appendChild(list);
    return {element: group, list: list, heading: heading, aside: asideElement};
  }

  // Karte mit Titel (rechts Platz für einen Status) und optionalem Erklärtext
  // Einklappbare Karte: Kopf mit Pfeil bleibt, der Rest (alles, was Aufrufer anhängen) klappt weg; beim Schließen des Menüs wieder Standard
  function createPanelCard(title, text, defaultOpen) {
    const card = document.createElement('section');
    applyStyles(card, CARD_STYLES);
    applyStyles(card, {padding: '1rem 1.1rem', gap: '0'});
    card.className = 'ambient-panel-card';
    // Inhalt wandert in einen Körper (grid 0fr↔1fr animiert die Höhe); Aufrufer hängen weiter an card.appendChild an
    const body = document.createElement('div');
    body.className = 'ambient-panel-body';
    const inner = document.createElement('div');
    inner.className = 'ambient-panel-inner';
    body.appendChild(inner);
    const head = document.createElement('div');
    head.className = 'ambient-panel-head';
    applyStyles(head, {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem'});
    const heading = document.createElement('h3');
    applyStyles(heading, {margin: '0', fontSize: '0.95rem', fontWeight: '600'});
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'ambient-panel-toggle';
    const chevron = createTextSpan('');
    chevron.className = 'ambient-panel-chevron';
    toggle.appendChild(chevron);
    toggle.appendChild(document.createTextNode(title));
    heading.appendChild(toggle);
    head.appendChild(heading);
    card.appendChild(head);
    card.appendChild(body);
    card.appendChild = function (node) { return inner.appendChild(node); };
    if (text) inner.appendChild(createTextSpan(text, FIELD_HINT_STYLES));

    function setOpen(open) {
      card.toggleAttribute('data-collapsed', !open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    setOpen(Boolean(defaultOpen));
    sectionResets.push(function () { setOpen(Boolean(defaultOpen)); }); // Menü zu → alles zurück auf Standard
    card.addEventListener('click', function (event) {
      // Kopfzeile klickbar, zugeklappt die ganze Karte (Polster inklusive), außer Bedienelemente darin (Badge/Link/Input)
      if (!head.contains(event.target) && !card.hasAttribute('data-collapsed')) return;
      if (event.target.closest('input,select,textarea,a,label') || (event.target.closest('button') && event.target.closest('button') !== toggle)) return;
      const open = card.hasAttribute('data-collapsed');
      card.setAttribute('data-animating', ''); // Inhalt beschneiden, solange die Höhe animiert (sonst bleibt er für negative Ränder sichtbar)
      clearTimeout(card._ambientAnimTimer);
      card._ambientAnimTimer = setTimeout(function () { card.removeAttribute('data-animating'); }, 260);
      setOpen(open);
    });
    return {element: card, head: head};
  }

  // Mehrere Karten zu einer thematischen Gruppe: Inhalt wandert unter Zwischenüberschriften in eine Karte (Handler bleiben erhalten)
  function mergePanelCards(title, cards) {
    const group = createPanelCard(title);
    cards.forEach(function (el) {
      const sub = document.createElement('div');
      sub.className = 'ambient-subsection';
      const heading = document.createElement('h4');
      heading.textContent = el.querySelector('.ambient-panel-toggle').textContent;
      sub.appendChild(heading);
      const inner = el.querySelector('.ambient-panel-inner');
      while (inner.firstChild) sub.appendChild(inner.firstChild);
      group.element.appendChild(sub);
    });
    return group.element;
  }

  // Label (+ Chip) und Beschreibung einer Zeile
  function createRowText(label, desc, where) {
    const text = document.createElement('span');
    applyStyles(text, {flex: '1 1 auto', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '0.1rem'});
    const title = document.createElement('span');
    applyStyles(title, {display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '500'});
    title.appendChild(createTextSpan(label));
    if (where) title.appendChild(createTextSpan(where, CHIP_STYLES));
    text.appendChild(title);
    if (desc) text.appendChild(createTextSpan(desc, FIELD_HINT_STYLES));
    return text;
  }

  // Zeile mit Text links und Button rechts (Diagnose, Gefahrenzone)
  function createActionRow(label, desc, buttonText, onClick, danger) {
    const row = document.createElement('div');
    row.className = 'ambient-setting-row';
    row.appendChild(createRowText(label, desc));
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = buttonText;
    button.className = 'ambient-btn btn gl-button btn-sm ' + (danger ? 'btn-danger btn-danger-secondary' : 'btn-default');
    applyStyles(button, {flex: '0 0 auto', minWidth: '92px'});
    button.addEventListener('click', onClick);
    row.appendChild(button);
    return row;
  }

  function setSettingDisabled(elem, disabled) {
    applyStyles(elem, {opacity: disabled ? '0.45' : '1', pointerEvents: disabled ? 'none' : ''});
    const input = elem.querySelector('input');
    if (input) input.disabled = disabled;
  }

  // Pro Unterreiter (view) des Anzeige-Tabs: [Schlüssel, Label, Beschreibung]. Unter-Features (FEATURE_PARENTS) stehen direkt hinter
  // ihrem Eltern-Feature und werden eingerückt.
  const FEATURE_MENU = [
    {view: 'board', title: 'Fortschrittsbalken', items: [
      ['progress', 'Fortschrittsbalken', 'Gebuchte vs. geschätzte Stunden aus dem Portal'],
      ['portalButtons', 'Portal- & Timesheet-Buttons', 'Direkt zum Ticket im Portal oder zur Buchung']
    ]},
    {view: 'board', title: 'Schätzung', items: [
      ['estimateBadge', 'Schätzung als Badge', '„(3 SP)“ oder „(Timebox: 4h)“ aus dem Titel wird ein Badge, auch in Ticket und MR'],
      ['estimateStripTitle', 'Schätzung aus dem Titel nehmen', 'Aus: „(3 SP)“ bleibt zusätzlich im Titel stehen, z. B. für Scripte, die SP aus dem Titel zählen']
    ]},
    {view: 'board', title: 'Merge Requests', items: [
      ['mrBadge', 'MR-Badge', 'Verknüpfte Merge Requests mit Status'],
      ['mrAvatars', 'Assignee- & Reviewer-Avatare', 'Wer am MR arbeitet und wer reviewt']
    ]},
    {view: 'board', title: 'Labels & Aktionen', items: [
      ['splitLabels', 'Geteilte Scoped Labels', 'workflow::Review zweifarbig darstellen, auch in Ticket und MR'],
      ['onHold', 'On-Hold-Tickets ausgrauen', 'Tickets mit On-Hold-Label erscheinen blasser, weil sie warten (Labels im Tab „Dieses Board“)'],
      ['cardActions', 'Ticket-Aktionen-Menü', '⋮ im Karten-Footer mit deinen Ticket-Aktionen (Tab „Dieses Board“)']
    ]},
    {view: 'board', title: 'Zeit & Aktivität', items: [
      ['columnAge', 'Uhr im Karten-Footer', 'Wie lange das Ticket schon in der Spalte liegt'],
      ['lastActivity', 'Aktivitäts-Chip im Karten-Footer', 'Wann zuletzt am Ticket oder MR etwas passiert ist; Hover zeigt den Verlauf']
    ]},
    {view: 'board', title: 'Kosten & Marge', items: [
      ['costPill', 'Kosten-Pille neben dem Balken', 'Kosten, Marge, Zeitlimit oder Kontingent/Rest (braucht „Kosten anzeigen“ im Tab „Dieses Board“)'],
      ['costMarker', 'Break-even-Marker im Balken', 'Strich für den Break-even, Verlust-Färbung und Limit-Füllung im Balken'],
      ['costTooltip', 'Kosten im Balken-Tooltip', 'Kosten, Erlös, Marge und Zeitlimit beim Hovern über den Balken']
    ]},
    {view: 'column', title: 'Spalten-Header', items: [
      ['columnSp', 'SP-Summe', 'Alle Tickets der Spalte (auch nicht geladene), berücksichtigt die Board-Filter'],
      ['columnCost', 'Kosten hinter der SP-Summe', 'Echte Kosten / SP × Verkaufspreis (braucht „Kosten anzeigen“ im Tab „Dieses Board“)'],
      ['columnAvg', 'Median der Liegezeit', 'Typische Liegezeit der Spalte (braucht die Uhr im Karten-Footer)']
    ]},
    {view: 'ticket', title: 'Ticket-Seitenleiste', items: [
      ['issueDetail', 'Fortschrittsbalken', 'Portal-Balken in der Ticket-Ansicht und im Board-Drawer'],
      ['issuePortalButtons', 'Portal- & Timesheet-Buttons', 'Links und rechts neben dem Balken'],
      ['issueActions', 'Ticket-Aktionen', 'Dropdown mit deinen Ticket-Aktionen (Tab „Dieses Board“)']
    ]},
    {view: 'mr', title: 'Merge-Request-Seitenleiste', items: [
      ['mrPageProgress', 'Fortschrittsbalken', 'Portal-Balken des verknüpften Tickets'],
      ['mrPortalButtons', 'Portal- & Timesheet-Buttons', 'Links und rechts neben dem Balken'],
      ['mrActions', 'Ticket-Aktionen', 'Buttons mit deinen Ticket-Aktionen (Tab „Dieses Board“)'],
      ['mrAssigneeButtons', 'Ticket-Assignee-Buttons', 'Ticket per Klick an MR-Assignee, -Author oder -Reviewer geben']
    ]},
    {view: 'topbar', title: 'Breadcrumb-Zeile', items: [
      ['mrLinks', 'MR-Schnellzugriff', 'Buttons zu deinen offenen MRs neben dem Zahnrad'],
      ['milestoneSp', 'SP im Board vs. verkauft', 'Chip hinter den Breadcrumbs, Werte im Tab „Dieses Board“'],
      ['milestoneCost', 'Kosten im Meilenstein-Chip', 'Drittes Segment im Chip: Marge oder Kosten / Erlös'],
      ['financeButton', 'Finanz-Dashboard-Button', 'Euro-Button neben dem Zahnrad (braucht „Kosten anzeigen“ im Tab „Dieses Board“)']
    ]}
  ];

  /******************************************************************
   * Diagnose- und Daten-Werkzeuge (Einstellungen → Tab Erweitert)
   ******************************************************************/

  // Selektoren, die auf der aktuellen Ansicht Treffer liefern sollten
  function getRelevantSelectorKeys() {
    if (isMergeRequestPage()) return ['mrTitle', 'mrAssigneeBlock', 'breadcrumbsWrapper'];
    const keys = ['breadcrumbsWrapper'];
    if (isBoardView()) {
      keys.push('boardsApp', 'boardList', 'boardCard', 'boardListHeader', 'boardListButtons',
        'listTitle', 'cardNumber', 'cardFooter', 'cardBody', 'cardTitleLink');
    }
    if (shouldAttemptIssueDetailInjection()) keys.push('detailWrapper');
    return keys;
  }

  function collectSelectorReport() {
    return getRelevantSelectorKeys().map(function (key) {
      let count = 0;
      try {
        count = document.querySelectorAll(SEL[key]).length;
      } catch (e) {
        count = 0;
      }
      return {key: key, selector: SEL[key], count: count};
    });
  }

  function runSelectorSelftest() {
    const report = collectSelectorReport();
    const missing = report.filter(function (r) { return r.count === 0; });
    console.log(LOG_PREFIX, 'Selektor-Selbsttest', report);
    showToast({
      text: missing.length
        ? 'Selbsttest: ohne Treffer → ' + missing.map(function (r) { return r.key; }).join(', ') +
        ' (Details in der Konsole)'
        : 'Selbsttest: alle ' + report.length + ' Selektoren gefunden.',
      variant: missing.length ? 'warning' : 'success'
    });
  }

  // Ohne Portal-URL, Zugangsdaten oder Ticketdaten – nur das, was für einen Fehlerbericht nötig ist
  function buildDebugInfo() {
    const lines = [
      'Script-Version: ' + SCRIPT_VERSION +
      (typeof GM_info !== 'undefined' && GM_info.script ? ' (Tampermonkey: ' + GM_info.script.version + ')' : ''),
      'Ansicht: ' + (isMergeRequestPage() ? 'Merge Request' : isBoardView() ? 'Board' : isIssueDetailView() ? 'Issue' : 'andere'),
      'Browser: ' + navigator.userAgent,
      'Features: ' + JSON.stringify(features),
      'Selektoren:'
    ];
    collectSelectorReport().forEach(function (r) {
      lines.push('  ' + r.key + ': ' + r.count);
    });
    return lines.join('\n');
  }

  function copyToClipboard(text, successMessage) {
    const done = function () { showToast({text: successMessage, variant: 'success'}); };
    const failed = function () {
      console.log(LOG_PREFIX, text);
      showToast({text: 'Kopieren nicht möglich – Text steht in der Konsole.', variant: 'warning'});
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, failed);
    } else {
      failed();
    }
  }

  // Export/Import der Projekt-Konfiguration (nie Zugangsdaten – die gibt es nicht)
  function exportProjectConfig(projectSettings) {
    const data = {
      projectId: projectSettings.projectId || '',
      portalBaseUrl: projectSettings.portalBaseUrl || '',
      extraProjectIds: projectSettings.extraProjectIds || '',
      ticketActions: projectSettings.ticketActions || ''
    };
    copyToClipboard(JSON.stringify(data, null, 2), 'Konfiguration in die Zwischenablage kopiert.');
  }

  function importProjectConfig(projectSettings) {
    const raw = window.prompt('Exportierte Konfiguration (JSON) einfügen:');
    if (!raw) return;
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      showToast({text: 'Import fehlgeschlagen: kein gültiges JSON.', variant: 'warning'});
      return;
    }
    applyProjectConfigData(projectSettings, data);
  }

  // Validiert und speichert eine Konfiguration (Import-Dialog und Konfig-Link teilen sich das)
  function applyProjectConfigData(projectSettings, data) {
    const portalBaseUrl = normalizePortalBaseUrl(data && data.portalBaseUrl);
    const extraIds = parseExtraProjectIds(extraProjectIdsFromConfig(data)); // nimmt auch das alte Format (zweites Projekt)
    if (!data || !isNumericId(data.projectId) || !portalBaseUrl || !extraIds.every(isNumericId)) {
      showToast({text: 'Import fehlgeschlagen: Projekt-ID/Portal-URL ungültig.', variant: 'warning'});
      return false;
    }
    writeProjectConfigEntry(projectSettings.projectKey, {
      projectId: String(data.projectId),
      portalBaseUrl: portalBaseUrl,
      extraProjectIds: extraIds.slice(0, 3).join(', '),
      ticketActions: String(data.ticketActions || '')
    });
    clearProgressCache();
    showToast({text: 'Konfiguration importiert – Seite wird neu geladen.', variant: 'success'});
    setTimeout(function () { window.location.reload(); }, 400);
    return true;
  }

  // Experiment expConfigLink: Konfiguration als Link (#ptp-config=…) teilen; Empfänger bestätigt vor dem Übernehmen
  const CONFIG_LINK_PREFIX = '#ptp-config=';

  function buildConfigLink(projectSettings) {
    const data = {
      projectId: projectSettings.projectId || '',
      portalBaseUrl: projectSettings.portalBaseUrl || '',
      extraProjectIds: projectSettings.extraProjectIds || '',
      ticketActions: projectSettings.ticketActions || ''
    };
    const encoded = window.btoa(unescape(encodeURIComponent(JSON.stringify(data))));
    return window.location.origin + window.location.pathname + CONFIG_LINK_PREFIX + encodeURIComponent(encoded);
  }

  function copyConfigLink(projectSettings) {
    if (!window.confirm('Der Link enthält Portal-URL und Ticket-Aktionen. Nur intern teilen. Link kopieren?')) return;
    copyToClipboard(buildConfigLink(projectSettings), 'Konfig-Link kopiert.');
  }

  function importConfigFromLocationHash(projectSettings) {
    const hash = window.location.hash || '';
    if (!isExp('expConfigLink') || hash.indexOf(CONFIG_LINK_PREFIX) !== 0) return;
    let data = null;
    try {
      data = JSON.parse(decodeURIComponent(escape(window.atob(decodeURIComponent(hash.slice(CONFIG_LINK_PREFIX.length))))));
    } catch (e) {
      showToast({text: 'Konfig-Link ungültig.', variant: 'warning'});
    }
    history.replaceState(null, '', window.location.pathname + window.location.search);
    if (!data) return;
    const portal = normalizePortalBaseUrl(data.portalBaseUrl);
    if (!portal) {
      showToast({text: 'Konfig-Link: Portal-URL ungültig.', variant: 'warning'});
      return;
    }
    if (window.confirm('Konfiguration aus Link übernehmen?\n\nPortal: ' + portal + '\nProjekt-ID: ' +
      String(data.projectId) + '\n\nNur übernehmen, wenn du dem Absender und dem Portal vertraust.')) {
      applyProjectConfigData(projectSettings, data);
    }
  }

  // Auto-Selbsttest: nach einem Script-Update einmal prüfen, ob GitLabs Markup noch passt
  function maybeRunAutoSelftest() {
    if (storageRead(LS_KEY_SELFTEST_VERSION, null) === SCRIPT_VERSION) return;
    setTimeout(function () {
      if (!showEnabled) return; // „Anzeigen" aus → auch kein Selbsttest-Toast; nächster Start versucht es erneut
      storageWrite(LS_KEY_SELFTEST_VERSION, SCRIPT_VERSION);
      const missing = collectSelectorReport().filter(function (r) { return r.count === 0; });
      log('Auto-Selbsttest nach Update auf', SCRIPT_VERSION, 'ohne Treffer:', missing.map(function (r) { return r.key; }));
      if (missing.length) {
        showToast({
          text: 'Auto-Selbsttest: ohne Treffer → ' + missing.map(function (r) { return r.key; }).join(', ') +
            ' – hat GitLab das Markup geändert?',
          variant: 'warning'
        });
      }
    }, 4000);
  }

  /******************************************************************
   * Eingabefelder und Buttons für die Einstellungs-Tabs
   ******************************************************************/

  // Eingabefelder: GitLabs Formularklassen liefern Rahmen/Hintergrund passend zum Theme
  function flashSaved(el) {
    el.style.transition = 'border-color 0.3s ease, box-shadow 0.3s ease';
    el.style.borderColor = '#22c55e';
    el.style.boxShadow = '0 0 0 2px rgba(34, 197, 94, 0.35)';
    setTimeout(function () {
      el.style.borderColor = '';
      el.style.boxShadow = '';
    }, 1200);
  }

  const FORM_INPUT_CLASSES = 'form-control gl-form-input';
  const EXPERIMENT_INPUT_STYLES = {
    padding: '0.4rem 0.6rem',
    fontSize: '0.9rem',
    width: '100%',
    boxSizing: 'border-box'
  };

  // options: placeholder, hint (Text unter dem Feld), chip (z. B. „alle Boards" hinter dem Label)
  function createExperimentButton(text, title, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.title = title;
    button.className = 'ambient-btn btn gl-button btn-default btn-sm';
    button.addEventListener('click', onClick);
    return button;
  }


  // Alles entfernen, was das Script lokal gespeichert hat
  function clearAllScriptData() {
    if (!window.confirm('Alle lokal gespeicherten Daten des Scripts löschen (Konfiguration, Cache, Einstellungen)?')) {
      return;
    }
    try {
      Object.keys(window.localStorage).forEach(function (key) {
        if (key.indexOf('portalProgress') === 0 || key.indexOf('ambientProgress') === 0) {
          window.localStorage.removeItem(key);
        }
      });
    } catch (e) {
      error('Löschen der lokalen Daten fehlgeschlagen:', e);
    }
    setApiToken('');
    window.location.reload();
  }

  function showPortalErrors() {
    console.table(portalErrorLog.map(function (entry) {
      return {zeit: new Date(entry.at).toLocaleTimeString(uiLocale()), ticket: '#' + entry.issueIid, fehler: describePortalError(entry.reason)};
    }));
    showToast({
      text: portalErrorLog.length
        ? 'Letzte Fehler: ' + portalErrorLog.slice(-5).map(function (entry) {
          return '#' + entry.issueIid + ' ' + describePortalError(entry.reason);
        }).join(' · ') + ' (alle in der Konsole)'
        : 'Keine Portal-Fehler in dieser Sitzung.',
      variant: portalErrorLog.length ? 'warning' : 'success',
      duration: 9000
    });
  }

  // Zielreihenfolge: stabil nach Schlüssel sortiert; „unassigned" = zugewiesene hinter unzugewiesene,
  // „assignee" = zusätzlich je Person (erster Assignee) zusammengefasst, Unassigned zuerst.
  function assigneeSortKey(issue, mode) {
    const first = issue.assignees && issue.assignees[0];
    if (!first) return '0';
    return mode === 'assignee' ? '1' + String(first.name || first.username || '').toLowerCase() : '1';
  }

  // Minimale Verschiebungen, um die aktuelle Reihenfolge in die Zielreihenfolge zu bringen:
  // von oben nach unten jede falsch stehende Karte hinter ihren Zielvorgänger setzen (bzw. an die Spitze).
  function planReorder(issues, mode) {
    const target = issues.map(function (issue, index) { return {issue: issue, index: index, key: assigneeSortKey(issue, mode)}; })
      .sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : a.index - b.index; })
      .map(function (entry) { return entry.issue; });
    const current = issues.slice();
    const moves = [];
    for (let i = 0; i < target.length; i++) {
      if (current[i] === target[i]) continue;
      moves.push(i === 0
        ? {iid: target[i].iid, move_before_id: current[0].id}
        : {iid: target[i].iid, move_after_id: target[i - 1].id});
      current.splice(current.indexOf(target[i]), 1);
      current.splice(i, 0, target[i]);
    }
    return moves;
  }

  // Ändert die gespeicherte Reihenfolge (relative_position) einer Spalte – also für alle Teammitglieder sichtbar
  function sortBoardColumns(projectSettings, mode, columnLabel) {
    const projectPath = projectSettings && projectSettings.projectPath;
    if (!projectPath || !columnLabel) return;
    if (!window.confirm('Die Reihenfolge ändert sich für ALLE im Team.\n\n' +
      (mode === 'assignee' ? 'Tickets werden nach Assignee gruppiert (Unassigned zuerst)' : 'Tickets ohne Assignee werden nach oben sortiert') +
      ' in der Spalte „' + columnLabel + '“.\n\nFortfahren?')) {
      return;
    }
    let moved = 0;
    // ponytail: per_page=100, keine Paginierung – ab 100 offenen Tickets pro Spalte fehlen die hinteren
    glApi(projectPath, '/issues?state=opened&labels=' + encodeURIComponent(columnLabel) +
      '&order_by=relative_position&sort=asc&per_page=100', 'Tickets laden')
      .then(function (issues) {
        return planReorder(issues, mode).reduce(function (chain, move) {
          return chain.then(function () {
            const body = move.move_after_id ? {move_after_id: move.move_after_id} : {move_before_id: move.move_before_id};
            return glApi(projectPath, '/issues/' + move.iid + '/reorder', 'Verschieben von #' + move.iid,
              {method: 'PUT', body: JSON.stringify(body)}).then(function () { moved++; });
          });
        }, Promise.resolve());
      })
      .then(function () {
        showToast({text: moved + ' Ticket(s) verschoben – lade neu…', variant: 'success'});
        setTimeout(function () { window.location.reload(); }, 800);
      })
      .catch(function (err) {
        error('Sortierung fehlgeschlagen:', err);
        showToast({text: 'Sortierung abgebrochen: ' + err.message + (moved ? ' (' + moved + ' bereits verschoben)' : ''), variant: 'warning'});
      });
  }

  // [Label, Beschreibung, Button, Aktion] für „Diagnose & Daten" im Tab Erweitert
  function createDataToolDefs(projectSettings) {
    return [
      ['Selektor-Selbsttest', 'Prüft, ob die GitLab-Elemente gefunden werden, auf die sich das Script verlässt', 'Ausführen',
        runSelectorSelftest],
      ['Toast-Test', 'Zeigt nacheinander Info-, Erfolgs- und Warn-Toast, um das Design zu prüfen', 'Auslösen', showToastDemo],
      ['Portal-Fehler', 'Letzte Portal-Fehler dieser Seitensitzung (Toast + Konsole)', 'Anzeigen', showPortalErrors],
      ['Debug-Info', 'Version, Ansicht und Selektor-Treffer für Fehlerberichte (ohne Portal-URL)', 'Kopieren', function () {
        copyToClipboard(buildDebugInfo(), 'Debug-Info kopiert.');
      }],
      ['Konfiguration exportieren', 'Projekt-ID, Portal-URL und Ticket-Aktionen als JSON', 'Kopieren', function () {
        exportProjectConfig(projectSettings);
      }],
      ['Konfiguration importieren', 'Zuvor exportiertes JSON einfügen', 'Einfügen…', function () {
        importProjectConfig(projectSettings);
      }]
    ];
  }

  /******************************************************************
   * Einstellungs-Tabs: Anzeige, Dieses Board, Erweitert, Experimente
   ******************************************************************/

  let activeSettingsTab = null; // bleibt beim Neuaufbau der Toolbar (Theme-Wechsel) erhalten

  function setMrLinksEnabled(val) {
    mrLinksEnabled = val;
    saveFeature('mrLinks', mrLinksEnabled);
    log('MR-Buttons geändert auf:', mrLinksEnabled);
    if (mrLinksEnabled) {
      createMrLinksBar();
    } else {
      const existingMrLinks = document.getElementById('js-my-mr-links');
      if (existingMrLinks) existingMrLinks.remove();
    }
  }

  // Vorschau im Anzeige-Tab, eine pro Unterreiter. Sie zeigt das echte Ergebnis: die Board-Karte ist eine Kopie einer
  // Karte von diesem Board (samt Spalten-Header), Ticket-, MR- und Topbar-Ausschnitt baut dieselben Funktionen wie die
  // echten Seiten, nur mit Beispieldaten. Ausgeschaltetes fehlt also genau wie später; Hover umrandet das Element.
  function portalButtonSelector(scope) {
    return scope + ' button[aria-label="Ticket im Portal öffnen"], ' + scope + ' button[aria-label="Timesheet im Portal erstellen"]';
  }

  const PREVIEW_FEATURE_SELECTORS = {
    progress: '.ambient-progress-badge .ambient-progress-bar',
    portalButtons: portalButtonSelector('.ambient-progress-badge'),
    cardActions: '.ambient-card-actions',
    issuePortalButtons: portalButtonSelector('.ambient-progress-detail-badge'),
    issueActions: '.ambient-progress-detail-badge .ambient-card-actions',
    mrPortalButtons: portalButtonSelector('.ambient-progress-mr-badge'),
    mrActions: '.ambient-ticket-actions-row',
    mrBadge: '.ambient-mr-badge',
    mrAvatars: '.ambient-mr-badge img, .ambient-mr-reviewer-placeholder',
    estimateBadge: '.ambient-estimate-badge',
    estimateStripTitle: '.ambient-estimate-badge',
    splitLabels: '.ambient-split-label',
    onHold: '.board-card[data-ambient-hold]',
    columnAge: '.ambient-column-age',
    lastActivity: '.ambient-activity',
    columnAvg: '.ambient-column-avg',
    columnSp: '.ambient-column-sp',
    milestoneSp: '#ambient-milestone-sp, .ambient-preview-milestone',
    issueDetail: '.ambient-progress-detail-badge',
    mrPageProgress: '.ambient-progress-mr-badge',
    mrAssigneeButtons: '.ambient-ticket-assignee-badge',
    mrLinks: '.ambient-preview-mr-links',
    costPill: '.ambient-progress-badge .ambient-margin-pill',
    costMarker: '.ambient-be-marker',
    costTooltip: '.ambient-progress-badge .ambient-progress-bar',
    columnCost: '.ambient-column-sp',
    milestoneCost: '#ambient-milestone-sp .ambient-ms-cost, #ambient-milestone-sp .ambient-ms-persp, .ambient-preview-milestone .ambient-ms-cost',
    financeButton: '.ambient-preview-finance'
  };
  const PREVIEW_SAMPLE_PROGRESS = {booked: '3.5h', bookedLabel: 'Booked Hours'};
  const PREVIEW_SAMPLE_ACTIONS = '[Ticket abschließen]\n/done';
  let previewCardIid = null; // dieselbe Karte bleibt über Aktualisierungen hinweg die Vorschau

  function previewAvatarUrl(initials, color) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">' +
      '<circle cx="16" cy="16" r="16" fill="' + color + '"/><text x="16" y="21" font-family="sans-serif" font-size="13" ' +
      'fill="#fff" text-anchor="middle">' + initials + '</text></svg>');
  }

  // Karte nur als GitLab-Gerüst (Titel, Labels, Footer); bevorzugt eine mit Scoped Label, damit „Geteilte Scoped
  // Labels“ etwas zu zeigen hat. Alles vom Script wird danach mit Beispieldaten neu gezeichnet.
  function findPreviewCard() {
    const cards = Array.prototype.slice.call(document.querySelectorAll(SEL.boardCard), 0, 80);
    const same = cards.filter(function (card) { return previewCardIid && getIssueIidFromCard(card) === previewCardIid; })[0];
    if (same) return same;
    const scoped = cards.filter(function (card) {
      return Array.prototype.some.call(card.querySelectorAll(SEL.cardLabel), function (label) {
        return SPLIT_LABEL_PATTERN.test(normalizeWhitespace(label.textContent));
      });
    })[0];
    const best = scoped || cards[0] || null;
    previewCardIid = best ? getIssueIidFromCard(best) : null;
    return best;
  }

  // Split-Labels zurück auf GitLabs Original
  function resetPreviewSplitLabels(root) {
    root.querySelectorAll('.ambient-split-label').forEach(function (el) { el.remove(); });
    root.querySelectorAll('[data-ambient-split]').forEach(function (el) { el.removeAttribute('data-ambient-split'); });
  }

  // Alles entfernen, was das Script in die Karten-Kopie eingefügt hat (der Schätzungs-Badge hat den Titeltext gekürzt)
  function resetPreviewCard(clone) {
    clone.querySelectorAll('.ambient-estimate-badge').forEach(function (badge) {
      const original = badge.dataset.ambientOriginal;
      const parent = badge.parentNode;
      badge.remove();
      if (original === undefined) return;
      const walker = document.createTreeWalker(parent, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.data.trim()) {
          node.data = original;
          return;
        }
      }
    });
    resetPreviewSplitLabels(clone);
    clearCardInjections(clone);
    clone.querySelectorAll('[class*="ambient-"]').forEach(function (el) { el.remove(); });
  }

  function stripPreviewIds(root) {
    [root].concat(Array.prototype.slice.call(root.querySelectorAll('[id], [data-testid]'))).forEach(function (el) {
      el.removeAttribute('id');
      el.removeAttribute('data-testid');
    });
  }

  // Spalten-Header und Karte: GitLab-Gerüst kopieren, dann mit denselben Funktionen wie auf dem Board zeichnen
  function renderPreviewBoard(content, card, projectSettings, urls) {
    const iid = getIssueIidFromCard(card) || '1';
    const list = card.closest(SEL.boardList);
    const header = list && list.querySelector(SEL.boardListHeader);
    const nodes = []; // Karte; der Header behält data-testid (siehe unten)
    // Spalte (Farbe wie GitLabs Board-Spalte) in einem dunkleren Block, wie auf dem Board vor dem Seitenhintergrund
    const dark = isGitLabDarkModeActive();
    applyStyles(content, {
      background: dark ? '#1e1d23' : '#ffffff',
      padding: '0.75rem',
      borderRadius: '8px',
      boxSizing: 'border-box'
    });
    const column = document.createElement('div');
    applyStyles(column, {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem',
      width: '100%',
      maxWidth: '100%',
      padding: '0.5rem',
      borderRadius: '8px',
      boxSizing: 'border-box',
      background: dark ? '#2c2b31' : '#ececef'
    });
    content.appendChild(column);

    if (header && !urls.cardOnly) { // Reiter „Board-Karte“ zeigt nur die Karte
      const headerClone = header.cloneNode(true);
      resetPreviewSplitLabels(headerClone);
      headerClone.querySelectorAll('.ambient-column-avg, .ambient-column-sp').forEach(function (el) { el.remove(); });
      applyStyles(headerClone, {width: '100%', maxWidth: '100%', boxSizing: 'border-box'});
      column.appendChild(headerClone); // angehängt, damit berechnete Styles (Label-Farben) stimmen
      // data-testid bleibt am Header: Layout-Regeln (GitLab und unser min-width:0) hängen daran; gesucht wird der
      // Header nur innerhalb einer echten Spalte, die Kopie fällt also nie in einen Scan
      headerClone.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
      const countBadge = headerClone.querySelector(SEL.issueCountBadge);
      if (countBadge && isFeatureOn('columnAvg')) {
        createColumnAvgElement(countBadge).lastChild.textContent = formatDuration(2 * 24 * 3600 * 1000);
      }
      if (countBadge && isFeatureOn('columnSp')) { // Beispiel „Σ 13 SP · Kosten / Wert“ (Daten kommen im Board per Abfrage)
        const sp = document.createElement('span');
        sp.className = 'ambient-column-sp gl-flex gl-items-center gl-whitespace-nowrap gl-text-subtle gl-text-sm gl-font-bold gl-mr-3';
        sp.appendChild(document.createTextNode('Σ 13 SP'));
        if (isFeatureOn('columnCost')) {
          const cost = createTextSpan('· 1,9k €');
          cost.className = 'ambient-cost-ok';
          sp.appendChild(cost);
          sp.appendChild(createTextSpan('/ 3,9k €'));
        }
        countBadge.insertBefore(sp, countBadge.firstChild);
      }
      // nach dem Median, damit das Split-Label wie im Original auf den restlichen Platz schrumpft
      if (showEnabled && isFeatureOn('splitLabels')) {
        applySplitLabels(headerClone);
        headerClone.querySelectorAll('.ambient-split-label').forEach(fitSplitLabel);
      }
    }

    const clone = card.cloneNode(true);
    clone.ambientPreview = true; // isCardInActiveColumn: Kopie gilt als aktive Spalte
    resetPreviewCard(clone);
    applyStyles(clone, {width: '100%', maxWidth: '100%', listStyle: 'none'});
    column.appendChild(clone);
    if (isFeatureOn('onHold')) clone.setAttribute('data-ambient-hold', '1'); // Beispiel: Karte mit On-Hold-Label
    nodes.push(clone);
    if (showEnabled) {
      if (isFeatureOn('splitLabels')) applySplitLabels(clone);
      const titleLink = clone.querySelector(SEL.cardTitleLink);
      if (titleLink && isFeatureOn('estimateBadge')) applyEstimateBadge(titleLink, true, true);
      if (isFeatureOn('progress')) {
        clone.setAttribute('data-ambient-progress-url', urls.portal);
        clone.setAttribute('data-ambient-timesheet-url', urls.timesheet);
        injectProgressIntoCard(clone, Object.assign({}, urls.data, {spent: '3.5h', remaining: '4h'})); // mit Budget, damit Break-even-Marker sichtbar wird
      }
      if (isFeatureOn('mrBadge')) {
        injectMrBadgeIntoCard(clone, [{
          iid: 87,
          title: 'Beispiel-Merge-Request',
          state: 'opened',
          web_url: '#',
          assignee: {id: 2, name: 'Jana E.', avatar_url: previewAvatarUrl('JE', '#1f8a8a')},
          reviewers: [{id: 3, name: 'Max M.', avatar_url: previewAvatarUrl('MM', '#6f5bd2')}]
        }], projectSettings ? projectSettings.projectPath : '', iid);
      }
      if (isFeatureOn('columnAge')) {
        injectColumnAgeIntoCard(clone, new Date(Date.now() - 22 * 3600 * 1000));
        const ageText = clone.querySelector('.ambient-column-age-text');
        if (ageText) ageText.textContent = formatDuration(22 * 3600 * 1000);
      }
      if (isFeatureOn('lastActivity')) {
        const now = Date.now();
        injectLastActivityIntoCard(clone, now - 5 * 3600 * 1000, projectSettings ? projectSettings.projectPath : '', iid, [
          {type: 'comment', title: t('Kommentar von ') + 'Jana E.', sub: 'Passt so, bitte noch den Report prüfen', ts: now - 5 * 3600 * 1000},
          {type: 'mr', title: 'MR !87' + t(' aktualisiert'), ts: now - 26 * 3600 * 1000},
          {type: 'move', title: t('Verschoben nach ') + 'In Arbeit', ts: now - 4 * 86400000}
        ]);
      }
      if (isFeatureOn('cardActions')) {
        injectCardActions(clone, iid, Object.assign({}, projectSettings, {
          ticketActions: (projectSettings && projectSettings.ticketActions) || PREVIEW_SAMPLE_ACTIONS
        }));
      }
    }
    if (urls.headerOnly) clone.remove(); // Reiter „Spalten-Header“: nur die Kopfzeile zeigen
    // gleich im selben Durchlauf: Scans und Selektoren dürfen die Kopien nie für echte Elemente halten
    nodes.forEach(stripPreviewIds);
  }

  // Kopie ohne ids/data-testid, damit Scans, Selektoren und getElementById die Kopie nicht für das Original halten
  function clonePreviewNode(node) {
    const clone = node.cloneNode(true);
    [clone].concat(Array.prototype.slice.call(clone.querySelectorAll('[id], [data-testid]'))).forEach(function (el) {
      el.removeAttribute('id');
      el.removeAttribute('data-testid');
    });
    applyStyles(clone, {width: node.getBoundingClientRect().width + 'px', maxWidth: '100%', margin: '0', boxSizing: 'border-box'});
    return clone;
  }

  function createPreviewContext(label, value) {
    const row = document.createElement('div');
    applyStyles(row, {padding: '0.5rem 0', borderBottom: '1px solid var(--gl-border-color-subtle, rgba(128, 128, 128, 0.25))', fontSize: '12px', opacity: '0.55'});
    row.appendChild(createTextSpan(label, {display: 'block', fontWeight: '600'}));
    row.appendChild(createTextSpan(value));
    return row;
  }

  function buildPreviewContent(view, projectSettings) {
    const iid = previewCardIid || '1';
    const data = PREVIEW_SAMPLE_PROGRESS;
    // Ticket-Aktionen immer zeigen: die eigenen, sonst ein Beispiel
    const sampleSettings = Object.assign({}, projectSettings, {
      ticketActions: (projectSettings && projectSettings.ticketActions) || PREVIEW_SAMPLE_ACTIONS
    });
    const portalUrl = (projectSettings && buildPortalUrl(projectSettings, iid)) || 'https://portal.example';
    const timesheetUrl = (projectSettings && buildTimesheetUrl(projectSettings, iid)) || 'https://portal.example';
    // Wie GitLabs rechte Seitenleiste: Breite, Seitenhintergrund und Innenabstand, damit die eingefügten Boxen wie auf
    // der echten Seite mit dem Hintergrund verschmelzen und nicht am Rand kleben
    const sidebarFrame = {
      boxSizing: 'border-box',
      padding: '0.6rem 0.9rem',
      borderRadius: '8px',
      border: SETTINGS_BORDER,
      background: THEME_BG
    };
    const sidebar = document.createElement('div');
    applyStyles(sidebar, Object.assign({width: '100%', maxWidth: '100%', display: 'flex', flexDirection: 'column'}, sidebarFrame));

    if (view === 'board' || view === 'column') {
      const card = findPreviewCard();
      if (!card) {
        return createTextSpan('Hier ist kein Board geladen – öffne ein Board, um die Karten-Vorschau zu sehen.', FIELD_HINT_STYLES);
      }
      const column = document.createElement('div');
      applyStyles(column, {display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', maxWidth: '100%'});
      column.renderPreview = function () {
        renderPreviewBoard(column, card, projectSettings, {portal: portalUrl, timesheet: timesheetUrl, data: data, headerOnly: view === 'column', cardOnly: view === 'board'});
      };
      return column;
    }

    if (view === 'ticket') {
      sidebar.appendChild(createPreviewContext('Assignee', 'Alex K.'));
      sidebar.appendChild(createPreviewContext('Labels', 'API'));
      if (isFeatureOn('issueDetail')) injectProgressIntoIssueDetail(sidebar, data, portalUrl, timesheetUrl, iid, sampleSettings);
      return sidebar;
    }

    if (view === 'mr') {
      const assigneeBlock = createPreviewContext('Assignee', 'Jana E.');
      sidebar.appendChild(assigneeBlock);
      sidebar.appendChild(createPreviewContext('Reviewer', 'Max M.'));
      if (isFeatureOn('mrPageProgress')) {
        injectProgressIntoMRDetail(assigneeBlock, data, portalUrl, timesheetUrl, sampleSettings, iid);
      }
      if (isFeatureOn('mrAssigneeButtons')) {
        const container = createTicketAssigneeContainer();
        sidebar.insertBefore(container, assigneeBlock);
        const alex = {id: 1, name: 'Alex K.', avatar_url: previewAvatarUrl('AK', '#b07a2a')};
        const jana = {id: 2, name: 'Jana E.', avatar_url: previewAvatarUrl('JE', '#1f8a8a')};
        const max = {id: 3, name: 'Max M.', avatar_url: previewAvatarUrl('MM', '#6f5bd2')};
        renderTicketAssigneeBlock(container, {assignees: [alex], mrInfo: {assignee: jana, author: jana, reviewer: max}});
      }
      return sidebar;
    }

    // Breadcrumb-Zeile: MR-Buttons (falls an) und das Zahnrad
    const row = document.createElement('div');
    applyStyles(row, Object.assign({display: 'flex', alignItems: 'center', gap: '0.25rem'}, sidebarFrame, {padding: '0.35rem 0.6rem'}));
    row.appendChild(createTextSpan((getCurrentProjectPath() || 'gruppe/projekt') + ' / …', {flex: '0 1 auto', opacity: '0.55', fontSize: '0.85rem'}));
    if (showEnabled && isFeatureOn('milestoneSp')) { // Beispiel-Chip „Meilenstein · SP · Kosten“
      const wrap = document.createElement('div');
      wrap.className = 'ambient-preview-milestone';
      wrap.style.marginRight = '0.5rem';
      const chip = document.createElement('span');
      chip.className = 'ambient-milestone-sp-chip is-equal';
      [['ambient-ms-name', 'Release 1'], ['ambient-ms-sp', '40 / 40 SP']].forEach(function (part) {
        const el = createTextSpan(part[1]);
        el.className = 'ambient-ms-part ' + part[0];
        chip.appendChild(el);
      });
      if (isFeatureOn('milestoneCost')) {
        const cost = createTextSpan('Marge +1.978 €');
        cost.className = 'ambient-ms-part ambient-ms-cost ambient-cost-ok';
        chip.appendChild(cost);
      }
      wrap.appendChild(chip);
      row.appendChild(wrap);
    }

    row.appendChild(createTextSpan('', {flex: '1 1 auto'}));
    if (mrLinksEnabled && showEnabled) {
      const linksBar = buildMrLinksBar(getCurrentProjectPath() || '');
      linksBar.removeAttribute('id');
      linksBar.classList.add('ambient-preview-mr-links');
      row.appendChild(linksBar);
    }
    if (showEnabled && isFeatureOn('financeButton')) {
      const finance = document.createElement('button');
      finance.type = 'button';
      finance.className = 'btn gl-button btn-default btn-md btn-default-tertiary btn-icon ambient-header-btn ambient-preview-finance';
      finance.appendChild(createHeaderIcon(FINANCE_ICON_SVG));
      row.appendChild(finance);
    }
    const gear = gearButtonElement && clonePreviewNode(gearButtonElement);
    if (gear) {
      gear.style.width = '';
      gear.querySelectorAll('span[aria-hidden="true"]').forEach(function (dot) {
        if (!dot.querySelector('svg')) dot.remove(); // Update-/Rate-Limit-Punkte gehören nicht in die Vorschau
      });
      row.appendChild(gear);
    }
    return row;
  }

  function createFeaturePreview(view, projectSettings) {
    const box = document.createElement('div');
    applyStyles(box, CARD_STYLES);
    applyStyles(box, {padding: '0.75rem 0.9rem 0.9rem', gap: '0.6rem', fontSize: '0.8rem'});
    const head = document.createElement('div');
    applyStyles(head, {display: 'flex', justifyContent: 'space-between', gap: '0.75rem', color: SETTINGS_SUBTLE_TEXT});
    head.appendChild(createTextSpan('Vorschau', {fontSize: '0.7rem', fontWeight: '600', letterSpacing: '0.06em', textTransform: 'uppercase'}));
    const hint = createTextSpan('', {fontSize: '0.78rem', textAlign: 'right'});
    head.appendChild(hint);
    box.appendChild(head);

    const body = document.createElement('div');
    body.setAttribute('aria-hidden', 'true'); // nur Illustration, die Schalter tragen Label und Beschreibung
    body.inert = true; // echte Buttons: Klicks dürfen nichts auslösen
    body.className = 'ambient-preview';
    // kein overflow: der würde Umrandungen (2px außerhalb) und den roten Karten-Rahmen abschneiden; Kopien sind per
    // maxWidth auf die Vorschaubreite begrenzt. Das Padding lässt Platz für beides.
    applyStyles(body, {padding: '6px'});
    box.appendChild(body);

    const labels = {};
    FEATURE_MENU.forEach(function (group) {
      group.items.forEach(function (item) {
        labels[item[0]] = t(item[1]);
      });
    });
    const defaultHint = 'Fahre über einen Schalter, um sein Element zu sehen';
    let highlighted = null;

    let forcedKey = null; // ausgeschaltetes Feature, das beim Überfahren trotzdem gezeigt wird („Maximalset“)

    function paintOutline() {
      const key = highlighted;
      body.querySelectorAll('[data-ambient-preview-outline]').forEach(function (el) {
        applyStyles(el, {outline: '', outlineOffset: '', backgroundColor: el.getAttribute('data-ambient-preview-outline')});
        el.removeAttribute('data-ambient-preview-outline');
      });
      if (!key) {
        hint.textContent = defaultHint;
        return;
      }
      const found = body.querySelectorAll(PREVIEW_FEATURE_SELECTORS[key]);
      // Umrandung nach innen plus Tönung: manche Eltern (z. B. Karten-Footer) schneiden alles außerhalb ab
      found.forEach(function (el) {
        el.setAttribute('data-ambient-preview-outline', el.style.backgroundColor);
        applyStyles(el, {outline: '2px solid ' + SETTINGS_ACCENT, outlineOffset: '-2px', backgroundColor: 'rgba(31, 117, 203, 0.18)'});
      });
      hint.textContent = labels[key] + (forcedKey === key ? ' – aus, hier nur zur Ansicht' : '') + (found.length ? '' : ' – in dieser Vorschau nicht darstellbar');
    }

    function rebuild() {
      body.textContent = '';
      previewForceKey = forcedKey;
      try {
        const content = buildPreviewContent(view, projectSettings);
        content.classList.add('ambient-preview-content'); // eigener Knoten: löst keinen Board-Scan aus
        body.appendChild(content);
        if (content.renderPreview) content.renderPreview(); // Board-Karte braucht den DOM (berechnete Farben)
      } finally {
        previewForceKey = null;
      }
    }

    function highlight(key) {
      highlighted = key;
      const want = key && !isFeatureOn(key) ? key : null;
      if (want !== forcedKey) {
        forcedKey = want;
        rebuild();
      }
      paintOutline();
    }

    function refresh() {
      forcedKey = highlighted && !isFeatureOn(highlighted) ? highlighted : null;
      rebuild();
      paintOutline();
    }

    hint.textContent = defaultHint;
    return {element: box, refresh: refresh, highlight: highlight};
  }

  const DISPLAY_SUBTABS = [['board', 'Board-Karte'], ['column', 'Spalten-Header'], ['ticket', 'Ticket'], ['mr', 'Merge Request'], ['topbar', 'Topbar']];
  let activeDisplaySubtab = 'board';

  function createDisplayTab(onFeatureChanged, onResume, projectSettings) {
    const panel = document.createElement('div');
    applyStyles(panel, TAB_PANEL_STYLES);

    const pausedNote = document.createElement('div');
    pausedNote.setAttribute('role', 'status');
    applyStyles(pausedNote, {
      display: 'none',
      alignItems: 'center',
      gap: '0.75rem',
      padding: '0.6rem 0.9rem',
      borderRadius: '8px',
      background: SETTINGS_STRONG_BACKGROUND,
      fontSize: '0.85rem'
    });
    pausedNote.appendChild(createTextSpan('Alle Anzeigen sind pausiert. Deine Auswahl bleibt erhalten.', {flex: '1 1 auto'}));
    const resumeButton = document.createElement('button');
    resumeButton.type = 'button';
    resumeButton.textContent = 'Fortsetzen';
    resumeButton.className = 'ambient-btn btn gl-button btn-default btn-sm';
    resumeButton.addEventListener('click', onResume);
    pausedNote.appendChild(resumeButton);
    panel.appendChild(pausedNote);

    // Unterreiter und Vorschau hängt der Aufrufer in den festen Panel-Kopf, damit sie beim Scrollen stehen bleiben
    const pinned = document.createElement('div');
    applyStyles(pinned, {display: 'flex', flexDirection: 'column', gap: '0.6rem'});
    const subnav = document.createElement('div');
    subnav.setAttribute('role', 'group');
    subnav.setAttribute('aria-label', 'Ansicht');
    subnav.className = 'ambient-seg ambient-seg-fill';
    pinned.appendChild(subnav);

    const subtabs = {};
    DISPLAY_SUBTABS.forEach(function (def) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = t(def[1]);
      button.addEventListener('click', function () {
        selectSubtab(def[0]);
      });
      subnav.appendChild(button);
      const preview = createFeaturePreview(def[0], projectSettings);
      pinned.appendChild(preview.element);
      const section = document.createElement('div');
      applyStyles(section, TAB_PANEL_STYLES);
      panel.appendChild(section);
      subtabs[def[0]] = {button: button, preview: preview, section: section};
    });

    let previewTimers = [];

    // Erst nach dem Neu-Rendern (scheduleRerender + Scan) neu bauen: das Neu-Rendern räumt auch die Vorschau ab
    function schedulePreviewRefresh() {
      previewTimers.forEach(clearTimeout);
      const preview = subtabs[activeDisplaySubtab].preview;
      previewTimers = [setTimeout(preview.refresh, 400), setTimeout(preview.refresh, 1200)];
    }

    const rows = {};
    const groups = [];
    FEATURE_MENU.forEach(function (group) {
      const settingsGroup = createSettingsGroup(t(group.title), '', {key: 'fold:' + group.view + ':' + group.title, open: false});
      const preview = subtabs[group.view].preview;
      group.items.forEach(function (item) {
        const key = item[0];
        const row = makeSwitch(t(item[1]), key === 'mrLinks' ? mrLinksEnabled : features[key] !== false, function (val) {
          if (key === 'mrLinks') {
            setMrLinksEnabled(val);
          } else {
            saveFeature(key, val);
            onFeatureChanged(key);
          }
          refresh();
          schedulePreviewRefresh();
        }, {desc: item[2], child: Boolean(FEATURE_PARENTS[key]) && group.items.some(function (other) { return other[0] === FEATURE_PARENTS[key]; })});
        ['mouseenter', 'focusin'].forEach(function (type) {
          row.addEventListener(type, function () { preview.highlight(key); });
        });
        ['mouseleave', 'focusout'].forEach(function (type) {
          row.addEventListener(type, function () { preview.highlight(null); });
        });
        rows[key] = row;
        settingsGroup.list.appendChild(row);
      });
      groups.push({items: group.items, aside: settingsGroup.aside});
      subtabs[group.view].section.appendChild(settingsGroup.element);
    });

    function selectSubtab(key) {
      const previous = activeDisplaySubtab;
      const keys = DISPLAY_SUBTABS.map(function (def) { return def[0]; });
      activeDisplaySubtab = key;
      Object.keys(subtabs).forEach(function (k) {
        const selected = k === key;
        subtabs[k].button.setAttribute('aria-pressed', String(selected));
        subtabs[k].preview.element.style.display = selected ? 'flex' : 'none';
        subtabs[k].section.style.display = selected ? 'flex' : 'none';
      });
      subtabs[key].preview.refresh();
      if (previous !== key) {
        const direction = keys.indexOf(key) > keys.indexOf(previous) ? 1 : -1;
        animateTabIn(subtabs[key].preview.element, direction);
        animateTabIn(subtabs[key].section, direction);
      }
    }

    function refresh() {
      pausedNote.style.display = showEnabled ? 'none' : 'flex';
      refreshEstimateOverrides();
      Object.keys(rows).forEach(function (key) {
        const parent = FEATURE_PARENTS[key];
        const boardOff = key === 'estimateBadge' && projectSettings && projectSettings.estimateEnabled === false;
        setSettingDisabled(rows[key], !showEnabled || boardOff || Boolean(parent && !isFeatureOn(parent)));
      });
      groups.forEach(function (group) {
        const on = group.items.filter(function (item) {
          return item[0] === 'mrLinks' ? mrLinksEnabled : features[item[0]] !== false;
        }).length;
        group.aside.textContent = on + ' von ' + group.items.length + ' an';
      });
    }

    // Chip am globalen Schalter, wenn Boards ihn im Tab „Dieses Board“ überstimmen
    const estimateOverrideChip = createTextSpan('', CHIP_STYLES);
    rows.estimateBadge.ambientLabel.parentNode.appendChild(estimateOverrideChip);

    function refreshEstimateOverrides() {
      const configs = readProjectConfigsState();
      const currentKey = projectSettings && projectSettings.projectKey;
      const offKeys = Object.keys(configs).filter(function (key) {
        return configs[key] && configs[key].estimateEnabled === false;
      });
      estimateOverrideChip.style.display = offKeys.length ? '' : 'none';
      estimateOverrideChip.textContent = offKeys.indexOf(currentKey) !== -1
        ? 'aus auf diesem Board' + (offKeys.length > 1 ? ' +' + (offKeys.length - 1) : '')
        : 'aus auf ' + offKeys.length + (offKeys.length === 1 ? ' Board' : ' Boards');
      estimateOverrideChip.title = 'Abgeschaltet (Tab „Dieses Board“):\n' + offKeys.map(function (key) {
        return key.split('|').pop() + (key === currentKey ? ' (dieses Board)' : '');
      }).join('\n');
    }

    selectSubtab(activeDisplaySubtab);
    refresh();
    return {
      element: panel,
      pinned: pinned,
      refresh: function () {
        refresh();
        schedulePreviewRefresh();
      },
      refreshPreview: function () {
        subtabs[activeDisplaySubtab].preview.refresh();
      }
    };
  }

  function createBoardTab(projectSettings, onValuesChanged, onStatus) {
    const panel = document.createElement('div');
    applyStyles(panel, TAB_PANEL_STYLES);

    const scope = document.createElement('div');
    applyStyles(scope, {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.85rem', color: SETTINGS_SUBTLE_TEXT});
    scope.appendChild(createTextSpan('Gilt nur für'));
    const path = document.createElement('code');
    path.textContent = projectSettings.projectPath || 'dieses Board';
    scope.appendChild(path);
    panel.appendChild(scope);

    const config = createProjectConfigSection(projectSettings, onValuesChanged);
    const age = createAgeHighlightSection(projectSettings);
    const hold = createHoldLabelSection(projectSettings);
    // Nach Thema: Verbindung → Schätzung & Verkauf → Karten-Darstellung → Aktionen
    const sales = mergePanelCards('Schätzung & Verkauf', [createBoardEstimateSection(projectSettings), createMilestoneSpSection(projectSettings)]);
    const display = mergePanelCards('Board-Darstellung', [age.element, hold.element, createClosedDaysSection(projectSettings), createDoneLabelsSection(projectSettings)]);
    panel.appendChild(config.portalCard);
    panel.appendChild(sales);
    panel.appendChild(createCostRatesSection(projectSettings));
    panel.appendChild(display);
    panel.appendChild(config.actionsCard);

    // Bis Portal-URL und Projekt-ID gespeichert sind, bleiben die übrigen Karten gesperrt
    function updateStatus() {
      const configured = Boolean(projectSettings.projectId && projectSettings.portalBaseUrl);
      config.setConfigured(configured);
      [display, config.actionsCard].forEach(function (el) {
        el.inert = !configured;
        el.style.opacity = configured ? '1' : '0.45';
      });
      onStatus(configured);
    }

    updateStatus();
    return {element: panel, refreshAgeHighlight: function () { age.refresh(); hold.refresh(); }, updateStatus: updateStatus};
  }

  function createAdvancedTab(projectSettings) {
    const panel = document.createElement('div');
    applyStyles(panel, TAB_PANEL_STYLES);

    const general = createSettingsGroup('Allgemein', '', {key: 'fold:global:Allgemein', open: false});
    const languageRow = document.createElement('div');
    languageRow.className = 'ambient-setting-row';
    languageRow.appendChild(createRowText('Sprache', 'Teilweise übersetzt · wirkt nach dem Neuladen'));
    const languageSwitch = document.createElement('div');
    languageSwitch.setAttribute('role', 'group');
    languageSwitch.setAttribute('aria-label', 'Sprache');
    languageSwitch.className = 'ambient-seg';
    const languageButtons = [['de', 'Deutsch'], ['en', 'English']].map(function (def) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = def[1];
      button.addEventListener('click', function () {
        const english = def[0] === 'en';
        if ((experiments.english === true) === english) return;
        saveExperiment('english', english);
        paintLanguage();
        showToast({text: english ? 'Language changes after reload.' : 'Sprache ändert sich nach dem Neuladen.', variant: 'info'});
      });
      languageSwitch.appendChild(button);
      return {english: def[0] === 'en', button: button};
    });

    function paintLanguage() {
      languageButtons.forEach(function (entry) {
        entry.button.setAttribute('aria-pressed', String(entry.english === (experiments.english === true)));
      });
    }

    paintLanguage();
    languageRow.appendChild(languageSwitch);
    general.list.appendChild(languageRow);
    general.list.appendChild(makeSwitch('Debug-Logs', debugEnabled, function (val) {
      debugEnabled = val;
      saveFeature('debug', debugEnabled);
      console.log(LOG_PREFIX, 'Debug geändert auf:', debugEnabled);
    }, {desc: 'Ausführliche Ausgaben in der Browser-Konsole'}));
    panel.appendChild(general.element);

    panel.appendChild(createEstimatePatternGroup());

    panel.appendChild(createChangelogGroup());

    const tools = createSettingsGroup('Diagnose & Daten', '', {key: 'fold:global:Diagnose', open: false});
    createDataToolDefs(projectSettings).forEach(function (def) {
      tools.list.appendChild(createActionRow(def[0], def[1], def[2], def[3]));
    });
    panel.appendChild(tools.element);

    const danger = createSettingsGroup('Gefahrenzone', '', {key: 'fold:global:Gefahr', open: false});
    danger.heading.style.color = SETTINGS_DANGER;
    danger.element.style.borderColor = SETTINGS_DANGER;
    danger.list.appendChild(createActionRow('Alle lokalen Daten löschen',
      'Entfernt Konfiguration, Cache und Einstellungen auf allen Boards. Lässt sich nicht rückgängig machen.',
      'Löschen…', clearAllScriptData, true));
    panel.appendChild(danger.element);
    return panel;
  }

  // „Was ist neu“: CHANGELOG.md aus dem Repo, je Version aufklappbar (animiert), die neueste offen
  function createChangelogGroup() {
    const group = createSettingsGroup('Was ist neu', 'Changelog', {key: 'fold:global:Changelog', open: false});
    group.list.className = '';
    applyStyles(group.list, {padding: '0.9rem 1rem', gap: '0.5rem'});
    const status = createTextSpan('Lade Changelog…', FIELD_HINT_STYLES);
    group.list.appendChild(status);
    loadChangelog().then(function (releases) {
      status.remove();
      releases.slice(0, 15).forEach(function (release, index) {
        const details = document.createElement('div');
        details.className = 'ambient-changelog-release';
        const summary = document.createElement('button');
        summary.type = 'button';
        summary.className = 'ambient-changelog-summary';
        summary.textContent = release.version + (release.version === SCRIPT_VERSION ? ' (installiert)' : '');
        const wrap = document.createElement('div');
        wrap.className = 'ambient-collapse';
        const inner = document.createElement('div');
        inner.className = 'ambient-collapse-inner';
        const ul = document.createElement('ul');
        release.items.forEach(function (item) {
          const li = document.createElement('li');
          li.textContent = item.replace(/[`*]/g, ''); // nur Text, nie als HTML
          ul.appendChild(li);
        });
        inner.appendChild(ul);
        wrap.appendChild(inner);
        function setOpen(open) {
          summary.setAttribute('aria-expanded', String(open));
          if (open) wrap.setAttribute('data-open', '');
          else wrap.removeAttribute('data-open');
          details.classList.toggle('is-open', open);
        }
        summary.addEventListener('click', function () { setOpen(!wrap.hasAttribute('data-open')); });
        setOpen(index === 0);
        details.append(summary, wrap);
        group.list.appendChild(details);
      });
      if (!releases.length) group.list.appendChild(createTextSpan('Keine Einträge gefunden.', FIELD_HINT_STYLES));
    }).catch(function (err) {
      status.textContent = 'Changelog konnte nicht geladen werden (' + err.message + '). Er steht auch im Repository als CHANGELOG.md.';
    });
    return group.element;
  }

  function createEstimatePatternGroup() {
    const group = createSettingsGroup('Schätzungs-Muster', '', {key: 'fold:global:Muster', open: false});
    group.list.className = '';
    applyStyles(group.list, {padding: '0.9rem 1rem', gap: '0.6rem'});
    group.list.appendChild(createTextSpan('Woran das Script Schätzungen im Titel erkennt. Eine Zeile pro Muster: ' +
      '„sp: <Regex>" oder „timebox: <Regex>", Gruppe 1 ist die Zahl, Gruppe 2 optional die Einheit (h/Tag).', FIELD_HINT_STYLES));
    const textarea = document.createElement('textarea');
    textarea.className = FORM_INPUT_CLASSES;
    textarea.rows = 3;
    textarea.spellcheck = false;
    textarea.setAttribute('aria-label', 'Schätzungs-Muster');
    textarea.value = String(expSetting('estimatePatterns', DEFAULT_ESTIMATE_PATTERNS));
    applyStyles(textarea, Object.assign({}, EXPERIMENT_INPUT_STYLES, {fontFamily: 'monospace', fontSize: '0.8rem', resize: 'none', fieldSizing: 'content', minHeight: '3.5rem'}));
    group.list.appendChild(textarea);

    const footer = document.createElement('div');
    applyStyles(footer, {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem'});
    const status = createTextSpan('', {fontSize: '0.8rem'});
    status.setAttribute('role', 'status');
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'Auf Standard zurücksetzen';
    reset.className = 'ambient-btn btn gl-button btn-default btn-default-tertiary btn-sm';
    footer.appendChild(status);
    footer.appendChild(reset);
    group.list.appendChild(footer);

    function validate() {
      const value = textarea.value.trim();
      const parsed = parseEstimatePatterns(value);
      const isDefault = !value || value === DEFAULT_ESTIMATE_PATTERNS;
      if (parsed.errors.length) {
        status.textContent = parsed.errors.length + ' ungültig (ignoriert): ' + parsed.errors.join(' | ');
      } else {
        status.textContent = value ? parsed.patterns.length + ' Muster gültig' + (isDefault ? ' · Standard' : '') : 'Leer · Standard-Muster aktiv';
      }
      status.style.color = parsed.errors.length ? SETTINGS_DANGER : SETTINGS_SUCCESS;
      reset.style.display = isDefault ? 'none' : '';
    }

    function save(value) {
      saveExperiment('estimatePatterns', value === DEFAULT_ESTIMATE_PATTERNS ? '' : value);
      applyExperimentChange();
      validate();
    }

    textarea.addEventListener('input', validate);
    textarea.addEventListener('change', function () {
      save(textarea.value.trim());
      flashSaved(textarea);
    });
    reset.addEventListener('click', function () {
      textarea.value = DEFAULT_ESTIMATE_PATTERNS;
      save(DEFAULT_ESTIMATE_PATTERNS);
    });
    validate();
    return group.element;
  }

  function createExperimentsTab(projectSettings, onCountChanged) {
    const panel = document.createElement('div');
    applyStyles(panel, TAB_PANEL_STYLES);
    panel.appendChild(createTextSpan('Ideen im Test. Standardmäßig aus, wirken sofort auf dem Board und können sich noch ' +
      'ändern oder wieder verschwinden.', {
      padding: '0.7rem 0.9rem',
      borderRadius: '8px',
      background: SETTINGS_STRONG_BACKGROUND,
      fontSize: '0.85rem',
      lineHeight: '1.45'
    }));

    // Zusatz-Buttons erscheinen unter ihrem Schalter, solange das Experiment an ist
    const extraActions = {
      expConfigLink: function () {
        return createExperimentButton('Konfig-Link kopieren', 'Projekt-Konfiguration als Link teilen', function () {
          copyConfigLink(projectSettings);
        });
      }
    };

    function countOn() {
      let count = 0;
      EXPERIMENT_MENU.forEach(function (group) {
        group.items.forEach(function (item) {
          if (isExp(item[0])) count += 1;
        });
      });
      return count;
    }

    EXPERIMENT_MENU.forEach(function (group) {
      const settingsGroup = createSettingsGroup(group.title, '', {key: 'fold:exp:' + group.title, open: false});
      group.items.forEach(function (item) {
        const key = item[0];
        let action = null;
        settingsGroup.list.appendChild(makeSwitch(t(item[1]), isExp(key), function (val) {
          saveExperiment(key, val);
          setTimeout(applyExperimentChange, 120); // nach dem Paint, damit der Schalter sofort umspringt
          if (action) action.style.display = val ? 'flex' : 'none';
          onCountChanged(countOn());
        }, {desc: item[2], where: 'Beta'}));
        if (extraActions[key] && projectSettings) {
          action = document.createElement('div');
          action.className = 'ambient-row-extra';
          applyStyles(action, {display: isExp(key) ? 'flex' : 'none', padding: '0 1rem 0.8rem'});
          action.appendChild(extraActions[key]());
          settingsGroup.list.appendChild(action);
        }
      });
      panel.appendChild(settingsGroup.element);
    });
    onCountChanged(countOn());
    return panel;
  }

  // Pro Board: Boards ohne Schätzungen (z. B. Deli) bekommen sonst auf jeder Karte ein rotes „? SP“
  function createBoardEstimateSection(projectSettings) {
    const card = createPanelCard('Schätzungen');
    const toggle = makeSwitch('Schätzung als Badge auf diesem Board', projectSettings.estimateEnabled !== false, function (value) {
      projectSettings.estimateEnabled = value;
      writeProjectConfigEntry(projectSettings.projectKey, {estimateEnabled: value});
      applyExperimentChange();
    }, {desc: 'Aus, wenn dieses Board keine SP/Timeboxen nutzt. Der globale Schalter liegt unter Anzeige → Board-Karten.'});
    toggle.style.margin = '0 -1.1rem';
    card.element.appendChild(toggle);
    return card.element;
  }

  // Pro Board: wie weit die Closed-Spalte zurückschaut (wirkt nur, wenn ihr Auge an ist)
  function createClosedDaysSection(projectSettings) {
    const card = createPanelCard('Closed-Spalte: Zeitraum');
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = String(CLOSED_DAYS_MAX);
    input.step = '1';
    input.setAttribute('aria-label', 'Tage zurück in der Closed-Spalte');
    input.className = FORM_INPUT_CLASSES;
    applyStyles(input, EXPERIMENT_INPUT_STYLES);
    input.value = String(projectSettings.closedDays || CLOSED_DAYS_DEFAULT);
    input.addEventListener('change', function () {
      const days = clampClosedDays(input.value);
      input.value = String(days);
      projectSettings.closedDays = days;
      writeProjectConfigEntry(projectSettings.projectKey, {closedDays: days});
      if (rescanHook) rescanHook();
    });
    const daysRow = document.createElement('div');
    applyStyles(daysRow, {display: 'flex', alignItems: 'center', gap: '0.5rem'});
    daysRow.appendChild(createTextSpan('Nur Tickets der letzten', {fontSize: '0.9rem'}));
    input.style.width = '5rem';
    daysRow.appendChild(input);
    daysRow.appendChild(createTextSpan('Tage', {fontSize: '0.9rem'}));
    card.element.appendChild(daysRow);
    card.element.appendChild(createTextSpan('Ist das Auge der Closed-Spalte an, läuft das Script nur auf Tickets, die in ' +
      'so vielen Tagen geschlossen wurden (1–' + CLOSED_DAYS_MAX + ').', FIELD_HINT_STYLES));
    return card.element;
  }

  // Pro Board: Label(s) der inoffiziellen Closed-Spalte (z. B. „Closed this sprint“): zählen für die Finanzwerte wie geschlossene Tickets
  function createDoneLabelsSection(projectSettings) {
    const card = createPanelCard('Inoffizielle Closed-Spalte');
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Closed this sprint';
    input.setAttribute('aria-label', 'Label der inoffiziellen Closed-Spalte');
    input.className = FORM_INPUT_CLASSES;
    applyStyles(input, EXPERIMENT_INPUT_STYLES);
    input.value = projectSettings.doneLabels.join(', ');
    input.addEventListener('change', function () {
      projectSettings.doneLabels = parseDoneLabels(input.value);
      input.value = projectSettings.doneLabels.join(', ');
      writeProjectConfigEntry(projectSettings.projectKey, {doneLabels: projectSettings.doneLabels.join(', ')});
      if (rescanHook) rescanHook();
    });
    card.element.appendChild(input);
    card.element.appendChild(createTextSpan('Welches Label ersetzt bei euch die Closed-Spalte (Tickets, die offen bleiben, aber fertig sind)? ' +
      'Mehrere kommagetrennt. Solche Tickets zählen wie geschlossene; als Datum gilt ihr letztes Update.', FIELD_HINT_STYLES));
    return card.element;
  }

  // Projektseite des Portals laden und Rollen + Tagessatz auslesen (Login-Session des Browsers, kein Token)
  function fetchProjectPeople(projectSettings) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !projectSettings.projectId) return Promise.reject({message: 'Portal-URL und Projekt-ID fehlen'});
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: base + '/management/project/detail/' + encodeURIComponent(String(projectSettings.projectId)) + '/',
        withCredentials: true,
        timeout: PORTAL_REQUEST_TIMEOUT_MS,
        onload: function (response) {
          if (response.status !== 200) return reject({message: 'Portal antwortet mit ' + response.status});
          if (looksLikeLoginPage(response)) return reject({message: 'Portal verlangt Login'});
          const people = parseProjectPeopleFromHtml(response.responseText);
          if (!people.length) return reject({message: 'Keine Personentabelle (Name/Role/daily rate) gefunden'});
          resolve(people);
        },
        onerror: function () { reject({message: 'Netzwerkfehler'}); },
        ontimeout: function () { reject({message: 'Zeitüberschreitung'}); }
      });
    });
  }

  // „Internal“/„Intern“ ja, „International“ nein
  function isInternalCategory(text) {
    return /^\s*intern(al|e|es)?\s*$/i.test(text || '');
  }

  // Portal-Kategorie des Projekts (Zeile „Category“ der Projektseite); true bei „Internal“
  function fetchProjectIsInternal(projectSettings) {
    const base = getPortalBaseUrl(projectSettings);
    if (!base || !projectSettings.projectId) return Promise.resolve(null);
    return fetchPortalPage('/management/project/detail/' + encodeURIComponent(String(projectSettings.projectId)) + '/', base).then(function (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const row = Array.from(doc.querySelectorAll('tr')).filter(function (tr) {
        return tr.cells.length === 2 && /^(category|kategorie)$/i.test(tr.cells[0].textContent.trim());
      })[0];
      return row ? isInternalCategory(row.cells[1].textContent) : null;
    }).catch(function () { return null; });
  }

  // Pro Board: Rollen aus dem Portal laden, interne €/h pro Rolle von Hand pflegen, intern/extern umschalten (nur lokal im Browser)
  function createCostRatesSection(projectSettings) {
    const card = createPanelCard('Kostensätze',
      'Gilt nur für dieses Projekt und liegt nur lokal. Ohne „Kosten anzeigen“ erscheint nichts davon auf dem Board (aus lassen bei Screenshare), die Einstellungen darunter sind dann ohne Wirkung.');
    const status = createTextSpan('', FIELD_HINT_STYLES);
    const warning = document.createElement('div'); // rote Prüfung: ohne Sätze zeigt die Karte nichts, das soll nicht lautlos bleiben
    warning.setAttribute('role', 'alert');
    warning.className = 'ambient-cost-warning';
    // Warnung klappt weich auf/zu (Höhe animiert), damit das Menü nicht springt
    const warnWrap = document.createElement('div');
    warnWrap.className = 'ambient-collapse';
    const warnInner = document.createElement('div');
    warnInner.className = 'ambient-collapse-inner';
    warnInner.appendChild(warning);
    warnWrap.appendChild(warnInner);
    const headBadge = createTextSpan('⚠ Sätze fehlen'); // bleibt sichtbar, wenn die Karte eingeklappt ist
    headBadge.className = 'ambient-cost-over';
    headBadge.hidden = true;
    card.head.appendChild(headBadge);
    const rateInputs = {}; // Rolle → Eingabefeld, zum Markieren fehlender Sätze
    const table = document.createElement('div');
    applyStyles(table, {display: 'flex', flexDirection: 'column', gap: '0.4rem'});

    // Eingaben wirken nach kurzer Tipppause (Debounce) auf Karten und Chip, beim Verlassen des Felds sofort
    function onTyped(input, apply) {
      let timer = null;
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(apply, 500);
      });
      input.addEventListener('change', function () {
        clearTimeout(timer);
        apply();
      });
    }

    function saveProject() {
      writeProjectConfigEntry(projectSettings.projectKey, {costMode: projectSettings.costMode, costPeople: projectSettings.costPeople, costShow: projectSettings.costShow, costSplit: projectSettings.costSplit, spPrice: projectSettings.spPrice, spPricing: projectSettings.spPricing, timeLimits: projectSettings.timeLimits, hoursPerSp: projectSettings.hoursPerSp, escalationLimits: projectSettings.escalationLimits});
      rerenderProgressFromCache();
      scheduleMilestoneChipRefresh();
      if (rescanHook) rescanHook();
    }

    // Gründe, warum bei „Kosten anzeigen“ nichts (oder nicht alles) auf den Karten erscheint
    function validate() {
      const problems = [];
      const rates = readInternalRates(projectSettings.projectKey);
      const internal = projectSettings.costMode !== 'external';
      const roles = projectSettings.costPeople.map(function (p) { return p.role; }).concat(projectSettings.costHistoryRoles).filter(function (r, i, all) { return all.indexOf(r) === i; });
      const missing = internal ? roles.filter(function (r) { return !(Number(rates[r]) > 0); }) : [];
      const noDaily = internal ? [] : roles.filter(function (r) { // extern: Rollen mit Personen, aber ohne Tagessatz
        const people = projectSettings.costPeople.filter(function (p) { return p.role === r; });
        return people.length && !people.some(function (p) { return p.daily > 0; });
      });
      if (noDaily.length) problems.push('Externer Satz fehlt für ' + noDaily.join(', ') + '. Buchungen dieser Rollen zählen nicht in die Kosten.');
      if (!projectSettings.costPeople.length) problems.push('Keine Rollen geladen: „Rollen aus Portal laden“ klicken.');
      if (missing.length) problems.push('Interner Satz fehlt für ' + missing.join(', ') + '. Buchungen dieser Rollen zählen nicht in die Kosten.');
      if (projectSettings.spPricing && !projectSettings.spPrice) problems.push('Story-Point-basierte Abrechnung: „Verkaufspreis pro SP“ muss gepflegt sein, sonst gibt es keinen Erlös und keinen Abstand zum SP-Preis.');
      Object.keys(rateInputs).forEach(function (role) {
        const bad = projectSettings.costShow && missing.indexOf(role) >= 0;
        if (bad) rateInputs[role].setAttribute('aria-invalid', 'true');
        else rateInputs[role].removeAttribute('aria-invalid');
      });
      headBadge.hidden = !(projectSettings.costShow && problems.length);
      if (projectSettings.costShow && problems.length) {
        warning.textContent = '';
        problems.forEach(function (text) { warning.appendChild(createTextSpan('⚠ ' + text)); });
        warnWrap.setAttribute('data-open', '');
      } else {
        warnWrap.removeAttribute('data-open'); // Text bleibt stehen, bis die Animation durch ist
      }
    }

    function renderTable() {
      table.textContent = '';
      Object.keys(rateInputs).forEach(function (role) { delete rateInputs[role]; });
      const rates = readInternalRates(projectSettings.projectKey);
      const roles = {};
      projectSettings.costPeople.forEach(function (p) { (roles[p.role] = roles[p.role] || []).push(p); });
      projectSettings.costHistoryRoles.forEach(function (r) { roles[r] = roles[r] || []; }); // Rollen aus der Level-Historie ohne Person im Projekt
      const names = Object.keys(roles).sort();
      if (!names.length) {
        table.appendChild(createTextSpan('Noch keine Rollen geladen.', FIELD_HINT_STYLES));
        validate();
        return;
      }
      names.forEach(function (role) {
        const row = document.createElement('div');
        applyStyles(row, {display: 'flex', alignItems: 'center', gap: '0.5rem'});
        const dailies = roles[role].map(function (p) { return p.daily; }).filter(function (d) { return d > 0; });
        const external = dailies.length ? Math.min.apply(null, dailies) / HOURS_PER_DAY : null;
        const label = document.createElement('span'); // Rolle, darunter die Personen, wegen denen sie geladen wurde
        applyStyles(label, {flex: '1 1 auto', minWidth: '0', overflowWrap: 'anywhere', display: 'flex', flexDirection: 'column'});
        label.appendChild(createTextSpan(role));
        label.appendChild(createTextSpan(roles[role].length ? roles[role].map(function (p) { return p.name; }).filter(function (n, i, all) { return all.indexOf(n) === i; }).join(', ') : 'aus der Level-Historie', FIELD_HINT_STYLES));
        let ext;
        if (external === null && roles[role].length) { // Portal nennt keinen Tagessatz (Rolle nur aus dem Profil): von Hand eintragen, gilt für alle Personen der Rolle
          ext = document.createElement('input');
          ext.type = 'number';
          ext.min = '0';
          ext.step = '0.5';
          ext.placeholder = '€/h extern';
          ext.setAttribute('aria-label', 'Externer Stundensatz für ' + role);
          ext.title = 'Das Portal nennt für diese Rolle keinen Tagessatz. Hier den externen €/h-Satz eintragen (Tagessatz = €/h × ' + HOURS_PER_DAY + ').';
          ext.className = FORM_INPUT_CLASSES;
          applyStyles(ext, EXPERIMENT_INPUT_STYLES);
          ext.style.width = '6.8rem';
          ext.style.flex = '0 0 auto';
          onTyped(ext, function () {
            const hourly = Number(ext.value);
            const daily = ext.value !== '' && Number.isFinite(hourly) && hourly > 0 ? hourly * HOURS_PER_DAY : null;
            projectSettings.costPeople = projectSettings.costPeople.map(function (p) { return p.role === role ? Object.assign({}, p, {daily: daily}) : p; });
            writeProjectConfigEntry(projectSettings.projectKey, {costPeople: projectSettings.costPeople});
            validate();
            rerenderProgressFromCache();
            scheduleMilestoneChipRefresh();
            if (rescanHook) rescanHook();
          });
        } else {
          ext = createTextSpan(external === null ? '—' : external.toLocaleString('de-DE', {maximumFractionDigits: 2}) + ' €/h extern', FIELD_HINT_STYLES);
          applyStyles(ext, {flex: '0 0 auto', width: '6.8rem', textAlign: 'right', whiteSpace: 'nowrap'}); // feste Spalte, kein Umbruch
        }
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.step = '0.5';
        input.placeholder = '€/h intern';
        input.value = rates[role] === undefined ? '' : String(rates[role]);
        input.setAttribute('aria-label', 'Interner Stundensatz für ' + role);
        input.className = FORM_INPUT_CLASSES;
        applyStyles(input, EXPERIMENT_INPUT_STYLES);
        input.style.width = '6.5rem';
        input.style.flex = '0 0 auto';
        onTyped(input, function () {
          const next = readInternalRates(projectSettings.projectKey);
          if (input.value === '' || !Number.isFinite(Number(input.value))) delete next[role];
          else next[role] = Number(input.value);
          writeInternalRates(projectSettings.projectKey, next);
          validate();
          rerenderProgressFromCache();
          scheduleMilestoneChipRefresh();
          if (rescanHook) rescanHook();
        });
        rateInputs[role] = input;
        [label, ext, input].forEach(function (el) { row.appendChild(el); });
        table.appendChild(row);
      });
      validate();
    }

    // Das Dashboard lädt Rollen nach: die Tabelle muss die neuen Rollen zeigen, sonst warnt die Prüfung vor Zeilen, die man nicht sieht
    const onPeopleChanged = function () {
      if (!card.element.isConnected) document.removeEventListener('ambient-cost-people', onPeopleChanged);
      else renderTable();
    };
    document.addEventListener('ambient-cost-people', onPeopleChanged);

    const load = document.createElement('button');
    load.type = 'button';
    load.textContent = 'Rollen aus Portal laden';
    load.className = 'ambient-btn btn gl-button btn-default btn-sm';
    load.addEventListener('click', function () {
      status.textContent = 'Lade …';
      fetchProjectPeople(projectSettings).then(function (people) {
        const extras = projectSettings.costPeople.filter(function (p) {
          return p.extra && !people.some(function (q) { return q.name === p.name; });
        });
        projectSettings.costPeople = people.concat(extras); // zusätzlich geladene Buchende (Dashboard) bleiben erhalten
        saveProject();
        renderTable();
        status.textContent = people.length + ' Personen geladen' + (projectSettings.costPeople.length > people.length ? ' (+' + (projectSettings.costPeople.length - people.length) + ' aus dem Finanz-Dashboard)' : '') + '.';
      }, function (reason) {
        status.textContent = 'Fehlgeschlagen: ' + ((reason && reason.message) || 'unbekannt');
      });
    });

    const loadRates = document.createElement('button');
    loadRates.type = 'button';
    loadRates.textContent = 'Sätze aus Admin laden';
    loadRates.className = 'ambient-btn btn gl-button btn-default btn-sm';
    loadRates.title = 'Liest die Level-Kostensätze (intern und extern) aus dem Django-Admin des Portals (nur mit Staff-Zugang) und trägt sie für die Rollen oben ein. Externe Sätze nur dort, wo das Portal-Projekt keinen Tagessatz nennt.';
    loadRates.addEventListener('click', function () {
      status.textContent = 'Lade Sätze aus dem Admin …';
      fetchAdminRates(projectSettings).then(function (admin) {
        const adminRates = admin.internal;
        const roles = projectSettings.costPeople.map(function (p) { return p.role; }).concat(projectSettings.costHistoryRoles).filter(function (r, i, all) { return r && all.indexOf(r) === i; });
        const next = readInternalRates(projectSettings.projectKey);
        let matched = 0;
        roles.forEach(function (role) {
          if (adminRates[role] > 0) { next[role] = adminRates[role]; matched += 1; }
        });
        writeInternalRates(projectSettings.projectKey, next);
        // externe Sätze nur dort, wo das Portal-Projekt keinen Tagessatz kennt (Personentabelle gewinnt)
        let externalFilled = 0;
        projectSettings.costPeople = projectSettings.costPeople.map(function (p) {
          if (p.daily > 0 || !(admin.external[p.role] > 0)) return p;
          externalFilled += 1;
          return Object.assign({}, p, {daily: admin.external[p.role] * HOURS_PER_DAY});
        });
        if (externalFilled) writeProjectConfigEntry(projectSettings.projectKey, {costPeople: projectSettings.costPeople});
        renderTable();
        validate();
        rerenderProgressFromCache();
        scheduleMilestoneChipRefresh();
        if (rescanHook) rescanHook();
        status.textContent = matched + ' von ' + roles.length + ' Rollen aus dem Admin eingetragen' + (matched < roles.length ? ' (Rest dort nicht gefunden, von Hand ergänzen)' : '') + (externalFilled ? '; externe Sätze für ' + externalFilled + ' Personen ergänzt' : '') + '.';
      }, function (reason) {
        status.textContent = 'Fehlgeschlagen: ' + ((reason && reason.message) || 'unbekannt');
      });
    });

    const external = makeSwitch('Mit externen Sätzen rechnen', projectSettings.costMode === 'external', function (value) {
      projectSettings.costMode = value ? 'external' : 'internal';
      saveProject();
      validate();
    }, {desc: 'An (Standard): Tagessatz aus dem Portal ÷ 8, so bleibt der Abstand zum Verkaufspreis pro SP vergleichbar (Querfinanzierung der Supportrollen steckt im Satz). Aus: interne €/h, nur für die interne Kostenrechnung.'});
    external.style.margin = '0 -1.1rem';

    const show = makeSwitch('Kosten anzeigen', projectSettings.costShow, function (value) {
      projectSettings.costShow = value;
      saveProject();
      validate();
      document.dispatchEvent(new Event('ambient-cost-show')); // Finanz-Button ein-/ausblenden
      show.dispatchEvent(new Event('ambient-rest-refresh'));
    }, {desc: 'Hauptschalter: Kosten, Marge und Break-even auf Karten, im Meilenstein-Chip und in den Spalten-Headern sowie das Finanz-Dashboard. Standard aus, damit nichts bei einem Screenshare auffällt.'});
    show.style.margin = '0 -1.1rem';

    // Anzeige des Ergebnisses: Dropdown statt Schalter; wirkt nur mit Erlös (SP-basierte Abrechnung)
    const split = document.createElement('div');
    split.className = 'ambient-setting-row';
    split.style.margin = '0 -1.1rem';
    split.appendChild(createRowText('Ergebnis anzeigen als', 'Nur mit SP-basierter Abrechnung (ohne Erlös gibt es nur Kosten). Auf der Karte und im Meilenstein-Chip.'));
    const splitSelect = createListbox('Ergebnis anzeigen als', [[0, 'Marge (+340 €)'], [1, 'Kosten / Erlös (722 € / 2.700 €)']]);
    splitSelect.value = projectSettings.costSplit ? 1 : 0;
    splitSelect.onChange(function () {
      projectSettings.costSplit = splitSelect.value === '1';
      saveProject();
    });
    split.appendChild(splitSelect.element);

    const priceRow = document.createElement('div');
    applyStyles(priceRow, {display: 'flex', alignItems: 'center', gap: '0.5rem'});
    const spPricingSwitch = makeSwitch('Story-Point-basierte Abrechnung', projectSettings.spPricing, function (value) {
      projectSettings.spPricing = value;
      updatePriceState();
      saveProject();
      validate();
    }, {desc: 'Ja: Erlös je Ticket = SP × Verkaufspreis pro SP, daraus Marge (intern) bzw. Abstand zum SP-Preis (extern) und Break-even; der Preis ist dann Pflicht. Nein: nur Kosten, Preisfeld ausgegraut.'});
    spPricingSwitch.style.margin = '0 -1.1rem';
    const priceInput = document.createElement('input');
    priceInput.type = 'number';
    priceInput.min = '0';
    priceInput.step = '1';
    priceInput.placeholder = '€ pro SP';
    priceInput.value = projectSettings.spPrice ? String(projectSettings.spPrice) : '';
    priceInput.setAttribute('aria-label', 'Verkaufspreis pro Story Point in Euro');
    priceInput.className = FORM_INPUT_CLASSES;
    applyStyles(priceInput, EXPERIMENT_INPUT_STYLES);
    priceInput.style.width = '6.5rem';
    onTyped(priceInput, function () {
      projectSettings.spPrice = Number(priceInput.value) > 0 ? Number(priceInput.value) : null;
      saveProject();
      validate();
    });
    priceRow.appendChild(createTextSpan('Verkaufspreis (VP) pro SP', {flex: '1 1 auto'}));
    priceRow.appendChild(priceInput);
    priceRow.appendChild(createTextSpan('€', FIELD_HINT_STYLES));
    // Gewichtung der SP in PO Review für Voll-€/SP gesamt und die Verkauft-Kachel (wie im Project Memory); 0 = PO Review zählt nicht
    const reviewRow = document.createElement('div');
    applyStyles(reviewRow, {display: 'flex', alignItems: 'center', gap: '0.5rem'});
    const reviewInput = document.createElement('input');
    reviewInput.type = 'number';
    reviewInput.min = '0';
    reviewInput.max = '100';
    reviewInput.step = '5';
    reviewInput.placeholder = '0';
    reviewInput.value = String(projectSettings.poReviewWeight);
    reviewInput.title = 'Mit wie viel Prozent zählen SP offener Tickets mit dem Label „PO Review“ im Finanzen-Tab (Voll-€/SP gesamt, Verkauft-Kachel)? 0 = gar nicht, 100 = wie fertige.';
    reviewInput.setAttribute('aria-label', 'Gewichtung der SP in PO Review in Prozent');
    reviewInput.className = FORM_INPUT_CLASSES;
    applyStyles(reviewInput, EXPERIMENT_INPUT_STYLES);
    reviewInput.style.width = '6.5rem';
    onTyped(reviewInput, function () {
      projectSettings.poReviewWeight = clampPercent(reviewInput.value);
      writeProjectConfigEntry(projectSettings.projectKey, {poReviewWeight: projectSettings.poReviewWeight});
    });
    reviewRow.appendChild(createTextSpan('PO Review zählt anteilig', {flex: '1 1 auto'}));
    reviewRow.appendChild(reviewInput);
    reviewRow.appendChild(createTextSpan('%', FIELD_HINT_STYLES));
    function updatePriceState() { // ohne SP-Abrechnung ausgegraut
      reviewInput.disabled = !projectSettings.spPricing;
      reviewRow.style.opacity = projectSettings.spPricing ? '1' : '0.45';
      priceInput.disabled = !projectSettings.spPricing;
      priceRow.style.opacity = projectSettings.spPricing ? '1' : '0.45';
      splitSelect.disabled = !projectSettings.spPricing;
      split.style.opacity = projectSettings.spPricing ? '1' : '0.45';
    }
    updatePriceState();

    const actions = document.createElement('div');
    applyStyles(actions, {display: 'flex', flexDirection: 'column', gap: '0.6rem'});
    const buttonRow = document.createElement('div'); // zwei gleich breite Buttons, Status darunter (kein Umbruch neben den Buttons)
    applyStyles(buttonRow, {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem'});
    [load, loadRates].forEach(function (b) { applyStyles(b, {width: '100%', whiteSpace: 'nowrap', padding: '0.4rem 0.6rem'}); buttonRow.appendChild(b); });
    actions.appendChild(buttonRow);
    actions.appendChild(status);
    // Zeitabrechnung: Karte zeigt gebuchte Stunden gegen das SP-Limit (Escalation-Limits des Portals, sonst Standard-h pro SP)
    const limitBox = document.createElement('div');
    applyStyles(limitBox, {display: 'flex', flexDirection: 'column', gap: '0.5rem', transition: 'opacity .2s ease'});
    const hoursRow = document.createElement('div');
    applyStyles(hoursRow, {display: 'flex', alignItems: 'center', gap: '0.5rem'});
    const hoursInput = document.createElement('input');
    hoursInput.type = 'number';
    hoursInput.min = '0.5';
    hoursInput.step = '0.5';
    hoursInput.value = String(projectSettings.hoursPerSp);
    hoursInput.setAttribute('aria-label', 'Standard-Stunden pro Story Point');
    hoursInput.className = FORM_INPUT_CLASSES;
    applyStyles(hoursInput, EXPERIMENT_INPUT_STYLES);
    hoursInput.style.width = '6.5rem';
    onTyped(hoursInput, function () {
      projectSettings.hoursPerSp = Number(hoursInput.value) > 0 ? Number(hoursInput.value) : DEFAULT_HOURS_PER_SP;
      saveProject();
    });
    hoursRow.appendChild(createTextSpan('Standard: Stunden pro SP', {flex: '1 1 auto'}));
    hoursRow.appendChild(hoursInput);
    hoursRow.appendChild(createTextSpan('h', FIELD_HINT_STYLES));
    const limitStatus = createTextSpan('', FIELD_HINT_STYLES);
    const limitLoad = document.createElement('button');
    limitLoad.type = 'button';
    limitLoad.textContent = 'Limits aus Portal laden';
    limitLoad.className = 'ambient-btn btn gl-button btn-default btn-sm';
    applyStyles(limitLoad, {width: '100%', whiteSpace: 'nowrap'});
    limitLoad.title = 'Liest die Escalation-Limits dieses Projekts (Portal: Ticket-Story-Points, Warn- und Eskalationsstunden je SP).';
    function describeLimits() {
      limitStatus.textContent = projectSettings.escalationLimits.length
        ? projectSettings.escalationLimits.filter(function (e) { return e.limit > 0; }).length + ' Stufen aus dem Portal (' + projectSettings.escalationLimits.filter(function (e) { return e.limit > 0; }).map(function (e) { return e.sp + ' SP: ' + e.limit + ' h'; }).join(', ') + '). Dazwischen wird linear gerechnet.'
        : 'Keine Limits geladen: es gilt der Standard (SP × Stunden pro SP).';
    }
    function loadLimits() {
      limitStatus.textContent = 'Lade Limits …';
      fetchEscalationLimits(projectSettings).then(function (table) {
        projectSettings.escalationLimits = table;
        saveProject();
        describeLimits();
        if (!table.length) limitStatus.textContent = 'Im Portal sind keine Limits gepflegt: es gilt der Standard (SP × Stunden pro SP).';
      }, function (reason) {
        limitStatus.textContent = 'Fehlgeschlagen: ' + ((reason && reason.message) || 'unbekannt');
      });
    }
    limitLoad.addEventListener('click', loadLimits);
    limitBox.appendChild(hoursRow);
    limitBox.appendChild(limitLoad);
    limitBox.appendChild(limitStatus);
    describeLimits();
    function updateLimitState() {
      limitBox.style.opacity = projectSettings.timeLimits ? '1' : '0.45';
      limitBox.style.pointerEvents = projectSettings.timeLimits ? '' : 'none';
      hoursInput.disabled = !projectSettings.timeLimits;
    }
    const timeSwitch = makeSwitch('Zeitabrechnung mit SP-Limit', projectSettings.timeLimits, function (value) {
      projectSettings.timeLimits = value;
      updateLimitState();
      saveProject();
      if (value && !projectSettings.escalationLimits.length) loadLimits();
    }, {desc: 'Kundenprojekt nach Zeit: die Karte zeigt gebuchte Stunden / maximale Stunden für die SP (gelb ab der Warnschwelle, rot ab dem Eskalationslimit) und einen Limit-Strich im Balken. Hat Vorrang vor der Marge.'});
    timeSwitch.style.margin = '0 -1.1rem';
    updateLimitState();

    // Reihenfolge: Hauptschalter, dann Berechnung (Modus, Sätze), Abrechnung (SP, VP), Darstellung; ohne „Kosten anzeigen“ ist der Rest abgeblendet
    const ratesHint = createTextSpan('Rollen und Tagessatz (extern) kommen aus der Portal-Projektseite. Die internen €/h trägst du von Hand ein oder holst sie aus dem Admin.', FIELD_HINT_STYLES);
    const rest = document.createElement('div');
    applyStyles(rest, {display: 'flex', flexDirection: 'column', gap: '0.8rem', transition: 'opacity .2s ease'});
    rest.setAttribute('data-ambient-cost-rest', '');
    // Internes Projekt (Portal-Kategorie): Verkaufs- und Abrechnungsoptionen ausgegraut, mit Begründung
    const internalNote = createTextSpan('Internes Projekt laut Portal: es wird nichts verkauft, deshalb zählen hier nur interne Kosten. Sätze extern, Story-Point-Abrechnung, Zeitlimit und Ergebnis-Darstellung sind ausgegraut.', FIELD_HINT_STYLES);
    internalNote.hidden = true;
    const sellingControls = [external, spPricingSwitch, priceRow, reviewRow, timeSwitch, limitBox, split];
    function updateInternalState() {
      const internal = Boolean(projectSettings.projectInternal);
      internalNote.hidden = !internal;
      sellingControls.forEach(function (el) {
        el.inert = internal;
        if (internal) el.style.opacity = '0.45';
        else if (el === priceRow || el === reviewRow) updatePriceState();
        else if (el === limitBox) updateLimitState();
        else el.style.opacity = '1';
      });
      if (!internal) updatePriceState();
    }
    fetchProjectIsInternal(projectSettings).then(function (internal) {
      if (internal === null || internal === Boolean(projectSettings.projectInternal)) return;
      projectSettings.projectInternal = internal;
      writeProjectConfigEntry(projectSettings.projectKey, {projectInternal: internal});
      updateInternalState();
      rerenderProgressFromCache();
      scheduleMilestoneChipRefresh();
    });
    [internalNote, external, ratesHint, table, actions, spPricingSwitch, priceRow, reviewRow, timeSwitch, limitBox, split].forEach(function (el) { rest.appendChild(el); });
    updateInternalState();
    function updateRestState() {
      applyStyles(rest, {opacity: projectSettings.costShow ? '1' : '0.45', pointerEvents: projectSettings.costShow ? '' : 'none'});
      rest.setAttribute('aria-disabled', String(!projectSettings.costShow));
    }
    updateRestState();
    show.addEventListener('ambient-rest-refresh', updateRestState);
    [show, warnWrap, rest].forEach(function (el) { card.element.appendChild(el); });
    renderTable();
    return card.element;
  }

  // Pro Board: verkaufte SP je Meilenstein pflegen (nur lokal im Browser) und einzeln ein-/ausblenden
  function createMilestoneSpSection(projectSettings) {
    const card = createPanelCard('Verkaufte SP',
      'Pro Meilenstein oder gesamt. Der Chip hinter den Breadcrumbs vergleicht sie mit den SP im Board. SP und Budget sind beide optional, eins von beiden genügt. Mit Budget in €: zählen die Kosten dagegen, bei „Gesamt“ inklusive aller Buchungen ohne Ticket. Nur lokal gespeichert.');
    const list = document.createElement('div');
    applyStyles(list, {display: 'flex', flexDirection: 'column', gap: '0.4rem'});

    function save() {
      writeProjectConfigEntry(projectSettings.projectKey, {
        milestoneSp: projectSettings.milestoneSp,
        milestoneSpFilterOnly: projectSettings.milestoneSpFilterOnly
      });
      if (rescanHook) rescanHook();
    }

    function createSoldInput(label, value, onChange) {
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.step = '0.5';
      input.value = String(value);
      input.setAttribute('aria-label', label);
      input.className = FORM_INPUT_CLASSES;
      applyStyles(input, EXPERIMENT_INPUT_STYLES);
      input.style.width = '5rem';
      input.addEventListener('change', function () { onChange(input.value); });
      return input;
    }

    function renderList() {
      list.textContent = '';
      projectSettings.milestoneSp.forEach(function (entry, index) {
        const row = document.createElement('div');
        applyStyles(row, {display: 'flex', alignItems: 'center', gap: '0.5rem'});
        const show = document.createElement('input');
        show.type = 'checkbox';
        show.checked = entry.show;
        show.title = 'Im Chip anzeigen';
        show.setAttribute('aria-label', milestoneSpLabel(entry) + ' anzeigen');
        show.addEventListener('change', function () {
          entry.show = show.checked;
          save();
        });
        const name = createTextSpan(milestoneSpLabel(entry) + (entry.members && entry.members.length ? ' (' + entry.members.join(' + ') + ')' : ''), {flex: '1 1 auto', minWidth: '0', overflowWrap: 'anywhere'});
        const sold = createSoldInput('Verkaufte SP für ' + milestoneSpLabel(entry), entry.sold || '', function (value) {
          if (!Number.isFinite(Number(value)) || (value === '' && !entry.budget)) return renderList();
          entry.sold = Number(value) || 0;
          save();
        });
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '✕';
        remove.title = 'Entfernen';
        remove.setAttribute('aria-label', milestoneSpLabel(entry) + ' entfernen');
        remove.className = 'ambient-btn btn gl-button btn-default btn-default-tertiary btn-sm';
        remove.addEventListener('click', function () {
          projectSettings.milestoneSp.splice(index, 1);
          save();
          renderList();
          renderPicker();
        });
        const budget = createSoldInput('Budget in € für ' + milestoneSpLabel(entry), entry.budget || '', function (value) {
          if (value !== '' && !(Number(value) > 0)) return renderList();
          entry.budget = value === '' ? null : Number(value);
          save();
        });
        budget.step = '100';
        budget.style.width = '6.5rem';
        budget.placeholder = 'Budget';
        [show, name, sold, createTextSpan('SP', FIELD_HINT_STYLES), budget, createTextSpan('€', FIELD_HINT_STYLES), remove].forEach(function (el) { row.appendChild(el); });
        list.appendChild(row);
      });
    }

    // Neuer Eintrag: Dropdown mit allen noch nicht eingetragenen Meilensteinen aus GitLab (aktive des Projekts und der Gruppe) plus „Gesamt“
    const addRow = document.createElement('div');
    applyStyles(addRow, {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem'});
    let knownMilestones = [];
    let picker = null;
    const pickerSlot = document.createElement('div');
    pickerSlot.style.flex = '1 1 9rem';
    pickerSlot.style.minWidth = '0';
    function renderPicker() {
      const taken = {};
      projectSettings.milestoneSp.forEach(function (entry) { taken[entry.name] = true; });
      const entries = [];
      if (!taken['']) entries.push(['', 'Gesamt (ganzes Projekt)']);
      knownMilestones.filter(function (title) { return !taken[title]; }).forEach(function (title) { entries.push([title, title]); });
      const none = !entries.length;
      picker = createListbox('Meilenstein, „Gesamt“ für das ganze Projekt', none ? [['', 'Alle Meilensteine eingetragen']] : entries);
      picker.disabled = none;
      picker.element.style.width = '100%';
      picker.element.querySelector('.ambient-listbox-btn').style.width = '100%';
      pickerSlot.textContent = '';
      pickerSlot.appendChild(picker.element);
    }
    const soldInput = createSoldInput('Verkaufte SP', '', function () {});
    soldInput.placeholder = 'SP';
    const budgetInput = createSoldInput('Budget in €', '', function () {});
    budgetInput.placeholder = 'Budget €';
    budgetInput.step = '100';
    budgetInput.style.width = '6.5rem';
    const add = document.createElement('button');
    add.type = 'button';
    add.textContent = '+';
    add.title = 'Hinzufügen';
    add.setAttribute('aria-label', 'Hinzufügen');
    add.className = 'ambient-btn btn gl-button btn-default btn-sm';
    add.addEventListener('click', function () {
      if (picker.disabled) return;
      const name = picker.value;
      const hasBudget = Number(budgetInput.value) > 0;
      if (!Number.isFinite(Number(soldInput.value)) || (soldInput.value === '' && !hasBudget)) return; // SP darf fehlen, wenn ein Budget da ist
      const existing = projectSettings.milestoneSp.filter(function (entry) { return entry.name === name; })[0];
      if (existing) {
        if (soldInput.value !== '') existing.sold = Number(soldInput.value);
        if (hasBudget) existing.budget = Number(budgetInput.value);
      } else {
        projectSettings.milestoneSp.push({name: name, sold: Number(soldInput.value) || 0, show: true, budget: hasBudget ? Number(budgetInput.value) : null});
      }
      soldInput.value = '';
      budgetInput.value = '';
      save();
      renderList();
      renderPicker();
    });
    [soldInput, budgetInput].forEach(function (input) {
      input.addEventListener('keydown', function (event) { // Enter im SP-/Budget-Feld = Hinzufügen
        if (event.key === 'Enter') add.click();
      });
    });
    [pickerSlot, soldInput, budgetInput, add].forEach(function (el) { addRow.appendChild(el); });

    // Gruppen-Eintrag: mehrere Meilensteine zusammen verkauft (z. B. Gen1 + Gen2): ein Chip und eine Verkauft-Kachel über den ganzen Verkaufsumfang
    const groupRow = document.createElement('div');
    applyStyles(groupRow, {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem'});
    const groupName = document.createElement('input');
    groupName.type = 'text';
    groupName.placeholder = 'Gruppe, z. B. Verkauft';
    groupName.setAttribute('aria-label', 'Name der Gruppe');
    groupName.className = FORM_INPUT_CLASSES;
    applyStyles(groupName, EXPERIMENT_INPUT_STYLES);
    groupName.style.flex = '1 1 7rem';
    const groupMembers = document.createElement('input');
    groupMembers.type = 'text';
    groupMembers.placeholder = 'Meilensteine, z. B. Gen1 (MVP), Gen2';
    groupMembers.setAttribute('aria-label', 'Meilensteine der Gruppe, kommagetrennt');
    groupMembers.className = FORM_INPUT_CLASSES;
    applyStyles(groupMembers, EXPERIMENT_INPUT_STYLES);
    groupMembers.style.flex = '2 1 10rem';
    const groupAdd = document.createElement('button');
    groupAdd.type = 'button';
    groupAdd.textContent = '+ Gruppe';
    groupAdd.title = 'Gruppe hinzufügen: verkaufte SP = Summe der eingetragenen Meilensteine';
    groupAdd.className = 'ambient-btn btn gl-button btn-default btn-sm';
    groupAdd.addEventListener('click', function () {
      const name = groupName.value.trim();
      const members = parseDoneLabels(groupMembers.value); // kommagetrennte Liste wie bei den Labels
      if (!name || !members.length || projectSettings.milestoneSp.some(function (e) { return e.name === name; })) return;
      const sold = members.reduce(function (sum, m) {
        const e = projectSettings.milestoneSp.filter(function (x) { return x.name === m && !x.members.length; })[0];
        return sum + (e ? e.sold : 0);
      }, 0);
      projectSettings.milestoneSp.push({name: name, sold: sold, show: true, budget: null, members: members});
      groupName.value = '';
      groupMembers.value = '';
      save();
      renderList();
      renderPicker();
    });
    [groupName, groupMembers, groupAdd].forEach(function (el) { groupRow.appendChild(el); });

    const filterOnly = makeSwitch('Nur Chip des gefilterten Meilensteins', projectSettings.milestoneSpFilterOnly, function (value) {
      projectSettings.milestoneSpFilterOnly = value;
      save();
    }, {desc: 'Aus: ein Chip pro eingetragenem Meilenstein. An: nur der Chip des Meilensteins, nach dem das Board gerade gefiltert ist. „Gesamt“ bleibt immer sichtbar.'});
    filterOnly.style.margin = '0 -1.1rem';

    card.element.appendChild(list);
    card.element.appendChild(addRow);
    card.element.appendChild(groupRow);
    card.element.appendChild(filterOnly);
    renderList();
    renderPicker();
    if (projectSettings.projectPath) {
      glApi(projectSettings.projectPath, '/milestones?state=active&include_parent_milestones=true&per_page=100', 'Meilensteine')
        .then(function (milestones) {
          knownMilestones = (milestones || []).map(function (milestone) { return milestone.title; });
          renderPicker();
        }).catch(function (err) { warn('Meilenstein-Vorschläge nicht ladbar:', err); });
    }
    return card.element;
  }

  function createAgeHighlightSection(projectSettings) {
    const card = createPanelCard('Liegezeit hervorheben');
    const hint = createTextSpan('', FIELD_HINT_STYLES);
    card.element.appendChild(hint);
    const picker = createMultiselect('Spalten mit rotem Rahmen', 'Keine Label-Spalten gefunden',
      function (key) { return Boolean(ageHighlightLookup[key]); },
      function (key) {
        if (ageHighlightLookup[key]) delete ageHighlightLookup[key]; else ageHighlightLookup[key] = true;
        saveAgeHighlightLookup();
        document.querySelectorAll(SEL.boardList).forEach(updateColumnAgeAverage);
      });
    card.element.appendChild(picker.element);

    // Spalten erst beim Öffnen lesen – Board ist beim Toolbar-Aufbau evtl. noch nicht gerendert
    function refresh() {
      loadAgeHighlightLookup(projectSettings.projectKey);
      // Rahmen braucht die Verweildauer-Daten
      const enabled = isFeatureOn('columnAge');
      hint.textContent = enabled
        ? 'Tickets, die länger als der Spalten-Median liegen, bekommen in diesen Spalten einen roten Rahmen.'
        : 'Benötigt „Uhr im Karten-Footer“ im Tab Anzeige.';
      const seen = {};
      const entries = [];
      document.querySelectorAll(SEL.boardList).forEach(function (boardListElem) {
        const header = getBoardListHeaderElement(boardListElem);
        if (!header || !header.querySelector('.board-title-text .gl-label')) return; // Open/Closed ohne Label
        const text = getColumnLabelText(boardListElem, header);
        const key = normalizeLabelNameForMatching(text);
        if (!key || seen[key]) return;
        seen[key] = true;
        entries.push({key: key, text: text, disabled: !enabled});
      });
      picker.setOptions(entries);
    }

    return {element: card.element, refresh: refresh};
  }

  function createHoldLabelSection(projectSettings) {
    const card = createPanelCard('On-Hold-Labels');
    card.element.appendChild(createTextSpan('Tickets mit diesen Labels erscheinen ausgegraut. Ohne eigene Auswahl zählt jedes „On Hold“-Label.', FIELD_HINT_STYLES));
    let seenKeys = [];
    const picker = createMultiselect('Labels, die ausgegraut werden', 'Keine Labels auf den Karten gefunden',
      function (key) { return isHoldLabelKey(key); },
      function (key) {
        if (!holdLookup) { // erste eigene Auswahl: Standard-Treffer übernehmen
          holdLookup = {};
          seenKeys.forEach(function (k) { if (HOLD_LABEL_DEFAULT.test(k)) holdLookup[k] = true; });
        }
        if (holdLookup[key]) delete holdLookup[key]; else holdLookup[key] = true;
        saveHoldLookup();
        document.querySelectorAll(SEL.boardCard).forEach(applyHoldDimming);
      });
    card.element.appendChild(picker.element);

    // Labels erst beim Öffnen von den Karten lesen (Spalten-Labels stehen im Header, nicht in den Karten)
    function refresh() {
      loadHoldLookup(projectSettings.projectKey);
      const seen = {};
      document.querySelectorAll(SEL.boardCard + ' ' + SEL.cardLabel).forEach(function (label) {
        const text = normalizeWhitespace(label.textContent);
        const key = normalizeLabelNameForMatching(text);
        if (key && !seen[key]) seen[key] = text;
      });
      seenKeys = Object.keys(seen).sort();
      picker.setOptions(seenKeys.map(function (key) { return {key: key, text: seen[key]}; }));
    }

    return {element: card.element, refresh: refresh};
  }

  // Portal-Verbindung (Karte mit Status) und Ticket-Aktionen; Felder speichern per Autosave (onValuesChanged)
  function createProjectConfigSection(projectSettings, onValuesChanged) {
    const portal = createPanelCard('Portal-Verbindung', undefined, !(projectSettings.projectId && projectSettings.portalBaseUrl)); // offen, solange die Verbindung fehlt
    const pill = document.createElement('span');
    applyStyles(pill, {display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: '500'});
    pill.appendChild(createTextSpan('', {width: '8px', height: '8px', borderRadius: '50%', background: 'currentColor'}));
    const pillText = createTextSpan('');
    pill.appendChild(pillText);
    portal.head.appendChild(pill);
    const intro = createTextSpan('Zwei Angaben, dann erscheinen Fortschrittsbalken und Portal-Buttons auf den Karten. ' +
      'Zugangsdaten speichert das Script nie, nur die URL – lokal in deinem Browser.', FIELD_HINT_STYLES);
    portal.element.appendChild(intro);
    const stepNumbers = [];

    function createInputField(labelText, input, hintText, statusId, step) {
      const field = document.createElement('div');
      applyStyles(field, {display: 'flex', flexDirection: 'column', gap: '0.35rem'});
      const label = document.createElement('label');
      label.htmlFor = input.id;
      applyStyles(label, Object.assign({display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0'}, FIELD_LABEL_STYLES));
      if (step) {
        const number = createTextSpan(String(step), {
          width: '20px',
          height: '20px',
          borderRadius: '50%',
          background: SETTINGS_ACCENT,
          color: '#ffffff',
          fontSize: '0.7rem',
          alignItems: 'center',
          justifyContent: 'center'
        });
        number.setAttribute('aria-hidden', 'true');
        stepNumbers.push(number);
        label.appendChild(number);
      }
      label.appendChild(document.createTextNode(labelText));
      field.appendChild(label);
      input.className = FORM_INPUT_CLASSES;
      applyStyles(input, EXPERIMENT_INPUT_STYLES);
      field.appendChild(input);
      if (hintText) field.appendChild(createTextSpan(hintText, FIELD_HINT_STYLES));
      const status = document.createElement('div');
      status.id = statusId;
      status.setAttribute('role', 'alert');
      applyStyles(status, {fontSize: '0.78rem', color: '#f87171'});
      input.setAttribute('aria-describedby', statusId);
      input.addEventListener('input', function () {
        status.textContent = '';
        input.removeAttribute('aria-invalid');
        onValuesChanged();
      });
      field.appendChild(status);
      return {element: field, status: status};
    }

    const portalInput = document.createElement('input');
    portalInput.type = 'text';
    portalInput.id = 'ambient-portal-url';
    portalInput.placeholder = 'https://user-portal.arbeitgeber.com';
    portalInput.value = projectSettings.portalBaseUrl || '';
    portalUrlInputElement = portalInput;
    const portalField = createInputField('Portal-URL', portalInput,
      'Nur https://, ohne Benutzername/Passwort. Wird nur lokal gespeichert.', 'ambient-portal-status', 1);
    portalStatusElement = portalField.status;
    portal.element.appendChild(portalField.element);

    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'ambient-project-id';
    input.inputMode = 'numeric';
    input.placeholder = 'z. B. 4711';
    input.value = projectSettings.projectId || '';
    projectIdInputElement = input;
    const projectField = createInputField('Portal-Projekt-ID', input, '', 'ambient-project-status', 2);
    projectStatusElement = projectField.status;
    portal.element.appendChild(projectField.element);

    // Token ist global (nicht pro Board) und liegt in GM_*, nie in der Konfiguration oder im Export
    const tokenInput = document.createElement('input');
    // Kein type=password: ein Passwortfeld auf der Seite lässt Chrome/Passwortmanager GitLabs Suchfelder mit der
    // E-Mail befüllen. Maskiert wird per CSS.
    tokenInput.type = 'text';
    tokenInput.className = 'ambient-token-input';
    tokenInput.id = 'ambient-api-token';
    tokenInput.autocomplete = 'off';
    tokenInput.setAttribute('data-1p-ignore', '');
    tokenInput.setAttribute('data-lpignore', 'true');
    tokenInput.setAttribute('data-bwignore', 'true');
    tokenInput.setAttribute('data-form-type', 'other');
    tokenInput.placeholder = getApiToken() ? '••••••••  (gespeichert)' : 'Mitarbeiter-Token aus dem Portal';
    const tokenField = createInputField('Portal-API-Token', tokenInput,
      'Mitarbeiter-Token (nicht Projekt-Token). Mit Token nutzt das Script die API statt der Ticket-Detailseite; leer lassen und Speichern entfernt ihn. ' +
      'Liegt nur im Script-Speicher von Tampermonkey, geht nur an ' + PORTAL_API_ORIGIN + ' und fehlt in Export und Debug-Infos.',
      'ambient-api-token-status');
    tokenInput.addEventListener('change', function () {
      setApiToken(tokenInput.value.trim());
      tokenInput.value = '';
      tokenInput.placeholder = getApiToken() ? '••••••••  (gespeichert)' : 'Mitarbeiter-Token aus dem Portal';
      tokenField.status.style.color = SETTINGS_SUBTLE_TEXT;
      tokenField.status.textContent = getApiToken() ? 'Token gespeichert – Seite neu laden.' : 'Token entfernt.';
    });
    portal.element.appendChild(tokenField.element);

    // Boards, die bewusst ohne Portal laufen, sollen nicht bei jedem Laden warnen
    const warningToggle = makeSwitch('Warnung bei fehlender Portal-URL', projectSettings.portalWarning !== false, function (value) {
      projectSettings.portalWarning = value;
      writeProjectConfigEntry(projectSettings.projectKey, {portalWarning: value});
    }, {desc: 'Aus, wenn dieses Board kein Portal nutzt: dann kein gelber Hinweis-Toast mehr.'});
    warningToggle.style.margin = '0 -1.1rem';
    portal.element.appendChild(warningToggle);

    // Weitere Projekt-IDs unter einer Trennlinie, erst nach der Einrichtung sichtbar
    const extras = document.createElement('div');
    applyStyles(extras, {flexDirection: 'column', margin: '0.25rem -1.1rem -1rem', padding: '0.9rem 1.1rem 0.2rem', borderTop: SETTINGS_BORDER});
    const extraInput = document.createElement('input');
    extraInput.type = 'text';
    extraInput.id = 'ambient-extra-project-ids';
    extraInput.placeholder = 'z. B. 4712, 4713';
    extraInput.value = projectSettings.extraProjectIds || '';
    extraIdsInputElement = extraInput;
    const extraField = createInputField('Weitere Projekt-IDs', extraInput,
      'Für Tickets, die auch in anderen Portal-Projekten gebucht werden: kommagetrennt, höchstens 3, je ein eigener Balken.',
      'ambient-extra-ids-status');
    extraIdsStatusElement = extraField.status;
    extras.appendChild(extraField.element);
    portal.element.appendChild(extras);

    const actions = createPanelCard('Ticket-Aktionen im Merge Request',
      'Eine Zeile [Name] startet einen Button, die Zeilen darunter sind seine Quick Actions.');
    const actionsInput = document.createElement('textarea');
    actionsInput.rows = 2;
    actionsInput.setAttribute('aria-label', 'Ticket-Aktionen im MR');
    actionsInput.placeholder = '[Ticket abschließen]\n/unassign me\n/label ~"workflow::Done"\n/unlabel ~"workflow::Review"';
    actionsInput.value = projectSettings.ticketActions || '';
    actionsInput.className = FORM_INPUT_CLASSES;
    applyStyles(actionsInput, {padding: '0.5rem 0.6rem', fontSize: '0.85rem', fontFamily: 'monospace', resize: 'none', fieldSizing: 'content', minHeight: '3.5rem'});
    ticketActionsInputElement = actionsInput;
    actions.element.appendChild(actionsInput);
    // Vorschau der Buttons, die aus dem Text entstehen
    const actionsPreview = document.createElement('div');
    applyStyles(actionsPreview, {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem'});
    actions.element.appendChild(actionsPreview);

    function renderActionsPreview() {
      actionsPreview.textContent = '';
      actionsPreview.appendChild(createTextSpan('Ergibt:', {color: SETTINGS_SUBTLE_TEXT}));
      const parsed = parseTicketActions(actionsInput.value);
      if (!parsed.length) actionsPreview.appendChild(createTextSpan('keine Buttons', {color: SETTINGS_SUBTLE_TEXT}));
      parsed.forEach(function (action) {
        actionsPreview.appendChild(createTextSpan(action.label, {
          padding: '0.15rem 0.55rem',
          borderRadius: '6px',
          border: SETTINGS_BORDER,
          background: SETTINGS_STRONG_BACKGROUND
        }));
      });
    }

    actionsInput.addEventListener('input', function () {
      renderActionsPreview();
      onValuesChanged();
    });
    renderActionsPreview();

    function setConfigured(configured) {
      pillText.textContent = configured ? 'Verbunden · Projekt ' + projectSettings.projectId : 'Nicht eingerichtet';
      pill.style.color = configured ? SETTINGS_SUCCESS : 'var(--gl-text-color-warning, #c17d10)';
      intro.style.display = configured ? 'none' : '';
      warningToggle.style.display = configured ? 'none' : ''; // eingerichtet → Warnung kommt eh nicht
      extras.style.display = configured ? 'flex' : 'none';
      stepNumbers.forEach(function (el) {
        el.style.display = configured ? 'none' : 'inline-flex';
      });
      applyStyles(portal.element, {
        borderColor: configured ? 'var(--gl-border-color-default, #4c4b51)' : SETTINGS_ACCENT,
        boxShadow: configured ? 'none' : '0 0 0 3px rgba(31, 117, 203, 0.18)'
      });
    }

    return {portalCard: portal.element, actionsCard: actions.element, setConfigured: setConfigured};
  }



  /******************************************************************
   * Init
   ******************************************************************/

  // Eigene Einfügungen (Badges, Toolbar, Toasts) lösen sonst selbst wieder Scans aus
  function isOwnNode(node) {
    const id = node.id || '';
    const cls = typeof node.className === 'string' ? node.className : '';
    return id.indexOf('ambient-') === 0 || id === 'js-my-mr-links' || cls.indexOf('ambient-') !== -1;
  }

  function hasForeignAddedNodes(mutations) {
    for (let i = 0; i < mutations.length; i++) {
      const added = mutations[i].addedNodes;
      for (let j = 0; added && j < added.length; j++) {
        if (added[j].nodeType === 1 && !isOwnNode(added[j])) return true;
      }
    }
    return false;
  }

  // Board-Drag&Drop beschleunigen: GitLabs Sortable-Defaults (scrollSpeed 10, animation 200) lassen die Zielspalte
  // beim Ziehen kriechen. Sortable.option() wirkt zur Laufzeit; neu gemountete Spalten holt der nächste Scan nach.
  function tuneBoardSortables() {
    if (!showEnabled) return;
    document.querySelectorAll('.board-list').forEach(function (el) {
      const key = Object.keys(el).find(function (k) { return /^Sortable\d+/.test(k); });
      const sortable = key && el[key];
      if (!sortable || !sortable.option || sortable.option('scrollSpeed') >= 300) return;
      sortable.option('scrollSpeed', 300);
      sortable.option('scrollSensitivity', 120);
      sortable.option('animation', 0);
    });
  }

  let boardDragging = false;

  function init() {
    // immer ausgeben (unabhängig von Debug): unterscheidet „nicht injiziert“ von „gestartet, aber fehlgeschlagen“
    console.log(LOG_PREFIX, 'v' + SCRIPT_VERSION + ' injiziert auf', window.location.href);
    log('Userscript gestartet, URL:', window.location.href);

    if (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version !== SCRIPT_VERSION) {
      warn('SCRIPT_VERSION (' + SCRIPT_VERSION + ') passt nicht zu @version (' + GM_info.script.version + ')');
    }

    if (isMergeRequestPage()) {
      log('Merge-Request-Seite erkannt; starte MR-Progress-Injection.');
    }

    const projectSettings = getProjectSettings();
    if (!projectSettings) {
      warn('Keine projectSettings – Script beendet sich.');
      return;
    }

    log('projectKey:', projectSettings.projectKey, 'projectPath:', projectSettings.projectPath);

    currentScanContext = {projectSettings: projectSettings};
    ensureStylesheet(); // vor allem, was einen Toast zeigen kann
    installNoTriggerGuard();
    importConfigFromLocationHash(projectSettings);
    maybeShowApiTokenNag();
    window.addEventListener('pagehide', flushProgressCache);
    createToolbar(projectSettings);
    createMrLinksBar();

    scheduleReleaseCheck();
    applyShowFlagToAllBadges();
    applyShowFlagToDetailBadges();

    // Alle Scans laufen über einen einzigen, entprellten Einstieg; MR-Seite oder Board wird zur Laufzeit bestimmt
    function runScans() {
      // GitLab (Vue) kann den Toolbar-Container neu rendern und die Toolbar mitnehmen → neu aufbauen
      if (!document.getElementById('ambient-progress-toolbar')) {
        createToolbar(projectSettings);
      }
      repositionToolbarIfNeeded();
      repositionMrLinksIfNeeded();
      tuneBoardSortables();
      updateMilestoneSpChip(projectSettings);
      if (isFeatureOn('splitLabels')) {
        applySplitLabels(document.body); // einziger Durchlauf: Board-Header und -Karten, Issue-Detail, Drawer, MR-Seite
      }
      if (isFeatureOn('estimateBadge')) {
        applyEstimateBadges(); // Issue-Detail/-Drawer, MR-Seite (Karten in scanBoard)
      }
      if (isMergeRequestPage()) {
        scanMergeRequestPage(projectSettings);
      } else {
        scanBoard(projectSettings);
        scanIssueDetail(projectSettings);
      }
    }

    let scanTimer = null;

    function scheduleScan() {
      if (scanTimer || boardDragging) return; // während des Ziehens nicht scannen (Ghost-Nodes), dragend holt nach
      scanTimer = setTimeout(function () {
        scanTimer = null;
        runScans();
      }, SCAN_DEBOUNCE_MS);
    }

    rescanHook = scheduleScan;
    document.addEventListener('dragstart', function () { boardDragging = true; }, true);
    document.addEventListener('dragend', function () { boardDragging = false; scheduleScan(); }, true);
    maybeRunAutoSelftest();

    let initialScanDone = false;

    function tryInitialScan() {
      if (initialScanDone) return;
      initialScanDone = true;
      log('Initialer Scan');
      runScans();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tryInitialScan);
    } else {
      tryInitialScan();
    }

    if (!document.body) {
      log('document.body nicht verfügbar; MutationObserver wird nicht gestartet.');
      return;
    }

    // Immer auf body beobachten: .boards-app kann bei Board-Wechseln neu gemountet werden
    new MutationObserver(function (mutations) {
      if (hasForeignAddedNodes(mutations)) {
        scheduleScan();
      }
    }).observe(document.body, {childList: true, subtree: true});

    // GitLab-Theme-Wechsel zur Laufzeit: Farben der Toolbar folgen per CSS-Variable, nur den Dark-Mode-Cache verwerfen
    new MutationObserver(function () {
      darkModeCache = null;
    }).observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'data-theme']});
  }

  // Muss nach allen Deklarationen laufen (sonst TDZ); ein defekter Cache darf das Skript nicht lahmlegen
  try {
    hydrateProgressCacheFromStorage();
  } catch (e) {
    console.warn(LOG_PREFIX, 'Cache konnte nicht geladen werden', e);
  }
  init();
})
();
