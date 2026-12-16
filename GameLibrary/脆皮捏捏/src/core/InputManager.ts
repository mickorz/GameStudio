import * as THREE from 'three';

/** 输入事件回调集合 */
export interface InputCallbacks {
  /** 指针按下，point 为射线命中物体的点（未命中为 null） */
  onDown?: (point: THREE.Vector3 | null) => void;
  /** 按住拖动，point 为当前射线命中点 */
  onMove?: (point: THREE.Vector3 | null) => void;
  /** 指针抬起 */
  onUp?: () => void;
}

/**
 * 统一输入管理：Pointer Events 兼容鼠标与触摸，
 * 内置 Raycaster 把屏幕坐标转成三维命中点。
 */
export class InputManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly camera: THREE.PerspectiveCamera;
  private pressed = false;
  private callbacks: InputCallbacks = {};

  constructor(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera) {
    this.canvas = canvas;
    this.camera = camera;
    canvas.addEventListener('pointerdown', this.handleDown);
    canvas.addEventListener('pointermove', this.handleMove);
    window.addEventListener('pointerup', this.handleUp);
    window.addEventListener('pointercancel', this.handleUp);
  }

  setCallbacks(callbacks: InputCallbacks): void {
    this.callbacks = callbacks;
  }

  /** 屏幕坐标转归一化设备坐标，并做一次射线检测 */
  private pick(event: PointerEvent, targets: THREE.Object3D[]): THREE.Vector3 | null {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(targets, this.recursive);
    return hits.length > 0 ? hits[0].point.clone() : null;
  }

  private handleDown = (event: PointerEvent): void => {
    this.pressed = true;
    // 捕获可能失败（合成事件/指针已失效），不阻塞按压回调
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch { /* 忽略 */ }
    this.callbacks.onDown?.(this.pick(event, this.pickTargets));
  };

  private handleMove = (event: PointerEvent): void => {
    if (!this.pressed) return;
    this.callbacks.onMove?.(this.pick(event, this.pickTargets));
  };

  private handleUp = (): void => {
    if (!this.pressed) return;
    this.pressed = false;
    this.callbacks.onUp?.();
  };

  /** 射线检测目标与是否递归，由 Game 注入 */
  private pickTargets: THREE.Object3D[] = [];
  private recursive = false;

  setPickTargets(targets: THREE.Object3D[], recursive = false): void {
    this.pickTargets = targets;
    this.recursive = recursive;
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.handleDown);
    this.canvas.removeEventListener('pointermove', this.handleMove);
    window.removeEventListener('pointerup', this.handleUp);
    window.removeEventListener('pointercancel', this.handleUp);
  }
}
