import * as THREE from 'three';

/**
 * 场景搭建：相机、灯光、地面、环境。
 * 竖屏视角，物体摆在画面中心。
 */
export class Scene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly ground: THREE.Mesh;

  constructor(container: HTMLDivElement) {
    // 背景用渐变色模拟摄影棚底板
    this.scene.background = new THREE.Color('#2a2a33');

    const aspect = container.clientWidth / container.clientHeight;
    // 竖屏下纵向视野放大，保证物体不被裁掉
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    this.camera.position.set(0, 2.2, 5);
    this.camera.lookAt(0, 0.5, 0);

    // 主光源：带阴影的方向光
    const sun = new THREE.DirectionalLight('#ffffff', 2.2);
    sun.position.set(3, 6, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    // 消除球体表面阴影 acne（斜向块状伪影）
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0003;
    sun.shadow.camera.left = -5;
    sun.shadow.camera.right = 5;
    sun.shadow.camera.top = 5;
    sun.shadow.camera.bottom = -5;
    this.scene.add(sun);

    // 环境光补底，避免背光面死黑
    this.scene.add(new THREE.AmbientLight('#ffffff', 0.5));
    // 冷色补光，让高光有层次
    const fill = new THREE.DirectionalLight('#88aaff', 0.6);
    fill.position.set(-4, 2, -3);
    this.scene.add(fill);

    // 地面：接收阴影的哑光平面
    this.ground = new THREE.Mesh(
      new THREE.CircleGeometry(6, 48),
      new THREE.MeshStandardMaterial({ color: '#3a3a45', roughness: 0.95 })
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
  }

  /** 窗口尺寸变化时更新相机比例 */
  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
