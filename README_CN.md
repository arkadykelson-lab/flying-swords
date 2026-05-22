# ⚔️ 万剑诀 — 手势御剑飞行系统

> **[English Documentation](./README.md)**

通过电脑摄像头实时识别手势，操控虚拟 3D 空间中的 100+ 把飞剑，形成各种炫酷剑阵。  
基于 **Three.js** + **MediaPipe** + **Vite** 构建（Electron 桌面版可独立运行）。

---

## ✨ 手势功能一览

| 手势 | 效果 |
|------|------|
| ☝️ **剑指**（食指+中指并拢） | 飞剑形成丝带编队跟随手指飞行 |
| ✌️ **V字张开**（食指+中指张开） | 100把飞剑拼成巨剑轮廓，缓缓旋转 |
| 🖐️ **展开手掌** | 三层同心圆剑阵围绕手掌旋转 |
| 🤚 **翻转手掌** | 3D浑天仪 — 三层圆环分别绕X/Y/Z轴倾斜 |
| ✊ **握拳** | 斐波那契球形结界 |
| 🤘 **摇滚手势**（食指+小指） | 剑尖朝下的倒悬飓风 |
| 🖐️ **数字七**（拇指+食指+中指伸展） | 彩虹色海浪运动 |
| 👆 **数字六**（拇指+食指伸展） | 随机剑阵（DNA螺旋、五角星、银河漩涡、波浪、凤凰翼） |
| 🤲 **伸出双掌** | 层层同心圆从中心向外逐圈展开 |
| 👊 **伸出双拳** | 3D同心陀螺 — 每层圆环在不同轴上旋转 |

### 🔒 隐私安全

- **不会上传任何数据** — 所有 AI 推理在本地设备上运行
- 摄像头画面不会离开你的电脑
- 唯一的网络活动：首次启动时下载 MediaPipe 模型文件（约9MB）

---

## 🚀 快速开始

### 环境要求
- **Node.js** 18+
- **摄像头**
- 联网环境（用于下载 AI 模型）

### 本地运行
```bash
git clone https://github.com/YOUR_USERNAME/flying-swords.git
cd flying-swords
npm install
npm run dev
```
在浏览器中打开 `http://localhost:5173/`，允许摄像头权限即可。

### 打包桌面应用 (Electron)
```bash
npm run electron:dev    # 本地测试
npm run electron:build  # 打包为 .exe
```
生成的文件在 `release/win-unpacked/` 目录，压缩后可分享给他人。

---

## 🛠️ 技术栈

| 层级 | 技术 |
|------|------|
| 3D 渲染 | [Three.js](https://threejs.org/) — InstancedMesh 渲染 170 把剑 |
| 手势追踪 | [MediaPipe](https://developers.google.com/mediapipe) HandLandmarker |
| 构建工具 | [Vite](https://vitejs.dev/) |
| 桌面端 | [Electron](https://www.electronjs.org/) |

### 架构概览
```
main.js      → MediaPipe 手部检测 + 手势状态机
renderer.js  → Three.js 场景、剑阵编队、物理引擎
index.html   → UI 覆盖层（可折叠说明面板）
style.css    → 毛玻璃风格侧边栏样式
```

### 手势识别算法
- **手指伸展检测**：指尖到MCP距离 vs PIP到MCP距离的比值
- **拇指方向检测**：拇指尖到掌心 vs 拇指根到掌心的距离比较（角度无关）
- **双手手势**：检测到两只手时按手指伸展数量分类
- **平滑处理**：3帧置信度阈值防止手势闪烁

### 飞剑物理系统
- 弹簧-阻尼系统，每种阵型有独立的阻力和引力参数
- 四元数球面插值(Slerp)实现平滑朝向过渡
- 屏幕边缘排斥力确保飞剑不飞出视野

---

## 📁 项目结构

```
flying-swords/
├── index.html          # 主页面 + 可折叠HUD面板
├── main.js             # MediaPipe + 手势识别
├── renderer.js         # Three.js 渲染 + 阵型计算
├── style.css           # 界面样式
├── vite.config.js      # Vite 配置（Electron 相对路径）
├── electron/
│   └── main.cjs        # Electron 主进程
└── package.json        # 依赖 & 构建配置
```

---

## 🎨 自定义扩展

### 添加新手势
1. 在 `main.js` 的 `recognizeGesture()` 中添加检测逻辑
2. 在 `renderer.js` 的 `updateSwords()` 中添加阵型数学
3. 在 `gestureNames` 映射中添加显示名称

### 调整飞剑外观
- 修改 `createSwordShape()` 改变剑身几何形状
- 修改 `applyIcyBlueColors()` 调整冰蓝色渐变配色
- 调整材质的 `emissive`、`metalness`、`roughness` 参数

---

## 📄 开源协议

MIT License — 自由使用、修改和分享。

---

## 🙏 致谢

- [Three.js](https://threejs.org/) — 实时 3D 渲染引擎
- [MediaPipe](https://developers.google.com/mediapipe) — 手部追踪 AI
- 灵感来源：中国仙侠文化 · 御剑飞行 · 万剑归宗
