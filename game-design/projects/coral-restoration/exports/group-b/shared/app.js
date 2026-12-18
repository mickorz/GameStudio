/* ============================================================
   公共脚本：跨界面导航桥接 + toast 反馈
   - 在 prototype/index.html 的 iframe 中运行时：postMessage 通知父页切换
   - 直接双击打开单个界面时：同目录相对跳转
   ============================================================ */
(function(){
  function go(dest){
    if(window.parent && window.parent !== window){
      window.parent.postMessage({reefNav:dest},'*');
    }else{
      window.location.href = dest;
    }
  }

  /* 所有带 data-goto 属性的元素点击后跳转对应界面 */
  document.addEventListener('click',function(e){
    var t = e.target.closest('[data-goto]');
    if(t && !t.disabled){ go(t.getAttribute('data-goto')); }
  });

  var toastEl = null, toastTimer = null;
  function toast(msg){
    var stage = document.querySelector('.stage');
    if(!stage){ return; }
    if(!toastEl){
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      stage.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    /* 重新触发过渡 */
    toastEl.classList.remove('show');
    void toastEl.offsetWidth;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); },1900);
  }

  /* 暴露给各界面脚本使用 */
  window.reef = { go:go, toast:toast };
})();
