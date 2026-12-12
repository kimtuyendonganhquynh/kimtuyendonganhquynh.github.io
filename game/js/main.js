const songs = [
  { title: "Có mình và ta", file: "1.CoMinhVaTa.mp3" },
  { title: "Thôi miên", file: "2.ThoiMien.mp3" },
  { title: "Single Mom", file: "3.SingleMom.mp3" },
  { title: "Phép màu", file: "4.PhepMau.mp3" },
  { title: "Đóa hoa xinh sẽ lung linh", file: "5.DoaHoaXinh.mp3" },
  { title: "Một nhà", file: "6.MotNha.mp3" },
  { title: "Một đời", file: "7.MotDoi.mp3" },
  { title: "Good Goodbye", file: "8.GoodGoodbye.mp3" },
  { title: "Nothing's Gonna Change My Love for You", file: "9.NothingsGonnaChangeMyLoveForYou.mp3" },
  { title: "Cám ơn tình yêu", file: "10.CamOnTinhYeu.mp3" }
];

window.rhythmSongs = songs;

const audio = document.getElementById("music-audio");
const screens = document.querySelectorAll(".screen");
const songList = document.getElementById("song-list");

let selectedSong = null;
let difficulty = "easy";
let energy = 100;
let score = 0;
let combo = 0;
let rescueUsed = false;
let gamePaused = false;
let gameEnded = false;
let animationFrame = null;
let notes = [];
let noteInterval = 750;
let speed = 300;
let spawnTimer = 0;
let lastFrame = 0;
let quizInterval = null;
let beatmapEvents = null;
let beatmapIndex = 0;

// HOLD / SLIDE gameplay state
let activeLongNote = null;
let pressedLanes = new Set();

function normalizeBeatmapEvent(event) {
  // Hỗ trợ beatmap TAP cũ dạng [time, lane]
  if (Array.isArray(event)) {
    event = {
      type: "tap",
      time: event[0],
      lane: event[1]
    };
  }

  const type = ["tap", "hold", "slide"].includes(event.type)
    ? event.type
    : "tap";

  const lane = Number(event.lane ?? event.from);
  const time = Number(event.time);

  const result = { type, time, lane };

  if (type === "hold") {
    result.endTime = Number(event.endTime);
  }

  if (type === "slide") {
    result.from = Number(event.from ?? lane);
    result.to = Number(event.to ?? lane);
    result.path = Array.isArray(event.path)
      ? event.path.map(Number)
      : [result.from, result.to];

    result.endTime = Number(event.endTime);
    result.lane = result.from;
  }

  return result;
}

function isValidBeatmapEvent(event) {
  if (
    !Number.isFinite(event.time) ||
    event.time < 0 ||
    !Number.isInteger(event.lane) ||
    event.lane < 0 ||
    event.lane > 3
  ) return false;

  if (event.type === "tap") return true;

  if (
    !Number.isFinite(event.endTime) ||
    event.endTime <= event.time
  ) return false;

  if (event.type === "hold") return true;

  if (event.type === "slide") {
    return (
      Number.isInteger(event.from) &&
      Number.isInteger(event.to) &&
      event.from >= 0 &&
      event.from <= 3 &&
      event.to >= 0 &&
      event.to <= 3 &&
      Array.isArray(event.path) &&
      event.path.length >= 2 &&
      event.path.every(lane =>
        Number.isInteger(lane) && lane >= 0 && lane <= 3
      )
    );
  }

  return false;
}

