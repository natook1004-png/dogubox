
  // =====================================================================
  if (T[TOOL]) {
    try { T[TOOL](); }
    catch (e) { root.appendChild(h('p', { class: 'yi-msg err', text: '도구를 시작하지 못했습니다. 브라우저를 최신으로 업데이트한 뒤 다시 시도하세요.' })); if (window.console) console.error(e); }
  }
})();
