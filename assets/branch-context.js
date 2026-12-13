/**
 * 도구박스 브랜치(사업부) 컨텍스트 관리 모듈 (이슈 #325)
 * URL 파라미터 ?branch= 및 localStorage 연동, 브랜치 전환 시 branchchange 이벤트 발생
 */
(function() {
  'use strict';

  var STORAGE_KEY = 'dogubox_branch_current';

  function getUrlBranch() {
    try {
      var params = new URLSearchParams(window.location.search);
      var b = params.get('branch');
      return b && b.trim() ? b.trim() : null;
    }
    catch (e) {
      return null;
    }
  }

  function getStoredBranch() {
    try {
      return localStorage.getItem(STORAGE_KEY) || 'main';
    }
    catch (e) {
      return 'main';
    }
  }

  function setStoredBranch(branch) {
    try {
      localStorage.setItem(STORAGE_KEY, branch);
    }
    catch (e) {}
  }

  function updateUrlParam(branch) {
    try {
      var url = new URL(window.location.href);
      if (branch && branch !== 'main') {
        url.searchParams.set('branch', branch);
      } else {
        url.searchParams.delete('branch');
      }
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', url.toString());
      }
    }
    catch (e) {}
  }

  var currentBranch = getUrlBranch() || getStoredBranch();

  // 전역 BranchContext 객체 노출
  window.BranchContext = {
    getBranch: function() {
      return currentBranch;
    },
    setBranch: function(branch, reload) {
      if (!branch) return;
      currentBranch = branch;
      setStoredBranch(branch);
      updateUrlParam(branch);
      var sel = document.getElementById('yh-branch-select');
      if (sel && sel.value !== branch) {
        sel.value = branch;
      }
      try {
        window.dispatchEvent(new CustomEvent('branchchange', { detail: { branch: branch } }));
      }
      catch (e) {}
      if (reload) {
        window.location.reload();
      }
    },
    scopedKey: function(baseKey) {
      return currentBranch === 'main' ? baseKey : (baseKey + '_' + currentBranch);
    }
  };

  // DOM 로드 후 헤더 셀렉터와 상태 동기화
  function initSelector() {
    var sel = document.getElementById('yh-branch-select');
    if (!sel) return;

    var exists = false;
    for (var i = 0; i < sel.options.length; i++) {
      if (sel.options[i].value === currentBranch) {
        exists = true;
        break;
      }
    }
    if (!exists && currentBranch) {
      var opt = document.createElement('option');
      opt.value = currentBranch;
      opt.textContent = currentBranch;
      sel.appendChild(opt);
    }

    sel.value = currentBranch;

    sel.addEventListener('change', function(e) {
      var val = e.target.value;
      window.BranchContext.setBranch(val, false);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSelector);
  } else {
    initSelector();
  }
})();
