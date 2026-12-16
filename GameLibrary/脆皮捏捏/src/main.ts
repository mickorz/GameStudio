import { Game } from './core/Game.ts';
import { initDebugStudio } from './dev/DebugStudio.ts';

const container = document.getElementById('app') as HTMLDivElement;
const hint = document.getElementById('hint') as HTMLDivElement;
const timerEl = document.getElementById('timer') as HTMLDivElement;
const nameEl = document.getElementById('obj-name') as HTMLDivElement;
const scoreEl = document.getElementById('score') as HTMLDivElement;
const progressFill = document.getElementById('progress-fill') as HTMLDivElement;
const panelStart = document.getElementById('panel-start') as HTMLDivElement;
const panelResult = document.getElementById('panel-result') as HTMLDivElement;
const resultScore = document.getElementById('result-score') as HTMLDivElement;
const btnStart = document.getElementById('btn-start') as HTMLButtonElement;
const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;

const game = new Game(container);
await game.start();
const session = game.session;
// 调试引用：浏览器控制台可用 window.__game 做渲染对照实验
(window as unknown as { __game: Game }).__game = game;

// ?debug=1 启用实时调参工作台
if (location.search.includes('debug=1')) {
  void initDebugStudio(game);
}

// 首次按压后隐藏操作提示
window.addEventListener('pointerdown', () => hint.classList.add('hidden'), { once: true });

// HUD 刷新（低频：每 0.1 秒）
setInterval(() => {
  timerEl.textContent = session.timeLeft.toFixed(1);
  scoreEl.textContent = `捏碎 ${session.score}`;
  nameEl.textContent = session.running ? session.currentName : '';
  progressFill.style.width = `${Math.round(session.progress * 100)}%`;
}, 100);

btnStart.addEventListener('click', () => {
  game.audio.unlock();
  panelStart.classList.remove('show');
  session.start();
});

btnRestart.addEventListener('click', () => {
  game.audio.unlock();
  panelResult.classList.remove('show');
  session.start();
});

session.onScore = (score) => {
  scoreEl.textContent = `捏碎 ${score}`;
};

session.onFinish = (score) => {
  resultScore.textContent = String(score);
  panelResult.classList.add('show');
};
