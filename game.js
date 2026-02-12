// game.js
// Use as a module: included via <script type="module">

// ---------------------- Firebase Setup (Global Leaderboard) ----------------------

// Import from Firebase CDN (example). You can also use npm + bundler if you prefer.
import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

// TODO: Replace with your Firebase config
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "SENDER_ID",
  appId: "APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const leaderboardRef = collection(db, "leaderboard");

// Save score to global leaderboard
async function submitScore(username, score, totalCoins) {
  try {
    await addDoc(leaderboardRef, {
      username,
      score,
      totalCoins,
      createdAt: Date.now()
    });
  } catch (e) {
    console.error("Error submitting score:", e);
  }
}

// Fetch top 10 scores
async function fetchLeaderboard() {
  const q = query(leaderboardRef, orderBy("score", "desc"), limit(10));
  const snapshot = await getDocs(q);
  const results = [];
  snapshot.forEach(doc => {
    results.push(doc.data());
  });
  return results;
}

// ---------------------- DOM Elements ----------------------

const startMenu = document.getElementById("start-menu");
const skinsMenu = document.getElementById("skins-menu");
const storeMenu = document.getElementById("store-menu");
const achievementsMenu = document.getElementById("achievements-menu");
const leaderboardMenu = document.getElementById("leaderboard-menu");

const playBtn = document.getElementById("play-btn");
const skinsBtn = document.getElementById("skins-btn");
const storeBtn = document.getElementById("store-btn");
const achievementsBtn = document.getElementById("achievements-btn");
const leaderboardBtn = document.getElementById("leaderboard-btn");
const backButtons = document.querySelectorAll(".back-btn");

const usernameInput = document.getElementById("username-input");
const saveUsernameBtn = document.getElementById("save-username-btn");
const currentUsernameLabel = document.getElementById("current-username");

const totalCoinsLabel = document.getElementById("total-coins");
const bestScoreLabel = document.getElementById("best-score");
const storeCoinsLabel = document.getElementById("store-coins");

const leaderboardList = document.getElementById("leaderboard-list");
const achievementsList = document.getElementById("achievements-list");

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const hud = document.getElementById("hud");
const scoreDisplay = document.getElementById("score-display");
const coinsDisplay = document.getElementById("coins-display");

// Skins
const playerSkinButtons = document.querySelectorAll(".player-skin-option");
const pillarSkinButtons = document.querySelectorAll(".pillar-skin-option");
const playerSkinUpload = document.getElementById("player-skin-upload");

// Store
const buyItemButtons = document.querySelectorAll(".buy-item-btn");

// ---------------------- Game State ----------------------

let username = "";
let totalCoins = 0;
let bestScore = 0;

let ownedItems = []; // e.g. ["gold-player", "marble-pillars"]
let selectedPlayerSkin = "default";
let selectedPillarSkin = "default";
let customPlayerSkinImage = null; // Image object for uploaded skin

// Special skin for #1 global player
const TOP_PLAYER_SKIN = "top-player-special";

// Game loop state
let gameRunning = false;
let player;
let pillars = [];
let score = 0;
let coins = 0;
let frameCount = 0;

// Physics
const gravity = 0.4;
const flapStrength = -7;
const pillarGap = 140;
const pillarWidth = 60;
const pillarSpeed = 2;
const pillarSpawnInterval = 120; // frames

// ---------------------- Local Storage Helpers ----------------------

function loadFromStorage() {
  username = localStorage.getItem("username") || "";
  totalCoins = parseInt(localStorage.getItem("totalCoins") || "0", 10);
  bestScore = parseInt(localStorage.getItem("bestScore") || "0", 10);
  ownedItems = JSON.parse(localStorage.getItem("ownedItems") || "[]");
  selectedPlayerSkin = localStorage.getItem("selectedPlayerSkin") || "default";
  selectedPillarSkin = localStorage.getItem("selectedPillarSkin") || "default";

  const customSkinData = localStorage.getItem("customPlayerSkin");
  if (customSkinData) {
    const img = new Image();
    img.src = customSkinData;
    customPlayerSkinImage = img;
  }
}

function saveToStorage() {
  localStorage.setItem("username", username);
  localStorage.setItem("totalCoins", totalCoins.toString());
  localStorage.setItem("bestScore", bestScore.toString());
  localStorage.setItem("ownedItems", JSON.stringify(ownedItems));
  localStorage.setItem("selectedPlayerSkin", selectedPlayerSkin);
  localStorage.setItem("selectedPillarSkin", selectedPillarSkin);
}

// ---------------------- UI Updates ----------------------

