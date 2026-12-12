(() => {
  "use strict";

  const audio = document.getElementById("music-audio");
  const songs = window.rhythmSongs || [];

  const $ = id => document.getElementById(id);
  const songSelect = $("editor-song");
  const difficultySelect = $("editor-difficulty");
  const noteList = $("editor-note-list");

  const laneNames = ["D", "F", "J", "K"];

  let events = [];
  let currentSong = 0;
  let currentDifficulty = "easy";
  let loadedSong = null;
  let selectedType = "tap";

  let activeGesture = null;
  let activeKey = null;

  window.rhythmEditorActive = false;

  // =====================================
  // STORAGE
  // =====================================

  function draftKey() {
    return `rhythmDraft_v1_${currentSong}_${currentDifficulty}`;
  }

  function officialKey() {
    return `rhythmBeatmap_v1_${currentSong}_${currentDifficulty}`;
  }

  function normalizeEvent(event) {
    const type = ["tap", "hold", "slide"].includes(event.type)
      ? event.type
      : "tap";

    const lane = Number(event.lane ?? event.from ?? 0);
    const time = Number(event.time);

    const normalized = {
      type,
      time,
      lane
    };

    if (type === "hold") {
      normalized.endTime = Number(event.endTime ?? event.time);
    }

    if (type === "slide") {
      const path = Array.isArray(event.path)
        ? event.path.map(Number)
        : [Number(event.from ?? lane), Number(event.to ?? lane)];

      normalized.from = Number(event.from ?? lane);
      normalized.to = Number(event.to ?? path[path.length - 1] ?? lane);
      normalized.path = path;
      normalized.endTime = Number(event.endTime ?? event.time);
      normalized.lane = normalized.from;
    }

    return normalized;
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safe / 60);
    const remaining = safe % 60;

    return (
      String(minutes).padStart(2, "0") +
      ":" +
      remaining.toFixed(2).padStart(5, "0")
    );
  }

  function setStatus(message) {
    $("editor-status").textContent = message;
  }

  function saveDraft() {
    try {
      localStorage.setItem(draftKey(), JSON.stringify(events));
      setStatus("Draft saved automatically on this device.");
    } catch (error) {
      setStatus("Could not save draft. Browser storage may be full.");
    }
  }

  // =====================================
  // LOAD DATA
  // =====================================

  function loadEditorData() {
    audio.pause();

    activeGesture = null;
    activeKey = null;

    currentSong = Number(songSelect.value);
    currentDifficulty = difficultySelect.value;
    loadedSong = currentSong;

    const official = localStorage.getItem(officialKey());
    const draft = localStorage.getItem(draftKey());

    try {
      const saved = draft || official;

      events = saved ? JSON.parse(saved) : [];

      if (!Array.isArray(events)) events = [];

      events = events.map(normalizeEvent);

      if (draft) {
        setStatus("Draft loaded. Continue editing your notes.");
      } else if (official) {
        setStatus("Official beatmap loaded. Changes will remain a draft until confirmed.");
      } else {
        setStatus("New beatmap. Press PLAY and start recording!");
      }
    } catch (error) {
      events = [];
      setStatus("Could not read saved data. Starting with an empty beatmap.");
    }

    sortEvents();

    if (!songs[currentSong]) {
      setStatus("Song list unavailable. Check window.rhythmSongs in main.js.");
      renderNotes();
      return;
    }

    audio.src = "songs/" + encodeURIComponent(songs[currentSong].file);
    audio.load();

    $("editor-seek").value = 0;
    $("editor-current-time").textContent = "00:00.00";
    $("editor-duration").textContent = "00:00.00";

    renderNotes();
  }

  function sortEvents() {
    events.sort((a, b) => a.time - b.time);
  }

  // =====================================
  // NOTE TYPE SELECTOR
  // =====================================

  document.querySelectorAll(".editor-type").forEach(button => {
    button.addEventListener("click", () => {
      selectedType = button.dataset.noteType;

      document.querySelectorAll(".editor-type").forEach(item => {
        item.classList.toggle("active", item === button);
      });

      const hints = {
        tap: "TAP: Press a lane once.",
        hold: "HOLD: Press and hold a lane, then release.",
        slide: "SLIDE: Hold a lane, move across other lanes, then release."
      };

      setStatus(hints[selectedType]);
    });
  });

  // =====================================
  // NOTE LIST
  // =====================================

  function createLaneSelect(value, onChange) {
    const select = document.createElement("select");

    laneNames.forEach((name, index) => {
      const option = document.createElement("option");
      option.value = index;
      option.textContent = name;
      select.appendChild(option);
    });

    select.value = value;

    select.addEventListener("change", () => {
      onChange(Number(select.value));
    });

    return select;
  }

  function createTimeInput(value, onChange) {
    const input = document.createElement("input");

    input.type = "number";
    input.min = "0";
    input.step = "0.01";
    input.value = Number(value).toFixed(2);

    input.addEventListener("change", () => {
      const number = Number(input.value);

      if (!Number.isFinite(number) || number < 0) {
        input.value = Number(value).toFixed(2);
        return;
      }

      onChange(number);
    });

    return input;
  }

  function renderNotes() {
    noteList.innerHTML = "";

    $("editor-note-count").textContent = events.length;

    if (!events.length) {
      noteList.innerHTML =
        '<p class="editor-empty">No notes recorded yet. Start playing to create your beatmap!</p>';
      return;
    }

    events.forEach((event, index) => {
      const row = document.createElement("div");
      row.className = "editor-note-row";

      const number = document.createElement("span");
      number.className = "editor-note-number";
      number.textContent = String(index + 1).padStart(2, "0");

      const typeSelect = document.createElement("select");

      ["tap", "hold", "slide"].forEach(type => {
        const option = document.createElement("option");
        option.value = type;
        option.textContent = type.toUpperCase();
        typeSelect.appendChild(option);
      });

      typeSelect.value = event.type;

      typeSelect.addEventListener("change", () => {
        const newType = typeSelect.value;
        const oldLane = event.lane;

        const updated = {
          type: newType,
          time: event.time,
          lane: oldLane
        };

        if (newType === "hold") {
          updated.endTime = event.endTime ?? event.time + 1;
        }

        if (newType === "slide") {
          updated.from = oldLane;
          updated.to = event.to ?? oldLane;
          updated.path = [updated.from, updated.to];
          updated.endTime = event.endTime ?? event.time + 1;
        }

        events[index] = updated;
        saveDraft();
        renderNotes();
      });

      const timeInput = createTimeInput(event.time, value => {
        event.time = value;
        sortAndRefresh();
      });

      const laneSelect = createLaneSelect(event.lane, value => {
        event.lane = value;

        if (event.type === "slide") {
          event.from = value;
          event.path = [value, event.to];
        }

        saveDraft();
        renderNotes();
      });

      row.append(number, typeSelect, timeInput, laneSelect);

      if (event.type === "hold" || event.type === "slide") {
        const endInput = createTimeInput(event.endTime, value => {
          if (value <= event.time) {
            setStatus("End time must be later than start time.");
            renderNotes();
            return;
          }

          event.endTime = value;
          saveDraft();
          renderNotes();
        });

        endInput.title = "End time in seconds";
        row.appendChild(endInput);
      }

      if (event.type === "slide") {
        const toSelect = createLaneSelect(event.to, value => {
          event.to = value;
          event.path = [event.from, value];
          saveDraft();
          renderNotes();
        });

        toSelect.title = "Slide destination lane";
        row.appendChild(toSelect);
      }

      const previewButton = document.createElement("button");
      previewButton.type = "button";
      previewButton.textContent = "▶";
      previewButton.title = "Jump to this note";

      previewButton.addEventListener("click", () => {
        audio.pause();
        audio.currentTime = event.time;
        updatePlayerDisplay();
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "×";
      deleteButton.className = "editor-delete";

      deleteButton.addEventListener("click", () => {
        events.splice(index, 1);
        saveDraft();
        renderNotes();
      });

      row.append(previewButton, deleteButton);
      noteList.appendChild(row);
    });
  }

  function sortAndRefresh() {
    sortEvents();
    saveDraft();
    renderNotes();
  }

  // =====================================
  // RECORDING
  // =====================================

  function recordTap(lane) {
    if (!window.rhythmEditorActive || audio.paused || audio.ended) return;

    events.push({
      type: "tap",
      time: Number(audio.currentTime.toFixed(3)),
      lane
    });

    sortAndRefresh();
    flashLane(lane);
  }

  function startGesture(lane, pointerId = null) {
    if (!window.rhythmEditorActive || audio.paused || audio.ended) return;
    if (activeGesture) return;

    const time = Number(audio.currentTime.toFixed(3));

    if (selectedType === "tap") {
      recordTap(lane);
      return;
    }

    activeGesture = {
      type: selectedType,
      startTime: time,
      startLane: lane,
      currentLane: lane,
      path: [lane],
      pointerId
    };

    flashLane(lane);
    setStatus(
      selectedType === "hold"
        ? "HOLD recording... Release to finish."
        : "SLIDE recording... Move across lanes and release."
    );
  }

  function moveGestureToLane(lane) {
    if (!activeGesture || activeGesture.type !== "slide") return;

    if (lane === activeGesture.currentLane) return;

    activeGesture.currentLane = lane;
    activeGesture.path.push(lane);

    flashLane(lane);
  }

  function finishGesture() {
    if (!activeGesture) return;

    const gesture = activeGesture;
    activeGesture = null;

    const endTime = Number(audio.currentTime.toFixed(3));

    if (endTime <= gesture.startTime) {
      setStatus("Note was too short and was not saved.");
      return;
    }

    if (gesture.type === "hold") {
      events.push({
        type: "hold",
        time: gesture.startTime,
        endTime,
        lane: gesture.startLane
      });
    }

    if (gesture.type === "slide") {
      const path = [...new Set(gesture.path)];

      if (path.length < 2) {
        setStatus("SLIDE needs at least two different lanes. Note not saved.");
        return;
      }

      events.push({
        type: "slide",
        time: gesture.startTime,
        endTime,
        lane: gesture.startLane,
        from: gesture.startLane,
        to: path[path.length - 1],
        path
      });
    }

    sortAndRefresh();
    setStatus("Note recorded successfully!");
  }

  function flashLane(lane) {
    const button = document.querySelector(
      `.editor-lane[data-editor-lane="${lane}"]`
    );

    if (!button) return;

    button.classList.add("editor-lane-hit");

    setTimeout(() => {
      button.classList.remove("editor-lane-hit");
    }, 150);
  }

  // =====================================
  // POINTER CONTROLS
  // =====================================

  document.querySelectorAll(".editor-lane").forEach(button => {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();

      const lane = Number(button.dataset.editorLane);

      startGesture(lane, event.pointerId);

      if (activeGesture) {
        activeGesture.pointerId = event.pointerId;
      }
    });
  });

  document.addEventListener("pointermove", event => {
    if (!activeGesture || activeGesture.pointerId !== event.pointerId) return;

    if (activeGesture.type !== "slide") return;

    const element = document.elementFromPoint(event.clientX, event.clientY);
    const laneButton = element?.closest(".editor-lane");

    if (!laneButton) return;

    moveGestureToLane(Number(laneButton.dataset.editorLane));
  });

  document.addEventListener("pointerup", event => {
    if (!activeGesture || activeGesture.pointerId !== event.pointerId) return;
    finishGesture();
  });

  document.addEventListener("pointercancel", event => {
    if (!activeGesture || activeGesture.pointerId !== event.pointerId) return;
    finishGesture();
  });

  // =====================================
  // KEYBOARD CONTROLS
  // =====================================

  const keys = {
    d: 0,
    f: 1,
    j: 2,
    k: 3
  };

  document.addEventListener("keydown", event => {
    if (!window.rhythmEditorActive || event.repeat) return;

    const key = event.key.toLowerCase();
    const lane = keys[key];

    if (lane === undefined) return;

    event.preventDefault();

    if (selectedType === "tap") {
      recordTap(lane);
      return;
    }

    if (!activeGesture) {
      startGesture(lane, null);

      if (activeGesture) {
        activeKey = key;
      }
    } else if (activeGesture.type === "slide") {
      moveGestureToLane(lane);
    }
  });

  document.addEventListener("keyup", event => {
    if (!window.rhythmEditorActive || !activeGesture) return;

    if (activeKey && event.key.toLowerCase() === activeKey) {
      activeKey = null;
      finishGesture();
    }
  });

  // =====================================
  // AUDIO PLAYER
  // =====================================

  function updatePlayerDisplay() {
    const current = audio.currentTime || 0;
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;

    $("editor-current-time").textContent = formatTime(current);
    $("editor-duration").textContent = formatTime(duration);

    $("editor-seek").max = duration || 100;
    $("editor-seek").value = current;
  }

  $("editor-play").addEventListener("click", () => {
    if (loadedSong !== Number(songSelect.value)) {
      loadEditorData();
    }

    audio.play().then(() => {
      setStatus("Recording ready! Use D / F / J / K or the lane buttons.");
    }).catch(() => {
      setStatus("Could not play this song. Check the MP3 file.");
    });
  });

  $("editor-pause").addEventListener("click", () => {
    audio.pause();
    finishGesture();
    setStatus("Playback paused.");
  });

  $("editor-stop").addEventListener("click", () => {
    audio.pause();
    finishGesture();
    audio.currentTime = 0;
    updatePlayerDisplay();
    setStatus("Playback stopped.");
  });

  $("editor-seek").addEventListener("input", event => {
    const time = Number(event.target.value);

    if (Number.isFinite(time) && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(time, audio.duration);
      updatePlayerDisplay();
    }
  });

  audio.addEventListener("timeupdate", () => {
    if (window.rhythmEditorActive) updatePlayerDisplay();
  });

  audio.addEventListener("loadedmetadata", () => {
    if (window.rhythmEditorActive) updatePlayerDisplay();
  });

  // =====================================
  // EDITOR NAVIGATION
  // =====================================

  function openEditor() {
    window.rhythmEditorActive = true;
    audio.pause();

    document.querySelectorAll(".screen").forEach(screen => {
      screen.classList.remove("active");
    });

    $("editor-screen").classList.add("active");

    if (loadedSong === null) {
      loadEditorData();
    }
  }

  function closeEditor() {
    audio.pause();
    finishGesture();

    window.rhythmEditorActive = false;

    $("editor-screen").classList.remove("active");
    $("home-screen").classList.add("active");
  }

  $("open-editor").addEventListener("click", openEditor);
  $("editor-back").addEventListener("click", closeEditor);

  songSelect.addEventListener("change", loadEditorData);
  difficultySelect.addEventListener("change", loadEditorData);

  // =====================================
  // EDIT ACTIONS
  // =====================================

  $("editor-undo").addEventListener("click", () => {
    if (!events.length) return;

    events.pop();
    saveDraft();
    renderNotes();
  });

  $("editor-clear").addEventListener("click", () => {
    if (!events.length) return;

    if (!confirm("Delete all notes in this beatmap?")) return;

    events = [];
    saveDraft();
    renderNotes();
  });

  $("editor-save-draft").addEventListener("click", saveDraft);

  // =====================================
  // CONFIRM BEATMAP
  // =====================================

  function validateEvent(event) {
    if (
      !Number.isFinite(event.time) ||
      event.time < 0 ||
      !Number.isInteger(event.lane) ||
      event.lane < 0 ||
      event.lane > 3
    ) {
      return false;
    }

    if (event.type === "tap") return true;

    if (
      !Number.isFinite(event.endTime) ||
      event.endTime <= event.time
    ) {
      return false;
    }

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

  $("editor-confirm").addEventListener("click", () => {
    if (!events.length) {
      alert("Record at least one note before confirming your beatmap.");
      return;
    }

    const cleanEvents = events.map(normalizeEvent);

    if (!cleanEvents.every(validateEvent)) {
      alert("Some notes contain invalid timing or lane information. Please check your note list.");
      return;
    }

    const confirmed = confirm(
      "Confirm this beatmap as the official version? It will be used when playing this song and difficulty."
    );

    if (!confirmed) return;

    try {
      cleanEvents.forEach(event => {
        event.time = Number(event.time.toFixed(3));

        if (event.type !== "tap") {
          event.endTime = Number(event.endTime.toFixed(3));
        }
      });

      localStorage.setItem(officialKey(), JSON.stringify(cleanEvents));
      localStorage.setItem(draftKey(), JSON.stringify(cleanEvents));

      events = cleanEvents;
      renderNotes();

      setStatus("Official beatmap confirmed! Ready for gameplay integration.");
    } catch (error) {
      setStatus("Could not confirm beatmap. Check browser storage.");
    }
  });

  // =====================================
  // INITIALIZE
  // =====================================

  if (!songs.length) {
    setStatus("Song data unavailable. Check window.rhythmSongs in main.js.");
    return;
  }

  songs.forEach((song, index) => {
    const option = document.createElement("option");
    option.value = index;
    option.textContent =
      `${String(index + 1).padStart(2, "0")} · ${song.title}`;

    songSelect.appendChild(option);
  });

  songSelect.value = "0";
  difficultySelect.value = "easy";

  loadEditorData();

})();
