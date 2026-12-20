/**
 * 选号方法图阵 —— 三.js 场景管理
 *
 * 遵循 threejs 技能约定：
 * - WebGLRenderer + import（项目内 npm 包，无需 import map）
 * - Timer + renderer.setAnimationLoop（r183+ 弃用 Clock / rAF）
 * - 灯光：Ambient + Directional(阴影, PCFShadowMap) + Point 点缀
 * - 环境 IBL：PMREMGenerator + RoomEnvironment（loaders 技能场景环境模式）
 * - 后期：EffectComposer + RenderPass + UnrealBloomPass + OutputPass
 * - 交互：OrbitControls（阻尼 + 轻柔自转）
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Group,
  Line,
  Mesh,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PointLight,
  Scene,
  Texture,
  Timer,
  Vector2,
  WebGLRenderer,
} from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { THEME } from './theme'

export type DiagramBuilder = (group: Group) => void

export class DiagramScene {
  private renderer: WebGLRenderer
  private scene: Scene
  private camera: PerspectiveCamera
  private composer: EffectComposer
  private controls: OrbitControls
  private timer = new Timer()
  private root = new Group()
  private container: HTMLElement
  private resizeObserver: ResizeObserver
  private disposables: { dispose: () => void }[] = []

  constructor(container: HTMLElement) {
    this.container = container

    // ── Renderer ──
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    container.appendChild(this.renderer.domElement)

    // ── Scene ──
    this.scene = new Scene()
    this.scene.background = new Color(THEME.bg)
    this.scene.fog = new Fog(THEME.bg, 16, 34)

    // ── Environment IBL（房间环境反射，让球体有细腻高光）──
    const pmrem = new PMREMGenerator(this.renderer)
    const envScene = new RoomEnvironment()
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture
    this.scene.environmentIntensity = 0.35
    this.disposables.push({ dispose: () => envScene.dispose() })
    this.disposables.push({ dispose: () => pmrem.dispose() })

    // ── Camera ──
    this.camera = new PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      200,
    )
    this.camera.position.set(0, 8.2, 11.5)
    this.camera.lookAt(0, 0, 0)

    // ── Lights ──
    const ambient = new AmbientLight(0x9fb0c8, 0.55)
    this.scene.add(ambient)

    const key = new DirectionalLight(0xfff0d6, 2.6)
    key.position.set(5, 9, 6)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.near = 1
    key.shadow.camera.far = 30
    key.shadow.camera.left = -7
    key.shadow.camera.right = 7
    key.shadow.camera.top = 7
    key.shadow.camera.bottom = -7
    key.shadow.bias = -0.0004
    this.scene.add(key)

    const jadeFill = new DirectionalLight(THEME.jade, 0.7)
    jadeFill.position.set(-7, 4, -5)
    this.scene.add(jadeFill)

    const goldRim = new DirectionalLight(THEME.gold, 0.5)
    goldRim.position.set(-4, 3, 8)
    this.scene.add(goldRim)

    const accent = new PointLight(0xffffff, 12, 26)
    accent.position.set(0, 7, 0)
    this.scene.add(accent)

    // ── Root group（承载当前方法图形）──
    this.scene.add(this.root)

    // ── Controls ──
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.minDistance = 4
    this.controls.maxDistance = 22
    this.controls.maxPolarAngle = Math.PI * 0.48
    this.controls.target.set(0, 0, 0)
    this.controls.autoRotate = true
    this.controls.autoRotateSpeed = 0.6

    // ── Post-processing（bloom 泛光）──
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    const bloom = new UnrealBloomPass(
      new Vector2(container.clientWidth, container.clientHeight),
      0.38,
      0.5,
      0.85,
    )
    this.composer.addPass(bloom)
    this.composer.addPass(new OutputPass())

    // ── Loop ──
    this.timer.connect(document)
    this.renderer.setAnimationLoop(() => this.animate())

    // ── Resize ──
    this.resizeObserver = new ResizeObserver(() => this.onResize())
    this.resizeObserver.observe(container)
  }

  private animate(): void {
    this.timer.update()
    this.controls.update()
    this.composer.render()
  }

  private onResize(): void {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (w === 0 || h === 0) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
    this.composer.setSize(w, h)
  }

  /** 清空并重建当前方法图形 */
  show(builder: DiagramBuilder): void {
    // 释放旧对象
    this.root.traverse((obj) => {
      if (obj instanceof Mesh || obj instanceof Line) {
        obj.geometry?.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          for (const v of Object.values(m)) {
            if (v && (v as Texture).isTexture) (v as Texture).dispose()
          }
          m.dispose()
        }
      }
    })
    this.root.clear()
    builder(this.root)
  }

  /** 重置相机到默认视角 */
  resetView(): void {
    this.camera.position.set(0, 8.2, 11.5)
    this.controls.target.set(0, 0, 0)
    this.controls.update()
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.timer.dispose()
    this.root.traverse((obj) => {
      if (obj instanceof Mesh || obj instanceof Line) {
        obj.geometry?.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) m.dispose()
      }
    })
    for (const d of this.disposables) d.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