function updateMenuUI() {
  currentUsernameLabel.textContent = username ? `Current: ${username}` : "No username set";
  totalCoinsLabel.textContent = totalCoins;
  bestScoreLabel.textContent = bestScore;
  storeCoinsLabel.textContent = totalCoins;
}

function showMenu(menu) {
  [startMenu, skinsMenu, storeMenu, achievementsMenu, leaderboardMenu].forEach(m => {
    m.classList.add("hidden");
  });
  if (menu) menu.classList.remove("hidden");
  canvas.classList.add("hidden");
  hud.classList.add("hidden");
}

function showGame() {
  [startMenu, skinsMenu, storeMenu, achievementsMenu, leaderboardMenu].forEach(m => {
    m.classList.add("hidden");
  });
  canvas.classList.remove("hidden");
  hud.classList.remove("hidden");
}

// ---------------------- Username Handling ----------------------

saveUsernameBtn.addEventListener("click", () => {
  const value = usernameInput.value.trim();
  if (!value) return;
  username = value;
  saveToStorage();
  updateMenuUI();
});

// ---------------------- Skins Handling ----------------------

playerSkinButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const skin = btn.dataset.skin;
    selectedPlayerSkin = skin;
    saveToStorage();
  });
});

pillarSkinButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const skin = btn.dataset.skin;
    selectedPillarSkin = skin;
    saveToStorage();
  });
});

playerSkinUpload.addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (ev) {
    const dataUrl = ev.target.result;
    localStorage.setItem("customPlayerSkin", dataUrl);
    const img = new Image();
    img.src = dataUrl;
    customPlayerSkinImage = img;
    selectedPlayerSkin = "custom";
    saveToStorage();
  };
  reader.readAsDataURL(file);
});

// ---------------------- Store Handling ----------------------

buyItemButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const item = btn.dataset.item;
    const cost = parseInt(btn.dataset.cost, 10);
    if (totalCoins >= cost && !ownedItems.includes(item)) {
      totalCoins -= cost;
      ownedItems.push(item);
      saveToStorage();
      updateMenuUI();
      alert(`Purchased ${item}!`);
    } else if (ownedItems.includes(item)) {
      alert("You already own this item.");
    } else {
      alert("Not enough coins.");
    }
  });
});

// ---------------------- Achievements (simple example) ----------------------

function updateAchievements() {
  achievementsList.innerHTML = "";
  const achievements = [];

  if (bestScore >= 10) achievements.push("First Flight: Score 10+ points");
  if (totalCoins >= 50) achievements.push("Coin Collector: Earn 50+ coins");
  if (bestScore >= 50) achievements.push("Pro Flyer: Score 50+ points");

  if (achievements.length === 0) {
    achievementsList.innerHTML = "<li>No achievements yet. Keep playing!</li>";
  } else {
    achievements.forEach(a => {
      const li = document.createElement("li");
      li.textContent = a;
      achievementsList.appendChild(li);
    });
  }
}

// ---------------------- Leaderboard UI ----------------------

async function refreshLeaderboardUI() {
  leaderboardList.innerHTML = "<li>Loading...</li>";
  const data = await fetchLeaderboard();
  leaderboardList.innerHTML = "";
  let rank = 1;
  let topPlayerName = null;

  data.forEach(entry => {
    if (rank === 1) topPlayerName = entry.username;
    const li = document.createElement("li");
    li.textContent = `${entry.username} - Score: ${entry.score} - Coins: ${entry.totalCoins}`;
    leaderboardList.appendChild(li);
    rank++;
  });

  // If current user is #1, force special skin
  if (topPlayerName && topPlayerName === username) {
    selectedPlayerSkin = TOP_PLAYER_SKIN;
    saveToStorage();
  }
}

// ---------------------- Game Objects ----------------------

function resetGame() {
  player = {
    x: 80,
    y: canvas.height / 2,
    width: 30,
    height: 30,
    vy: 0
  };
  pillars = [];
  score = 0;
  coins = 0;
  frameCount = 0;
  scoreDisplay.textContent = score;
  coinsDisplay.textContent = coins;
}

function spawnPillar() {
  const minHeight = 50;
  const maxHeight = canvas.height - pillarGap - 50;
  const topHeight = Math.floor(Math.random() * (maxHeight - minHeight + 1)) + minHeight;
  const bottomY = topHeight + pillarGap;
  const bottomHeight = canvas.height - bottomY;

  pillars.push({
    x: canvas.width,
    topHeight,
    bottomY,
    bottomHeight,
    passed: false
  });
}

// ---------------------- Input ----------------------

window.addEventListener("keydown", e => {
  if (!gameRunning) return;
  if (e.code === "Space") {
    player.vy = flapStrength;
  }
});

