# ⚔️ Flying Swords (万剑诀) — Gesture-Controlled Sword Array

> **[中文文档](./README_CN.md)**

Control 100+ flying swords in a virtual 3D space using real-time hand gesture recognition through your webcam.  
Built with **Three.js** + **MediaPipe** + **Vite** (Electron for desktop).

https://github.com/user-attachments/assets/demo-placeholder

---

## ✨ Features

| Gesture | Effect |
|---------|--------|
| ☝️ **Sword Finger** (index + middle close) | Swords follow your finger in a ribbon formation |
| ✌️ **V-Sign** (index + middle spread) | 100 swords merge into a giant sword silhouette |
| 🖐️ **Open Palm** | Three concentric rings rotating around your hand |
| 🤚 **Palm Back** | 3D armillary sphere (rings tilting on X/Y/Z axes) |
| ✊ **Fist** | Fibonacci sphere formation |
| 🤘 **Rock Sign** (index + pinky) | Inverted tornado with swords pointing down |
| 🖐️ **Number 7** (thumb + index + middle extended) | Rainbow-colored wave motion |
| 👆 **Number 6** (thumb + index extended) | Random formations (DNA helix, star, galaxy, wave, phoenix) |
| 🤲 **Two Open Palms** | Sequential concentric rings expanding from center |
| 👊 **Two Fists** | 3D gyroscope — each ring rotates on different axes |

### 🔒 Privacy

- **No data upload** — all AI inference runs locally on your device
- Camera feed never leaves your machine
- Only network activity: downloading MediaPipe model (~9MB) on first launch

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ 
- A **webcam**
- Internet connection (for MediaPipe model download)

### Run Locally
```bash
git clone https://github.com/YOUR_USERNAME/flying-swords.git
cd flying-swords
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser and allow camera access.

### Build Desktop App (Electron)
```bash
npm run electron:dev    # Test locally
npm run electron:build  # Package as .exe
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| 3D Rendering | [Three.js](https://threejs.org/) — InstancedMesh for 170 swords |
| Hand Tracking | [MediaPipe](https://developers.google.com/mediapipe) HandLandmarker |
| Build Tool | [Vite](https://vitejs.dev/) |
| Desktop | [Electron](https://www.electronjs.org/) |

### Architecture
```
main.js      → MediaPipe hand detection + gesture state machine
renderer.js  → Three.js scene, formations, physics engine
index.html   → UI overlay with collapsible HUD
style.css    → Glassmorphism sidebar styling
```

### Gesture Detection Algorithm
- **Finger extension**: Tip-to-MCP distance vs PIP-to-MCP distance ratio
- **Thumb direction**: Compares thumb-tip-to-palm-center vs thumb-MCP-to-palm-center (angle-invariant)
- **Two-hand gestures**: Detected when 2 hands visible, classified by finger count
- **Smoothing**: 3-frame confidence threshold to prevent flickering

### Sword Physics
- Spring-damper system with configurable drag & attraction per formation
- Quaternion slerp for smooth orientation transitions
- Screen-edge repulsion to keep swords in view

---

## 📁 Project Structure

```
flying-swords/
├── index.html          # Main HTML with collapsible HUD
├── main.js             # MediaPipe + gesture recognition
├── renderer.js         # Three.js rendering + formations
├── style.css           # UI styles
├── vite.config.js      # Vite config (relative paths for Electron)
├── electron/
│   └── main.cjs        # Electron main process
└── package.json        # Dependencies & build config
```

---

## 🎨 Customization

### Add a New Gesture
1. Add detection logic in `recognizeGesture()` in `main.js`
2. Add formation math in the `updateSwords()` switch block in `renderer.js`
3. Add display name in `gestureNames` map

### Adjust Sword Appearance
- Modify `createSwordShape()` for blade geometry
- Modify `applyIcyBlueColors()` for color gradient
- Adjust `emissive`, `metalness`, `roughness` in material settings

---

## 📄 License

MIT License — feel free to use, modify, and share.

---

## 🙏 Acknowledgments

- [Three.js](https://threejs.org/) for real-time 3D rendering
- [MediaPipe](https://developers.google.com/mediapipe) for hand tracking AI
- Inspired by Chinese Xianxia (仙侠) sword-flying cultivation arts
