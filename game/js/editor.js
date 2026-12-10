(() => {
  const audio = document.getElementById("music-audio");
  const songs = window.rhythmSongs || [];

  const $ = id => document.getElementById(id);

  const songSelect = $("editor-song");
  const difficultySelect = $("editor-difficulty");
  const noteList = $("editor-note-list");

  let events = [];
  let currentSong = 0;
  let currentDifficulty = "easy";
  let loadedSong = null;

  window.rhythmEditorActive = false;

  const laneNames = ["D", "F", "J", "K"];

  function draftKey() {
    return `rhythmDraft_v1_${currentSong}_${currentDifficulty}`;
  }

  function officialKey() {
    return `rhythmBeatmap_v1_${currentSong}_${currentDifficulty}`;
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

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
      setStatus("Could not save draft. Your browser storage may be full.");
    }
  }

  function loadEditorData() {
    audio.pause();

    currentSong = Number(songSelect.value);
    currentDifficulty = difficultySelect.value;
    loadedSong = currentSong;

    const official = localStorage.getItem(officialKey());

    try {
      const draft = localStorage.getItem(draftKey());

      if (draft) {
        events = JSON.parse(draft);
        setStatus("Draft loaded. Continue editing your notes.");
      } else if (official) {
        events = JSON.parse(official);
        setStatus("Official beatmap loaded. Changes will remain a draft until confirmed.");
      } else {
        events = [];
        setStatus("New beatmap. Press PLAY and start recording!");
      }

      if (!Array.isArray(events)) events = [];
    } catch (error) {
      events = [];
      setStatus("Could not read saved data. Starting with an empty beatmap.");
    }

    events.sort((a, b) => a.time - b.time);

    audio.src = "songs/" + encodeURIComponent(songs[currentSong].file);
    audio.load();

    $("editor-seek").value = 0;
    $("editor-current-time").textContent = "00:00.00";
    $("editor-duration").textContent = "00:00.00";

    renderNotes();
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

      const timeInput = document.createElement("input");
      timeInput.type = "number";
      timeInput.min = "0";
      timeInput.step = "0.01";
      timeInput.value = Number(event.time).toFixed(2);
      timeInput.title = "Note time in seconds";

      timeInput.addEventListener("change", () => {
        const value = Number(timeInput.value);

        if (!Number.isFinite(value) || value < 0) {
          timeInput.value = Number(event.time).toFixed(2);
          return;
        }

        event.time = value;
        sortAndRefresh();
      });

      const laneSelect = document.createElement("select");

      laneNames.forEach((lane, laneIndex) => {
        const option = document.createElement("option");
        option.value = laneIndex;
        option.textContent = lane;
        laneSelect.appendChild(option);
      });

      laneSelect.value = event.lane;

      laneSelect.addEventListener("change", () => {
        event.lane = Number(laneSelect.value);
        saveDraft();
      });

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
      deleteButton.title = "Delete this note";

      deleteButton.addEventListener("click", () => {
        events.splice(index, 1);
        saveDraft();
        renderNotes();
      });

      row.append(
        number,
        timeInput,
        laneSelect,
        previewButton,
        deleteButton
      );

      noteList.appendChild(row);
    });
  }

  function sortAndRefresh() {
    events.sort((a, b) => a.time - b.time);
    saveDraft();
    renderNotes();
  }

  function recordNote(lane) {
    if (!window.rhythmEditorActive) return;
    if (audio.paused || audio.ended) return;

    events.push({
      time: Number(audio.currentTime.toFixed(3)),
      lane
    });

    events.sort((a, b) => a.time - b.time);

    saveDraft();
    renderNotes();

    const button = document.querySelector(
      `.editor-lane[data-editor-lane="${lane}"]`
    );

    if (button) {
      button.classList.add("editor-lane-hit");
      setTimeout(() => button.classList.remove("editor-lane-hit"), 150);
    }
  }

  function updatePlayerDisplay() {
    const current = audio.currentTime || 0;
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;

    $("editor-current-time").textContent = formatTime(current);
    $("editor-duration").textContent = formatTime(duration);

    $("editor-seek").max = duration || 100;
    $("editor-seek").value = current;
  }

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
    window.rhythmEditorActive = false;

    $("editor-screen").classList.remove("active");
    $("home-screen").classList.add("active");
  }

  function playEditorAudio() {
    if (loadedSong !== Number(songSelect.value)) {
      loadEditorData();
    }

    audio.play().then(() => {
      setStatus("Recording mode ready. Tap D / F / J / K on the beat.");
    }).catch(() => {
      setStatus("Could not play this song. Check the MP3 file in game/songs/.");
    });
  }

  songs.forEach((song, index) => {
    const option = document.createElement("option");
    option.value = index;
    option.textContent = `${String(index + 1).padStart(2, "0")} · ${song.title}`;
    songSelect.appendChild(option);
  });

  $("open-editor").addEventListener("click", openEditor);
  $("editor-back").addEventListener("click", closeEditor);

  songSelect.addEventListener("change", loadEditorData);
  difficultySelect.addEventListener("change", loadEditorData);

  $("editor-play").addEventListener("click", playEditorAudio);

  $("editor-pause").addEventListener("click", () => {
    audio.pause();
    setStatus("Playback paused. You can edit your notes.");
  });

  $("editor-stop").addEventListener("click", () => {
    audio.pause();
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
    if (window.rhythmEditorActive) {
      updatePlayerDisplay();
    }
  });

  audio.addEventListener("loadedmetadata", () => {
    if (window.rhythmEditorActive) {
      updatePlayerDisplay();
    }
  });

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

  $("editor-confirm").addEventListener("click", () => {
    if (!events.length) {
      alert("Record at least one note before confirming your beatmap.");
      return;
    }

    const confirmed = confirm(
      "Confirm this beatmap as the official version? It will be used when playing this song and difficulty."
    );

    if (!confirmed) return;

    try {
      const cleanEvents = events
        .filter(event =>
          Number.isFinite(Number(event.time)) &&
          Number(event.time) >= 0 &&
          Number.isInteger(Number(event.lane)) &&
          Number(event.lane) >= 0 &&
          Number(event.lane) <= 3
        )
        .map(event => ({
          time: Number(Number(event.time).toFixed(3)),
          lane: Number(event.lane)
        }))
        .sort((a, b) => a.time - b.time);

      localStorage.setItem(officialKey(), JSON.stringify(cleanEvents));
      localStorage.setItem(draftKey(), JSON.stringify(cleanEvents));

      events = cleanEvents;
      renderNotes();
      setStatus("Official beatmap confirmed! This difficulty is ready to play.");
    } catch (error) {
      setStatus("Could not confirm beatmap. Check your browser storage.");
    }
  });

  document.querySelectorAll(".editor-lane").forEach(button => {
    button.addEventListener("pointerdown", () => {
      recordNote(Number(button.dataset.editorLane));
    });
  });

  document.addEventListener("keydown", event => {
    if (!window.rhythmEditorActive) return;
    if (event.repeat) return;

    const keys = { d: 0, f: 1, j: 2, k: 3 };
    const lane = keys[event.key.toLowerCase()];

    if (lane !== undefined) {
      event.preventDefault();
      recordNote(lane);
    }
  });

  // Load the first song's draft when opening the editor for the first time.
  songSelect.value = "0";
  difficultySelect.value = "easy";
  loadEditorData();
})();
