import * as THREE from 'three';
import { Timer } from 'three';
import { Scene } from './Scene.ts';
import { InputManager } from './InputManager.ts';
import { GameSession } from '../gameplay/GameSession.ts';
import { ASMRAudioSystem } from '../audio/ASMRAudioSystem.ts';

/**
 * 游戏主循环
 *
 * 启动流程是这样的：
 *
 * Game.start()
 *   ├─> initRenderer()        创建 WebGLRenderer 并挂载到容器
 *   ├─> new Scene()           搭建相机 灯光 地面
 *   ├─> new ASMRAudioSystem() 音效系统（首次交互时解锁）
 *   ├─> new GameSession()     30 秒游戏局管理
 *   ├─> new InputManager()    Pointer Events 射线拾取
 *   └─> tick()                每帧循环
 *         ├─> session.update()   局内推进 形变 碎裂 计时
 *         └─> renderer.render()  渲染一帧
 */
export class Game {
  private readonly container: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: Scene;
  private input!: InputManager;
  private clock = new Timer();
  readonly audio = new ASMRAudioSystem();
  session!: GameSession;

  constructor(container: HTMLDivElement) {
    this.container = container;
  }

  async start(): Promise<void> {
    this.initRenderer();
    this.scene = new Scene(this.container);
    this.session = new GameSession(this.scene.scene, this.audio);
    await this.session.prepare();
    this.initInput();
    this.bindResize();

    this.renderer.setAnimationLoop((time) => {
      this.clock.update(time);
      this.tick();
    });
  }

  private initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    // 移动端限制像素比，避免高分屏掉帧
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    // PCFSoftShadowMap 在新版 three 中已移除，用 PCFShadowMap
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.container.appendChild(this.renderer.domElement);
  }

  private initInput(): void {
    this.input = new InputManager(this.renderer.domElement, this.scene.camera);
    this.input.setPickTargets([this.scene.scene], true);
    this.input.setCallbacks({
      onDown: (point) => {
        // 浏览器自动播放策略：首次手势解锁音频
        this.audio.unlock();
        this.session.pressAt(point);
      },
      onMove: (point) => this.session.movePress(point),
      onUp: () => this.session.release()
    });
  }

  private bindResize(): void {
    const onResize = (): void => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.renderer.setSize(w, h);
      this.scene.resize(w, h);
    };
    window.addEventListener('resize', onResize);
    onResize();
  }

  private tick = (): void => {
    this.session.update(this.clock.getDelta());
    this.renderer.render(this.scene.scene, this.scene.camera);
  };

  dispose(): void {
    this.renderer?.setAnimationLoop(null);
    this.input?.dispose();
    this.renderer?.dispose();
    this.audio.dispose();
  }
}