canvas.addEventListener("mousedown", () => {
  if (!gameRunning) return;
  player.vy = flapStrength;
});

// ---------------------- Game Loop ----------------------

function update() {
  if (!gameRunning) return;

  frameCount++;

  // Gravity
  player.vy += gravity;
  player.y += player.vy;

  // Prevent going above screen
  if (player.y < 0) {
    player.y = 0;
    player.vy = 0;
  }

  // Check below screen (game over)
  if (player.y + player.height > canvas.height) {
    endGame();
    return;
  }

  // Spawn pillars
  if (frameCount % pillarSpawnInterval === 0) {
    spawnPillar();
  }

  // Update pillars
  for (let i = pillars.length - 1; i >= 0; i--) {
    const p = pillars[i];
    p.x -= pillarSpeed;

    // Check collision
    if (
      player.x < p.x + pillarWidth &&
      player.x + player.width > p.x
    ) {
      // Top pillar collision
      if (player.y < p.topHeight || player.y + player.height > p.bottomY) {
        endGame();
        return;
      }
    }

    // Score when passed
    if (!p.passed && p.x + pillarWidth < player.x) {
      p.passed = true;
      score++;
      scoreDisplay.textContent = score;

      // 1 coin per 20 points
      if (score % 20 === 0) {
        coins++;
        coinsDisplay.textContent = coins;
      }
    }

    // Remove off-screen pillars
    if (p.x + pillarWidth < 0) {
      pillars.splice(i, 1);
    }
  }

  draw();
  requestAnimationFrame(update);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background
  ctx.fillStyle = "#87ceeb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw pillars
  pillars.forEach(p => {
    // Style based on selectedPillarSkin
    if (selectedPillarSkin === "stone") {
      ctx.fillStyle = "#888";
    } else if (selectedPillarSkin === "wood") {
      ctx.fillStyle = "#8b4513";
    } else if (ownedItems.includes("marble-pillars") && selectedPillarSkin === "marble-pillars") {
      ctx.fillStyle = "#e0e0e0";
    } else {
      ctx.fillStyle = "#228b22";
    }

    // Top
    ctx.fillRect(p.x, 0, pillarWidth, p.topHeight);
    // Bottom
    ctx.fillRect(p.x, p.bottomY, pillarWidth, p.bottomHeight);
  });

  // Draw player
  if (selectedPlayerSkin === "custom" && customPlayerSkinImage) {
    ctx.drawImage(customPlayerSkinImage, player.x, player.y, player.width, player.height);
  } else if (selectedPlayerSkin === "red") {
    ctx.fillStyle = "red";
    ctx.fillRect(player.x, player.y, player.width, player.height);
  } else if (selectedPlayerSkin === "blue") {
    ctx.fillStyle = "blue";
    ctx.fillRect(player.x, player.y, player.width, player.height);
  } else if (selectedPlayerSkin === "gold-player" && ownedItems.includes("gold-player")) {
    ctx.fillStyle = "gold";
    ctx.fillRect(player.x, player.y, player.width, player.height);
  } else if (selectedPlayerSkin === TOP_PLAYER_SKIN) {
    ctx.fillStyle = "#ff00ff"; // special color for #1
    ctx.fillRect(player.x, player.y, player.width, player.height);
  } else {
    ctx.fillStyle = "yellow";
    ctx.fillRect(player.x, player.y, player.width, player.height);
  }
}

// ---------------------- Game Flow ----------------------

function startGame() {
  if (!username) {
    alert("Please set a username before playing.");
    return;
  }
  resetGame();
  gameRunning = true;
  showGame();
  update();
}

async function endGame() {
  gameRunning = false;

  // Update coins and best score
  totalCoins += coins;
  if (score > bestScore) bestScore = score;
  saveToStorage();
  updateMenuUI();

  // Submit to global leaderboard
  await submitScore(username, score, totalCoins);

  // Back to menu
  showMenu(startMenu);
}

// ---------------------- Menu Button Events ----------------------

playBtn.addEventListener("click", startGame);

skinsBtn.addEventListener("click", () => {
  showMenu(skinsMenu);
});

storeBtn.addEventListener("click", () => {
  updateMenuUI();
  showMenu(storeMenu);
});

achievementsBtn.addEventListener("click", () => {
  updateAchievements();
  showMenu(achievementsMenu);
});

leaderboardBtn.addEventListener("click", async () => {
  await refreshLeaderboardUI();
  showMenu(leaderboardMenu);
});

backButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    showMenu(startMenu);
  });
});

// ---------------------- Init ----------------------

function init() {
  loadFromStorage();
  updateMenuUI();
  showMenu(startMenu);
}

init();
