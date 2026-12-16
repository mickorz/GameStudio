/**
 * ASMR 音效系统（V0.2 升级：借鉴 crispy-squishy-3d 对照实现）
 *
 * 升级点：
 * - 压缩器总线：所有音效经 DynamicsCompressor（threshold -10 knee 14 ratio 5），
 *   多音效叠加时响度统一不爆音
 * - 立体声像：按世界 x 坐标做 StereoPanner（限幅 ±0.85），碎裂有方位感
 * - iOS 解锁：playsinline 静音 wav 预播放，绕过移动端自动播放策略
 * - 新音效：crumble（持续碎裂轰鸣）、flakeTap（碎片落地轻响）
 *
 * 初始化流程：
 *
 * unlock()                   首次用户手势时调用
 *   ├─> iOS 静音音频预播放
 *   ├─> new AudioContext
 *   ├─> compressor -> masterGain -> destination 链路
 *   └─> 生成白噪声 buffer 供各音效复用
 * tap / crack / crunch / squish / pop / debris / jingle / crumble / flakeTap
 *   └─> 噪声或振荡器 + 滤波器 + 增益包络，随机音量音高避免机械重复
 */
export class ASMRAudioSystem {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private iosPlaybackUnlocked = false;
  muted = false;

  /** 首次用户交互时激活音频上下文 */
  unlock(): void {
    // iOS：先播一段静音 wav，解锁 HTMLAudio 播放权限
    if (!this.iosPlaybackUnlocked) {
      try {
        // 1 样本静音 wav 的 base64
        const wav = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
        const audio = new Audio();
        audio.setAttribute('playsinline', 'true');
        audio.setAttribute('webkit-playsinline', 'true');
        audio.preload = 'auto';
        audio.volume = 0.01;
        audio.src = wav;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => { this.iosPlaybackUnlocked = true; }).catch(() => {});
        } else {
          this.iosPlaybackUnlocked = true;
        }
      } catch { /* 解锁失败不阻塞 Web Audio */ }
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    // 压缩器总线：多音效叠加时响度统一
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.09;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.compressor.connect(this.master);
    this.master.connect(this.ctx.destination);
    // 1 秒白噪声，循环复用
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  private now(): number {
    return this.ctx!.currentTime;
  }

  /** 输出节点：可叠加立体声像（worldX 为世界坐标 x，映射到左右声道） */
  private output(worldX?: number): AudioNode {
    if (!this.compressor) return this.master!;
    if (worldX === undefined) return this.compressor;
    const panner = this.ctx!.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, worldX * 0.65));
    panner.connect(this.compressor);
    return panner;
  }

  /** 播放一段噪声：滤波 + 指数衰减包络 */
  private noiseBurst(opts: {
    duration: number;      // 秒
    freq: number;          // 中心频率
    q: number;             // 滤波 Q
    gain: number;          // 音量
    type?: BiquadFilterType;
    attack?: number;       // 起音秒
    worldX?: number;       // 立体声像
  }): void {
    if (!this.ctx || !this.noise || this.muted) return;
    const t = this.now();
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.value = opts.freq * (0.85 + Math.random() * 0.3);
    filter.Q.value = opts.q;
    const gain = this.ctx.createGain();
    const attack = opts.attack ?? 0.002;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(opts.gain * (0.75 + Math.random() * 0.5), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.duration);
    src.connect(filter).connect(gain).connect(this.output(opts.worldX));
    src.start(t);
    src.stop(t + opts.duration + 0.05);
  }

  /** 轻敲外壳：低频闷响 */
  tap(strength = 1): void {
    this.noiseBurst({ duration: 0.09, freq: 260, q: 1.2, gain: 0.5 * strength, type: 'lowpass' });
  }

  /** 第一条裂纹：短促高频咔嚓 */
  crack(worldX?: number): void {
    this.noiseBurst({ duration: 0.05, freq: 3200, q: 1.8, gain: 0.65, worldX });
    this.noiseBurst({ duration: 0.03, freq: 5200, q: 2.5, gain: 0.4, worldX });
  }

  /** 外壳连续碎裂：一串随机间隔的咔嚓 */
  crunch(count = 3, worldX?: number): void {
    for (let i = 0; i < count; i++) {
      setTimeout(() => this.crack(worldX), i * (35 + Math.random() * 45));
    }
  }

  /** 软芯挤压：低频绵长摩擦 */
  squish(): void {
    this.noiseBurst({ duration: 0.38, freq: 380, q: 0.7, gain: 0.45, type: 'lowpass', attack: 0.04 });
  }

  /** 流心爆浆：扫频水泡声 */
  pop(): void {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(this.output());
    osc.start(t);
    osc.stop(t + 0.12);
    this.noiseBurst({ duration: 0.06, freq: 1400, q: 1.5, gain: 0.3 });
  }

  /** 碎片落地：高频细碎 tick */
  debris(worldX?: number): void {
    this.noiseBurst({ duration: 0.02, freq: 6800, q: 3, gain: 0.3, worldX });
  }

  /** 碎片落地轻响：按落地强度变化音量音高 */
  flakeTap(strength: number, worldX?: number): void {
    this.noiseBurst({ duration: 0.05, freq: 900 + Math.random() * 600, q: 2, gain: 0.18 * strength, worldX });
  }

  /** 持续碎裂轰鸣：多片同时碎裂时的低频沙沙声 */
  crumble(intensity: number, worldX?: number): void {
    if (!this.ctx || this.muted) return;
    // 3~5 个低中频噪声 burst 随机错开，形成"沙沙碎裂"质感
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      this.noiseBurst({
        duration: 0.12 + Math.random() * 0.15,
        freq: 700 + Math.random() * 900,
        q: 1.1,
        gain: 0.3 * intensity,
        attack: 0.01,
        worldX
      });
    }
  }

  /** 捏碎完成的满足感上行三音 */
  jingle(): void {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    [523, 659, 784].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const gain = this.ctx!.createGain();
      const start = t + i * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
      osc.connect(gain).connect(this.output());
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  /** 设置主音量（Debug Studio 用） */
  setMasterVolume(v: number): void {
    if (this.master) this.master.gain.value = v;
  }

  dispose(): void {
    this.ctx?.close();
    this.ctx = null;
  }
}
