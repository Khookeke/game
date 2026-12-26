# 西游世界：齐天大圣

## 原游戏运行地址

https://khookeke.github.io/game/

## 新游戏：《血海深沉·大圣传》

3D 场景测试入口：

https://khookeke.github.io/game/blood-sea/

新游戏放在独立的 `blood-sea/` 目录中，不覆盖原游戏根目录的 `index.html`。当前版本用于验证 Three.js、WebGL 2、花果山与海面环境；需要联网加载 Three.js CDN，并使用支持 WebGL 2 的浏览器。

> 如果打开后暂时无法访问，请到仓库 **Settings → Pages**，将 **Deploy from a branch** 设置为 **main** 分支、**/(root)** 目录并保存。GitHub Pages 首次发布可能需要几分钟。

## 《血海深沉·大圣传》画面制作与资源工具

以下工具已整理为项目开发入口，便于后续制作模型、环境材质和升级渲染。它们是开发资源链接，并非已经绑定外部账号或把素材自动导入游戏。

- **Three.js（当前网页3D引擎）**：https://threejs.org/ — 已用于 blood-sea/ 网页原型，通过 CDN 加载。
- **Poly Haven（免费环境与材质资源）**：https://polyhaven.com/ — 可选 HDRI 天空、PBR 材质与环境模型；选定资源后再导入项目，注意各素材许可说明。
- **Blender（3D模型与动画制作）**：https://www.blender.org/ — 用于制作悟空、神殿、山洞、装备和动画，再导出到游戏。
- **Unreal Engine 5（后续高品质3D制作方向）**：https://www.unrealengine.com/ — 作为未来电脑端制作方案；当前网页试玩仍是 Three.js，不是 UE5 工程。
- **Three.js 示例与文档**：https://threejs.org/examples/ — 用于查阅海面、后期处理、粒子、光照等效果的实现范例。

优先开发顺序：先优化当前 Three.js 网页版的背包/技能UI、海面波浪、风暴雨雾和镜头氛围；再用 Blender / Poly Haven 制作并导入更精细的模型和材质；UE5 作为后续电脑制作阶段。

## 本地运行

直接用浏览器打开仓库根目录的 `index.html` 即可。新游戏目录建议通过本地 HTTP 服务访问，以便浏览器正确加载 JavaScript 模块。

## 原游戏操作说明

- iPad / 手机：拖动左下角摇杆移动，使用右下角按钮攻击、释放技能、跳跃和拾取。
- 电脑：WASD 或方向键移动；J 攻击；K 释放技能；空格跳跃；E 拾取。