function showScreen(id) {
  screens.forEach(screen => screen.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function buildSongList() {
  songs.forEach((song, index) => {
    const button = document.createElement("button");
    button.className = "song-card";
    button.innerHTML = `
      <span class="song-number">${String(index + 1).padStart(2, "0")}</span>
      <span class="song-name">${song.title}<small>FULL VERSION</small></span>
    `;

    button.addEventListener("click", () => {
      selectedSong = index;

      document.querySelectorAll(".song-card").forEach(card =>
        card.classList.remove("selected")
      );

      button.classList.add("selected");
      document.getElementById("play-button").disabled = false;
    });

    songList.appendChild(button);
  });
}

buildSongList();

document.getElementById("start-button").onclick = () => {
  showScreen("select-screen");
};

document.getElementById("back-home").onclick = () => {
  showScreen("home-screen");
};

document.querySelectorAll(".difficulty").forEach(button => {
  button.addEventListener("click", () => {
    difficulty = button.dataset.level;

    document.querySelectorAll(".difficulty").forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
  });
});

document.getElementById("play-button").onclick = startGame;

function startGame() {
  if (selectedSong === null) return;

  clearInterval(quizInterval);
  cancelAnimationFrame(animationFrame);

  energy = 100;
  score = 0;
  combo = 0;
  rescueUsed = false;
  gamePaused = false;
  gameEnded = false;
  notes = [];
  spawnTimer = 0;
  lastFrame = 0;

  const settings = {
    easy: { interval: 850, speed: 270 },
    normal: { interval: 650, speed: 340 },
    hard: { interval: 480, speed: 420 }
  };

  noteInterval = settings[difficulty].interval;
  speed = settings[difficulty].speed;

  const song = songs[selectedSong];

    // Ưu tiên beatmap tùy chỉnh được lưu trong trình duyệt.
  const beatmapKey = `rhythmBeatmap_v1_${selectedSong}_${difficulty}`;

  try {
    const savedBeatmap = localStorage.getItem(beatmapKey);
    const customBeatmap = savedBeatmap
      ? JSON.parse(savedBeatmap)
      : null;

    if (Array.isArray(customBeatmap) && customBeatmap.length > 0) {
      beatmapEvents = customBeatmap
        .map(normalizeBeatmapEvent)
        .filter(isValidBeatmapEvent)
        .sort((a, b) => a.time - b.time);
    } else {
      beatmapEvents = null;
    }
  } catch (error) {
    beatmapEvents = null;
    console.warn("Cannot read custom beatmap:", error);
  }

  // Nếu chưa có beatmap tùy chỉnh, lấy beatmap có sẵn.
  if (!beatmapEvents || beatmapEvents.length === 0) {
    const songBeatmap =
      window.rhythmBeatmaps?.[String(selectedSong + 1)];

    const difficultyBeatmap = songBeatmap?.[difficulty];

    if (
      Array.isArray(difficultyBeatmap) &&
      difficultyBeatmap.length > 0
    ) {
      beatmapEvents = difficultyBeatmap
        .map(normalizeBeatmapEvent)
        .filter(isValidBeatmapEvent)
        .sort((a, b) => a.time - b.time);
    }
  }
  if (!beatmapEvents || beatmapEvents.length === 0) {
    const songBeatmap = window.rhythmBeatmaps?.[String(selectedSong + 1)];
    const difficultyBeatmap = songBeatmap?.[difficulty];

    if (Array.isArray(difficultyBeatmap) && difficultyBeatmap.length > 0) {
      beatmapEvents = difficultyBeatmap
        .map(event => ({
          time: Number(event[0]),
          lane: Number(event[1])
        }))
        .filter(event =>
          Number.isFinite(event.time) &&
          Number.isInteger(event.lane) &&
          event.lane >= 0 &&
          event.lane <= 3
        )
        .sort((a, b) => a.time - b.time);
    }
  }

  if (!beatmapEvents || beatmapEvents.length === 0) {
    beatmapEvents = null;
    console.warn("Không tìm thấy beatmap. Game sẽ dùng chế độ nốt ngẫu nhiên.");
  }

  beatmapIndex = 0;

  document.getElementById("current-song").textContent = song.title;
  document.getElementById("current-difficulty").textContent =
    difficulty.toUpperCase();

  audio.pause();
  audio.src = "songs/" + encodeURIComponent(song.file);
  audio.currentTime = 0;

  document.getElementById("score").textContent = "000000";
  document.getElementById("judgement").textContent = "READY";
  document.getElementById("pause-button").textContent = "Ⅱ PAUSE";

  document.getElementById("playfield")
    .querySelectorAll(".note")
    .forEach(note => note.remove());

  updateEnergy();
  updateCombo();
  showScreen("game-screen");

  audio.play().then(() => {
    animationFrame = requestAnimationFrame(gameLoop);
  }).catch(() => {
    alert("Cannot play this song. Please check the MP3 file name and location in game/songs/.");
    showScreen("select-screen");
  });
}

function gameLoop(timestamp) {
  if (gameEnded || gamePaused) return;

  if (!lastFrame) lastFrame = timestamp;

  const delta = Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;

  // PHÁT NỐT THEO BEATMAP
  if (beatmapEvents) {
    const travelTime = 405 / speed;

    while (
      beatmapIndex < beatmapEvents.length &&
      beatmapEvents[beatmapIndex].time <= audio.currentTime + travelTime
    ) {
      const event = beatmapEvents[beatmapIndex];

      if (event.time >= audio.currentTime - 0.15) {
        spawnNote(event);
      }

      beatmapIndex++;
    }
  } else {
    // Chế độ dự phòng nếu không tìm thấy beatmap.
    spawnTimer += delta * 1000;

    while (spawnTimer >= noteInterval) {
      spawnTimer -= noteInterval;
     spawnNote({
  type: "tap",
  lane: Math.floor(Math.random() * 4)
});
    }
  }

  // DI CHUYỂN NỐT
  [...notes].forEach(note => {
    note.y += speed * delta;

    if (note.type === "hold" || note.type === "slide") {
      const duration = Math.max(0, (note.endTime - note.startTime) * speed);

      note.element.style.top = (note.y - duration) + "px";
      note.element.style.height = duration + "px";

      // HOLD / SLIDE đang được giữ: không tính MISS giữa chừng
      if (note.started && activeLongNote === note) {
        if (audio.currentTime >= note.endTime) {
          releaseLongNote();
        }
        return;
      }
    } else {
      note.element.style.top = note.y + "px";
    }

    // Nốt chưa được đánh và đã đi qua vạch
    if (note.y > 470) {
      missNote(note);
    }
  });

  if (audio.ended) {
    finishGame();
    return;
  }

  animationFrame = requestAnimationFrame(gameLoop);
}

function spawnNote(event = null) {
  if (gameEnded || gamePaused) return;

  if (!event) {
    event = {
      type: "tap",
      lane: Math.floor(Math.random() * 4)
    };
  }

  const type = event.type || "tap";
  const lane = Number(event.lane);

  const element = document.createElement("div");

  element.className = `note ${type}-note`;

  element.style.top = "-15px";

  if (type === "tap") {
    element.style.left = (lane * 25 + 12.5) + "%";
  }

  if (type === "hold") {
    element.style.left = (lane * 25 + 12.5) + "%";
    element.style.height =
      Math.max(30, (event.endTime - event.time) * speed) + "px";
  }

  if (type === "slide") {
    const minLane = Math.min(event.from, event.to);
    const maxLane = Math.max(event.from, event.to);

    element.style.left = (minLane * 25 + 12.5) + "%";
    element.style.width =
      ((maxLane - minLane) * 25 + 10) + "%";

    element.style.height =
      Math.max(30, (event.endTime - event.time) * speed) + "px";
  }

  document.getElementById("playfield").appendChild(element);

  notes.push({
    type,
    lane,
    from: event.from,
    to: event.to,
    path: event.path || [],
    startTime: event.time,
    endTime: event.endTime,
    y: -15,
    element,
    judged: false,
    started: false
  });
}

/* HIT EFFECT */

function flashLane(lane) {
  const playfield = document.getElementById("playfield");
  const effect = document.createElement("div");

  effect.className = "lane-hit-effect";
  effect.style.left = (lane * 25) + "%";

  playfield.appendChild(effect);

  setTimeout(() => effect.remove(), 450);
}

function showJudgement(label) {
  // Cập nhật judgement nhỏ hiện tại
  const element = document.getElementById("judgement");

  element.textContent = label;
  element.className = "";
  element.dataset.judgement = label.toLowerCase();

  void element.offsetWidth;
  element.classList.add("judgement-pop");

  // Popup lớn giữa màn hình
  const popup = document.getElementById("judgement-popup");

  if (!popup) return;

  popup.textContent = label;
  popup.className = "judgement-popup";

  popup.classList.add(label.toLowerCase());

  void popup.offsetWidth;

  popup.classList.add("show");
}

/* COMBO EFFECT */

function showComboMilestone() {
  const playfield = document.getElementById("playfield");
  const popup = document.createElement("div");

  popup.className = "combo-milestone";
  popup.innerHTML = `
    <span>INCREDIBLE</span>
    <strong>${combo} COMBO</strong>
  `;

  playfield.appendChild(popup);

  setTimeout(() => popup.remove(), 1400);
}

function updateCombo(checkMilestone = false) {
  const element = document.getElementById("combo");

  element.textContent = combo;

  if (checkMilestone && [50, 100, 200].includes(combo)) {
    element.classList.remove("combo-pop");
    void element.offsetWidth;
    element.classList.add("combo-pop");

    showComboMilestone();
  }
}

/* HIT DETECTION */

function startLongNote(note, distance) {
  if (activeLongNote || note.judged) return;

  note.started = true;
activeLongNote = note;

if (note.type === "slide") {
  note.currentPathIndex = 0;
  note.slideCompleted = false;
}

  const popup = document.getElementById("judgement-popup");

  if (distance <= 25) {
    score += 100;
    popup.textContent = "PERFECT";
  } else if (distance <= 55) {
    score += 80;
    popup.textContent = "GREAT";
  } else {
    score += 60;
    popup.textContent = "COOL";
  }

  document.getElementById("score").textContent = score;
  popup.className = "judgement-popup show";
}

function moveSlideLane(lane) {
  const note = activeLongNote;

  if (!note || note.type !== "slide") return;

  if (!Array.isArray(note.path) || note.path.length < 2) return;

  if (lane === note.path[note.currentPathIndex + 1]) {
    note.currentPathIndex++;
    flashLane(lane);

    if (note.currentPathIndex === note.path.length - 1) {
      note.slideCompleted = true;
    }
  }
}

function releaseLongNote() {
  if (!activeLongNote) return;

  const note = activeLongNote;

  // HOLD chưa đủ thời gian hoặc SLIDE chưa đi hết đường
if (
  audio.currentTime < note.endTime - 0.1 ||
  (
    note.type === "slide" &&
    !note.slideCompleted
  )
) {                                                                              

    note.judged = true;
    note.element.remove();
    notes = notes.filter(item => item !== note);

    changeEnergy(-15);
    combo = 0;
    updateCombo();
    showJudgement("MISS");
    return;
  }

  // Giữ đủ thời gian
  activeLongNote = null;

  note.judged = true;
  note.element.remove();
  notes = notes.filter(item => item !== note);

  score += 100;
  combo++;

  document.getElementById("score").textContent =
    String(score).padStart(6, "0");

  updateCombo(true);
  showJudgement("PERFECT");
}

function hitLane(lane) {
  if (gameEnded || gamePaused) return;

  // Nếu đang giữ HOLD / SLIDE
if (activeLongNote) {
  return;
}

const candidates = notes.filter(
  note => note.lane === lane && !note.judged
);

  if (!candidates.length) {
    changeEnergy(-10);
    combo = 0;
    updateCombo();
    showJudgement("WRONG");
    return;
  }

  const target = candidates.reduce((closest, note) =>
    Math.abs(note.y - 390) < Math.abs(closest.y - 390)
    // HOLD / SLIDE: bắt đầu nốt dài
  if (target.type === "hold" || target.type === "slide") {
    if (distance > 85) {
      changeEnergy(-10);
      combo = 0;
      updateCombo();
      showJudgement("WRONG");
      return;
    }

    startLongNote(target, distance);
    flashLane(lane);
    return;
  }
      ? note
      : closest
  );

  const distance = Math.abs(target.y - 390);

  if (distance > 85) {
    changeEnergy(-10);
    combo = 0;
    updateCombo();
    showJudgement("WRONG");
    return;
  }

  target.judged = true;
  target.element.remove();

  notes = notes.filter(note => note !== target);

  flashLane(lane);

  if (distance <= 25) {
    score += 100;
    combo++;
    showJudgement("PERFECT");

  } else if (distance <= 55) {
    score += 80;
    combo++;
    showJudgement("GREAT");

  } else {
  score += 60;
  combo++;
  showJudgement("COOL");
}

  document.getElementById("score").textContent =
    String(score).padStart(6, "0");

  updateCombo(true);
}

function missNote(note) {
  if (note.judged) return;

  note.judged = true;
  note.element.remove();

  notes = notes.filter(item => item !== note);

  combo = 0;
  updateCombo();

  changeEnergy(-15);
  showJudgement("MISS");
}

/* ENERGY SYSTEM */

function changeEnergy(amount) {
  energy = Math.max(0, Math.min(100, energy + amount));

  updateEnergy();

  if (energy <= 0) {
    if (!rescueUsed) {
      openRescue();
    } else {
      endGame();
    }
  }
}

function updateEnergy() {
  document.getElementById("energy-fill").style.width =
    energy + "%";

  document.getElementById("energy-value").textContent =
    energy + "%";
}

/* RESCUE QUIZ */

const questions = [
  {
    question: "Which song is currently featured in this game?",
    answers: ["Có mình và ta", "Một nhà", "Phép màu", "Thôi miên"],
    correct: 0
  },
  {
    question: "How many lanes does Rhythm Room have?",
    answers: ["2 lanes", "3 lanes", "4 lanes", "5 lanes"],
    correct: 2
  },
  {
    question: "How many Song Cards are planned in the collection?",
    answers: ["10", "40", "70", "80"],
    correct: 2
  }
];

function openRescue() {
  gamePaused = true;
  rescueUsed = true;

  audio.pause();
  cancelAnimationFrame(animationFrame);

  const question =
    questions[Math.floor(Math.random() * questions.length)];

  document.getElementById("quiz-question").textContent =
    question.question;

  const answers = document.getElementById("quiz-answers");
  answers.innerHTML = "";

  question.answers.forEach((answer, index) => {
    const button = document.createElement("button");

    button.className = "quiz-answer";
    button.textContent = answer;

    button.onclick = () => {
      clearInterval(quizInterval);

      if (index === question.correct) {
        energy = 30;
        updateEnergy();

        showScreen("game-screen");
        gamePaused = false;

        audio.play().then(() => {
          lastFrame = 0;
          animationFrame = requestAnimationFrame(gameLoop);
        }).catch(() => {
          endGame();
        });

      } else {
        endGame();
      }
    };

    answers.appendChild(button);
  });

  let time = 20;

  document.getElementById("quiz-timer").textContent =
    time + " seconds";

  showScreen("rescue-screen");

  quizInterval = setInterval(() => {
    time--;

    document.getElementById("quiz-timer").textContent =
      time + " seconds";

    if (time <= 0) {
      clearInterval(quizInterval);
      endGame();
    }
  }, 1000);
}

/* RESULTS */

function finishGame() {
  if (gameEnded) return;

  gameEnded = true;

  clearInterval(quizInterval);
  cancelAnimationFrame(animationFrame);

  audio.pause();

  // REWARD: SONG PACK + SECRET CARD
  let rewardMessage = "";

  if (window.RhythmCards && selectedSong !== null) {
    const reward = window.RhythmCards.completeSong(selectedSong);

    if (reward) {
      rewardMessage = ` You earned 1 ${songs[selectedSong].title} Song Pack!`;

      if (reward.secretCard) {
        rewardMessage += ` ✦ SECRET DROP! You found ${reward.secretCard.name}!`;
      }
    }
  } else {
    console.warn("RhythmCards not loaded. Check cards.js in index.html.");
  }

  document.getElementById("result-title").textContent =
    "SONG CLEARED";

  document.getElementById("result-score").textContent =
    score.toLocaleString();

  const baseMessage = rescueUsed
    ? "You made it to the end! Your rescue chance was used."
    : "Amazing! You completed the song.";

  document.getElementById("result-message").textContent =
    baseMessage + rewardMessage;

  showScreen("result-screen");
}

function endGame() {
  gameEnded = true;
  gamePaused = false;

  clearInterval(quizInterval);
  cancelAnimationFrame(animationFrame);

  audio.pause();

  document.getElementById("result-title").textContent =
    "GAME OVER";

  document.getElementById("result-score").textContent =
    score.toLocaleString();

  document.getElementById("result-message").textContent =
    "Your energy ran out. Try again and beat your score!";

  showScreen("result-screen");
}

/* PAUSE / RESUME */

document.getElementById("pause-button").onclick = () => {
  if (gameEnded) return;

  if (gamePaused) {
    gamePaused = false;

    audio.play().then(() => {
      lastFrame = 0;
      animationFrame = requestAnimationFrame(gameLoop);
    });

    document.getElementById("pause-button").textContent =
      "Ⅱ PAUSE";

  } else {
    gamePaused = true;

    audio.pause();
    cancelAnimationFrame(animationFrame);

    document.getElementById("pause-button").textContent =
      "▶ RESUME";
  }
};

/* QUIT / REPLAY */

document.getElementById("quit-button").onclick = () => {
  gameEnded = true;
  gamePaused = false;

  audio.pause();
  cancelAnimationFrame(animationFrame);
  clearInterval(quizInterval);

  showScreen("select-screen");
};

document.getElementById("again-button").onclick = startGame;

document.getElementById("songs-button").onclick = () => {
  audio.pause();
  showScreen("select-screen");
};

/* KEYBOARD CONTROLS */

const keyboardKeys = {
  d: 0,
  f: 1,
  j: 2,
  k: 3
};

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  const lane = keyboardKeys[key];

  if (lane === undefined || event.repeat) return;

  pressedLanes.add(lane);

  // Đang thực hiện SLIDE
  if (activeLongNote && activeLongNote.type === "slide") {
    moveSlideLane(lane);
    return;
  }

  // Đang giữ HOLD thì không nhận lane khác
  if (activeLongNote) return;

  hitLane(lane);
});

