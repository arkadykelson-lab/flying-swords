import { initRenderer, updateSwords, screenToWorld } from './renderer.js';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

let handLandmarker;
let webcamRunning = false;
let lastVideoTime = -1;

let currentGesture = 'idle';
let gestureConfidence = 0;
const GESTURE_THRESHOLD = 3;

let smoothedHandX = 0, smoothedHandY = 0, smoothedHandZ = 0;
let handSmoothed = false;
const HAND_SMOOTH = 0.22;

const video = document.getElementById('webcam');
const canvas = document.getElementById('output_canvas');
const statusText = document.getElementById('status');

async function initializeMediaPipe() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
  );
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numHands: 2
  });
  statusText.innerText = "模型加载完成！请求摄像头权限...";
  startCamera();
}

function startCamera() {
  navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
    video.srcObject = stream;
    video.addEventListener("loadeddata", () => {
      webcamRunning = true;
      initRenderer(canvas);
      statusText.innerText = "御剑飞行中... 请做出手势";
      statusText.style.color = "#00ffcc";
      renderLoop();
    });
  }).catch(err => {
    statusText.innerText = "无法获取摄像头权限: " + err.message;
    statusText.style.color = "red";
  });
}

function isFingerExtended(hand, tipIdx, pipIdx, mcpIdx) {
  const tip = hand[tipIdx], pip = hand[pipIdx], mcp = hand[mcpIdx];
  const tipToMcp = Math.hypot(tip.x - mcp.x, tip.y - mcp.y, tip.z - mcp.z);
  const pipToMcp = Math.hypot(pip.x - mcp.x, pip.y - mcp.y, pip.z - mcp.z);
  return tipToMcp > pipToMcp * 1.2 && tip.y < mcp.y;
}

// Thumb extension: direction-aware check using palm center.
// Palm center = midpoint of middle MCP (9) and ring MCP (13).
// If thumb TIP is farther from palm center than thumb MCP → extended outward (七)
// If thumb TIP is closer to palm center than thumb MCP → curled inward (剑指)
// This is angle-invariant: works even when the hand is tilted.
function isThumbExtended(hand) {
  const thumbTip = hand[4];
  const thumbIp  = hand[3];
  const thumbMcp = hand[2];

  // Basic gate: thumb must be at least somewhat unfolded
  const tipToMcp = Math.hypot(thumbTip.x - thumbMcp.x, thumbTip.y - thumbMcp.y, thumbTip.z - thumbMcp.z);
  const ipToMcp  = Math.hypot(thumbIp.x  - thumbMcp.x, thumbIp.y  - thumbMcp.y, thumbIp.z  - thumbMcp.z);
  if (tipToMcp < ipToMcp * 1.2) return false;

  // Direction check: compare distances to palm center
  const pcX = (hand[9].x + hand[13].x) / 2;
  const pcY = (hand[9].y + hand[13].y) / 2;
  const tipToPalm = Math.hypot(thumbTip.x - pcX, thumbTip.y - pcY);
  const mcpToPalm = Math.hypot(thumbMcp.x - pcX, thumbMcp.y - pcY);

  // Extended: thumb tip is farther from palm center than thumb base
  // Curled:   thumb tip is closer to palm center than thumb base
  return tipToPalm > mcpToPalm * 1.05;
}

function countExtended(hand) {
  let c = 0;
  if (isFingerExtended(hand, 8,  6,  5))  c++;
  if (isFingerExtended(hand, 12, 10, 9))  c++;
  if (isFingerExtended(hand, 16, 14, 13)) c++;
  if (isFingerExtended(hand, 20, 18, 17)) c++;
  return c;
}

function isPalmBack(hand) {
  const w = hand[0], im = hand[5], pm = hand[17];
  return ((im.x - w.x) * (pm.y - w.y) - (im.y - w.y) * (pm.x - w.x)) < 0;
}

