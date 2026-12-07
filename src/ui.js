/* 界面控制：加载页、按钮、提示 */
export function createUI(handlers = {}) {
  const loader = document.getElementById('loader');
  const fill = document.getElementById('loader-fill');
  const tip = loader?.querySelector('.loader-tip');
  const toastEl = document.getElementById('toast');
  const btnCeremony = document.getElementById('btn-ceremony');
  const btnSnow = document.getElementById('btn-snow');
  const btnReset = document.getElementById('btn-reset');

  let toastTimer = null;
  let progress = 0;

  const setProgress = (v) => {
    progress = Math.max(progress, v);
    if (fill) fill.style.width = `${Math.round(progress * 100)}%`;
  };

  const toggleBusy = (busy) => {
    if (!btnCeremony) return;
    btnCeremony.classList.toggle('is-busy', busy);
    btnCeremony.querySelector('.btn-label').textContent = busy ? '点亮中 …' : '点亮圣诞树';
  };

  const toast = (msg, duration = 2600) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), duration);
  };

  const hideLoader = (delay = 350) => {
    setProgress(1);
    setTimeout(() => {
      loader?.classList.add('is-done');
      setTimeout(() => { if (loader) loader.style.display = 'none'; }, 1200);
    }, delay);
  };

  const setSnowActive = (on) => {
    if (!btnSnow) return;
    btnSnow.classList.toggle('is-active', on);
    btnSnow.classList.toggle('is-off', !on);
  };

  if (btnCeremony && handlers.onCeremony) btnCeremony.addEventListener('click', handlers.onCeremony);
  if (btnSnow && handlers.onSnow) btnSnow.addEventListener('click', handlers.onSnow);
  if (btnReset && handlers.onReset) btnReset.addEventListener('click', handlers.onReset);

  return {
    setProgress,
    hideLoader,
    toast,
    setSnowActive,
    toggleBusy,
    setTip(text) { if (tip) tip.textContent = text; },
    fail(message) {
      if (tip) tip.textContent = message;
      const bar = document.querySelector('.loader-bar');
      if (bar) bar.style.opacity = '0.3';
    },
  };
}