document.addEventListener("keyup", event => {
  const key = event.key.toLowerCase();
  const lane = keyboardKeys[key];

  if (lane === undefined) return;

  pressedLanes.delete(lane);

  if (!activeLongNote) return;

  if (
    activeLongNote.type === "hold" &&
    activeLongNote.lane === lane
  ) {
    releaseLongNote();
  }
});

/* TOUCH CONTROLS */

let activePointerId = null;

function getLaneFromPointer(event) {
  const element = document.elementFromPoint(
    event.clientX,
    event.clientY
  );

  const button = element?.closest(".lane-button");

  return button ? Number(button.dataset.lane) : null;
}

document.querySelectorAll(".lane-button").forEach(button => {
  button.addEventListener("pointerdown", event => {
    event.preventDefault();

    if (activePointerId !== null) return;

    activePointerId = event.pointerId;

    const lane = Number(button.dataset.lane);

    pressedLanes.add(lane);
    hitLane(lane);
  });
});

document.addEventListener("pointermove", event => {
  if (activePointerId !== event.pointerId) return;

  const lane = getLaneFromPointer(event);

  if (lane === null) return;

  if (activeLongNote && activeLongNote.type === "slide") {
    moveSlideLane(lane);
  }
});

document.addEventListener("pointerup", event => {
  if (activePointerId !== event.pointerId) return;

  activePointerId = null;
  pressedLanes.clear();

  if (!activeLongNote) return;

  if (activeLongNote.type === "hold") {
    releaseLongNote();
    return;
  }

  if (
    activeLongNote.type === "slide" &&
    !activeLongNote.slideCompleted
  ) {
    releaseLongNote();
  }
});

document.addEventListener("pointercancel", event => {
  if (activePointerId !== event.pointerId) return;

  activePointerId = null;
  pressedLanes.clear();

  if (activeLongNote) {
    releaseLongNote();
  }
});

document.addEventListener("pointermove", event => {
  if (activePointerId !== event.pointerId) return;

  const lane = getLaneFromPointer(event);

  if (lane === null) return;

  if (activeLongNote && activeLongNote.type === "slide") {
    moveSlideLane(lane);
  }
});

document.addEventListener("pointerup", event => {
  if (activePointerId !== event.pointerId) return;

  activePointerId = null;
  pressedLanes.clear();

  if (activeLongNote) {
    releaseLongNote();
  }
});

document.addEventListener("pointercancel", event => {
  if (activePointerId !== event.pointerId) return;

  activePointerId = null;
  pressedLanes.clear();

  if (activeLongNote) {
    releaseLongNote();
  }
});
