/**
 * CORS Playground - アプリケーション制御
 * タブ切替、テーマ切替、アコーディオン機能を管理
 *
 * @file app.js
 * @description
 * - 依存関係ゼロのVanilla JavaScript実装
 * - IIFE（即時実行関数）によるスコープ分離
 * - localStorageによるテーマ設定の永続化
 */

// ========================================
// タブ切替システム
// ========================================

const SESSION_STATE_KEY = 'corspg-language-state-v1';
let pendingSessionState = null;
try {
  const storedSessionState = sessionStorage.getItem(SESSION_STATE_KEY);
  sessionStorage.removeItem(SESSION_STATE_KEY);
  if(storedSessionState){
    const parsed = JSON.parse(storedSessionState);
    if(parsed && parsed.version === 1) pendingSessionState = parsed;
  }
} catch(error) {
  pendingSessionState = null;
}
globalThis.CorsPendingSessionState = pendingSessionState;

/**
 * タブ切替機能の初期化
 *
 * @description
 * - data-tab属性に基づいてタブボタンとパネルを自動連携
 * - 拡張性：新しいタブを追加してもコード変更不要
 *
 * @algorithm
 * 1. タブとパネルの対応をアクセシビリティーツリーに反映
 * 2. クリック、方向キー、言語変更後の復元で同じ選択処理を使用
 *
 * @performance
 * - イベントデリゲーションは不要（現在は4タブ）
 * - 直接バインドの方がシンプルで読みやすい
 */
(function initTabs(){
  const list = document.querySelector('.tabs');
  const tabs = Array.from(list.querySelectorAll('.tab-btn'));
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'CORS Playground');

  function selectTab(selected){
    tabs.forEach((btn)=>{
      const active = btn === selected;
      const panel = document.getElementById(btn.dataset.tab);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });
  }

  tabs.forEach((btn, index)=>{
    const panel = document.getElementById(btn.dataset.tab);
    btn.id = btn.id || btn.dataset.tab + '-button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', btn.id);
    panel.tabIndex = 0;
    btn.addEventListener('click', ()=>selectTab(btn));
    btn.addEventListener('keydown', (event)=>{
      if(event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      let next;
      switch(event.key){
        case 'ArrowRight': next = (index + 1) % tabs.length; break;
        case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    });
  });

  const restoredTab = pendingSessionState && pendingSessionState.activeTab;
  selectTab(tabs.find((button)=>button.dataset.tab === restoredTab) || tabs[0]);
})();

// ========================================
// テーマ切替システム
// ========================================

/**
 * ダークモード/ライトモード切替機能
 *
 * @description
 * - ユーザーの選択をlocalStorageに保存
 * - ページリロード時の復元は js/theme-init.js が <head> で行う（最初の描画に間に合わせるため）
 * - CSS変数(:root.dark)と連携してテーマを切り替え
 *
 * @storage
 * Key: 'corspg-theme'
 * Value: 'light' | 'dark'
 *
 * @design_decision
 * - システムのprefers-color-schemeは使わず、ユーザーの明示的な選択を優先
 * - 教育ツールとして、意図的にテーマを切り替えられることが重要
 */
(function initTheme(){
  const key = 'corspg-theme';
  const root = document.documentElement;
  const btn = document.getElementById('themeToggle');

  /**
   * テーマを適用する
   * @param {string} mode - 'light' または 'dark'
   */
  function apply(mode){
    if(mode === 'dark'){
      root.classList.add('dark');
      btn.textContent = '☀️'; // ダークモード時は太陽アイコン（ライトモードへ切替を示唆）
    }else{
      root.classList.remove('dark');
      btn.textContent = '🌙'; // ライトモード時は月アイコン（ダークモードへ切替を示唆）
    }
    // 名前は「ダークモード」で固定し、いまダークかどうかを押下状態で読み上げに伝える
    btn.setAttribute('aria-pressed', String(mode === 'dark'));
  }

  // 保存したテーマは js/theme-init.js が <head> で <html> に付けている。
  // ここではその状態に合わせてアイコンをそろえるだけ
  apply(root.classList.contains('dark') ? 'dark' : 'light');

  // テーマ切替ボタンのクリックイベント
  btn.addEventListener('click', ()=>{
    // 現在のテーマを判定し、逆のテーマに切り替え
    const next = root.classList.contains('dark') ? 'light' : 'dark';
    try {
      localStorage.setItem(key, next);
    } catch (error) {
      // 保存できなくても、現在のページではテーマを切り替える
    }
    apply(next);
  });
})();