function recognizeGesture(landmarks) {
  if (!landmarks || landmarks.length === 0) return 'idle';

  // ---- TWO-HAND GESTURES ----
  if (landmarks.length >= 2) {
    const ext1 = countExtended(landmarks[0]);
    const ext2 = countExtended(landmarks[1]);
    if (ext1 >= 3 && ext2 >= 3) return 'prayer';
    if (ext1 === 0 && ext2 === 0) return 'double_fist_both';
  }

  // ---- SINGLE-HAND GESTURES ----
  const hand = landmarks[0];
  const indexUp  = isFingerExtended(hand, 8,  6,  5);
  const middleUp = isFingerExtended(hand, 12, 10, 9);
  const ringUp   = isFingerExtended(hand, 16, 14, 13);
  const pinkyUp  = isFingerExtended(hand, 20, 18, 17);
  const thumbUp  = isThumbExtended(hand);
  const extendedCount = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

  // 1. Hurricane: index + pinky only
  if (indexUp && !middleUp && !ringUp && pinkyUp) return 'hurricane';

  // 2. "Six" gesture (数字六): thumb + index extended, middle/ring/pinky curled
  //    Replaces old "heart" — no conflict with fist since indexUp=true
  if (thumbUp && indexUp && !middleUp && !ringUp && !pinkyUp) return 'heart';

  // 3. Index + Middle both up, ring + pinky curled → three sub-cases
  if (indexUp && middleUp && !ringUp && !pinkyUp) {
    //  KEY FIX: check thumb FIRST to distinguish seven from six_sign/sword_finger
    //  - Thumb extended → seven (三指伸展), regardless of finger spread
    //  - Thumb NOT extended + spread → six_sign (V字张开, 百剑成形)
    //  - Thumb NOT extended + close → sword_finger (剑指, 丝带跟随)
    if (thumbUp) return 'seven';

    const indexTip = hand[8], middleTip = hand[12];
    const tipDist = Math.hypot(indexTip.x - middleTip.x, indexTip.y - middleTip.y);
    if (tipDist > 0.06) return 'six_sign';
    return 'sword_finger';
  }

  // 4. Open palm (3+ fingers)
  if (extendedCount >= 3) return isPalmBack(hand) ? 'palm_back' : 'palm';

  // 5. Fist (all 4 main fingers curled)
  if (extendedCount === 0) return 'fist';

  return 'idle';
}

function smoothGesture(rawGesture) {
  if (rawGesture === currentGesture) {
    gestureConfidence = GESTURE_THRESHOLD;
    return currentGesture;
  }
  gestureConfidence--;
  if (gestureConfidence <= 0) {
    currentGesture = rawGesture;
    gestureConfidence = GESTURE_THRESHOLD;
  }
  return currentGesture;
}

const gestureNames = {
  'idle':             '待机游荡',
  'sword_finger':     '剑指 · 丝带跟随',
  'six_sign':         '合体 · 百剑成形',
  'palm':             '展掌 · 同心圆剑阵',
  'palm_back':        '翻掌 · 3D陀螺仪',
  'fist':             '握拳 · 球形结界',
  'hurricane':        '摇滚 · 倒悬飓风',
  'seven':            '数字七 · 彩虹海浪',
  'heart':            '数字六 · 随机剑阵',
  'prayer':           '双掌 · 层层同心圆',
  'double_fist_both': '双拳 · 3D同心陀螺',
};

function renderLoop() {
  if (!webcamRunning) return;
  let gesture = currentGesture;
  let handPos3D = { x: smoothedHandX, y: smoothedHandY, z: smoothedHandZ };

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const results = handLandmarker.detectForVideo(video, performance.now());

    if (results.landmarks && results.landmarks.length > 0) {
      const rawGesture = recognizeGesture(results.landmarks);
      gesture = smoothGesture(rawGesture);

      let trackPoint;
      if ((gesture === 'prayer' || gesture === 'double_fist_both') && results.landmarks.length >= 2) {
        const h1 = results.landmarks[0][9], h2 = results.landmarks[1][9];
        trackPoint = { x: (h1.x + h2.x) / 2, y: (h1.y + h2.y) / 2 };
      } else {
        const handCenter = results.landmarks[0][9];
        trackPoint = (gesture === 'sword_finger') ? results.landmarks[0][8] : handCenter;
      }

      const rawPos = screenToWorld(trackPoint.x, trackPoint.y, 0);
      if (!handSmoothed) {
        smoothedHandX = rawPos.x; smoothedHandY = rawPos.y; smoothedHandZ = rawPos.z;
        handSmoothed = true;
      } else {
        smoothedHandX += (rawPos.x - smoothedHandX) * HAND_SMOOTH;
        smoothedHandY += (rawPos.y - smoothedHandY) * HAND_SMOOTH;
        smoothedHandZ += (rawPos.z - smoothedHandZ) * HAND_SMOOTH;
      }
      handPos3D = { x: smoothedHandX, y: smoothedHandY, z: smoothedHandZ };
      statusText.innerText = "当前手势: " + (gestureNames[gesture] || gesture);
    } else {
      gesture = smoothGesture('idle');
      statusText.innerText = "未检测到手部";
    }
  }

  updateSwords(gesture, handPos3D);
  requestAnimationFrame(renderLoop);
}

initializeMediaPipe();