// ========================================
// ヘルプパネル制御
// ========================================

/**
 * ヘルプパネルの表示/非表示を切り替え
 *
 * @param {string} id - パネル要素のID
 *
 * data-help-target属性を持つbuttonから呼び出す。
 */
function toggleHelp(id, button){
  const panel = document.getElementById(id);
  if(panel){
    panel.classList.toggle('visible');
    button.setAttribute('aria-expanded', String(panel.classList.contains('visible')));
  }
}

document.querySelectorAll('[data-help-target]').forEach((button)=>{
  button.addEventListener('click', ()=>toggleHelp(button.dataset.helpTarget, button));
});

// ========================================
// アコーディオン制御
// ========================================

/**
 * アコーディオンの開閉を切り替え
 *
 * @param {string} contentId - アコーディオンコンテンツ要素のID
 *
 * @algorithm
 * 1. コンテンツ要素を取得
 * 2. 親の.accordion-card要素を検索
 * 3. .openクラスをトグル（CSS transitionが自動適用）
 *
 * @css_integration
 * - .accordion-card.open { ... } でスタイルが適用される
 * - max-height transitionによる滑らかなアニメーション
 *
 * data-accordion-target属性を持つbuttonから呼び出す。
 */
function toggleAccordion(contentId, button){
  const content = document.getElementById(contentId);
  if(content){
    // closest()でもっとも近い親の.accordion-card要素を検索
    const card = content.closest('.accordion-card');
    if(card){
      card.classList.toggle('open');
      button.setAttribute('aria-expanded', String(card.classList.contains('open')));
    }
  }
}

document.querySelectorAll('[data-accordion-target]').forEach((button)=>{
  button.addEventListener('click', ()=>toggleAccordion(button.dataset.accordionTarget, button));
});

// 両言語の同じ話題に共通の保存名を使い、日本語のみにある項目は往復時に復元する。
const pairedAccordions = new Map([['en-origin', 'basics-origin'], ['en-cors', 'request-types']]);
const japaneseOnly = ['basics-dom', 'basics-iframe', 'basics-security', 'cors-about', 'cors-glossary'];
const accordionKey = id => pairedAccordions.get(id) || id;
const openIds = new Set();
if(pendingSessionState && Array.isArray(pendingSessionState.openAccordions)){
  const knownIds = new Set([...japaneseOnly, ...pairedAccordions.values()]);
  for(const id of pendingSessionState.openAccordions){
    const key = accordionKey(id);
    if(knownIds.has(key)) openIds.add(key);
  }
  document.querySelectorAll('[data-accordion-target]').forEach((button)=>{
    if(openIds.has(accordionKey(button.dataset.accordionTarget)) && button.getAttribute('aria-expanded') !== 'true'){
      toggleAccordion(button.dataset.accordionTarget, button);
    }
  });
}

document.querySelectorAll('.language-link').forEach((link)=>{
  link.addEventListener('click', (event)=>{
    event.preventDefault();
    const activeTab = document.querySelector('.tab-btn.active');
    const openAccordions = Array.from(document.querySelectorAll('.accordion-card.open [data-accordion-target]'))
      .map((button)=>accordionKey(button.dataset.accordionTarget));
    if(document.documentElement.lang === 'en'){
      openAccordions.push(...japaneseOnly.filter((id)=>openIds.has(id)));
    }
    const scenario = globalThis.CorsSimulatorState
      ? globalThis.CorsSimulatorState.collectScenario()
      : null;
    try {
      sessionStorage.setItem(SESSION_STATE_KEY, JSON.stringify({
        version: 1,
        activeTab: activeTab ? activeTab.dataset.tab : 'tab-basics',
        openAccordions,
        scenario,
      }));
    } catch(error) {
      // 保存できない環境でも言語切替は続ける
    }
    const target = new URL(link.href, location.href);
    target.hash = location.hash;
    location.href = target.href;
  });
});

(function renderCurrentUrls(){
  const pageUrl = location.href.split('#', 1)[0];
  const values = {
    parentUrl1: pageUrl,
    parentUrl2: pageUrl,
    childUrl1: new URL('labs/iframe-safe.html', pageUrl).href,
    childUrl2: new URL('labs/iframe-sandboxed.html', pageUrl).href,
  };
  Object.entries(values).forEach(([id, value])=>{
    const element = document.getElementById(id);
    if(element) element.textContent = value;
  });
})();
