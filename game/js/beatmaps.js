window.rhythmBeatmaps = (() => {
  // BPM và thời lượng được phân tích từ 10 file MP3.
  const songs = {
    1:  { bpm: 136,    offset: 0.91, duration: 211.09 },
    2:  { bpm: 123.05, offset: 0.14, duration: 122.90 },
    3:  { bpm: 136,    offset: 0.00, duration: 172.67 },
    4:  { bpm: 143.55, offset: 2.74, duration: 266.67 },
    5:  { bpm: 143.55, offset: 0.19, duration: 193.83 },
    6:  { bpm: 95.70,  offset: 0.07, duration: 185.67 },
    7:  { bpm: 136,    offset: 0.58, duration: 328.24 },
    8:  { bpm: 99.38,  offset: 0.02, duration: 223.00 },
    9:  { bpm: 136,    offset: 0.00, duration: 242.68 },
    10: { bpm: 66.26,  offset: 0.07, duration: 265.45 }
  };

  function createBeatmap(song, difficulty) {
    const beat = 60 / song.bpm;
    const events = [];

    let schedule = [];

    // Tạo các mốc TAP theo nhịp.
    for (let i = 0; ; i++) {
      const time = song.offset + i * beat;

      if (time >= song.duration - 1.5) break;

      if (difficulty === "easy") {
        if (i % 2 === 0) {
          schedule.push({ time, index: i });
        }
      } else {
        schedule.push({ time, index: i });
      }

      // Hard có thêm một số nốt ở giữa nhịp.
      if (
        difficulty === "hard" &&
        i % 2 === 1
      ) {
        schedule.push({
          time: time + beat / 2,
          index: i + 0.5
        });
      }
    }

    schedule.sort((a, b) => a.time - b.time);

    let blockedUntil = 0;

    const settings = {
      easy: {
        holdEvery: 18,
        slideEvery: 32,
        holdDuration: 1.5,
        slideDuration: 1.4
      },
      normal: {
        holdEvery: 22,
        slideEvery: 38,
        holdDuration: 1.3,
        slideDuration: 1.2
      },
      hard: {
        holdEvery: 26,
        slideEvery: 44,
        holdDuration: 1.1,
        slideDuration: 1.1
      }
    }[difficulty];

    let count = 0;

    for (const item of schedule) {
      const time = Number(item.time.toFixed(3));

      if (time < blockedUntil) continue;

      const lane = (count * 3 + Math.floor(count / 7)) % 4;

      // HOLD
      if (
        count > 0 &&
        count % settings.holdEvery === 0 &&
        time + settings.holdDuration < song.duration
      ) {
        events.push({
          time,
          type: "hold",
          lane,
          endTime: Number(
            (time + settings.holdDuration).toFixed(3)
          )
        });

        blockedUntil = time + settings.holdDuration;
        count++;
        continue;
      }

      // SLIDE
      if (
        count > 0 &&
        count % settings.slideEvery === 0 &&
        time + settings.slideDuration < song.duration
      ) {
        const from = lane;
        const direction = count % 2 === 0 ? 1 : 3;
        const middle = (from + direction) % 4;
        const to = (from + 2) % 4;

        events.push({
          time,
          type: "slide",
          lane: from,
          from,
          to,
          path: [from, middle, to],
          endTime: Number(
            (time + settings.slideDuration).toFixed(3)
          )
        });

        blockedUntil = time + settings.slideDuration;
        count++;
        continue;
      }

      // TAP
      events.push({
        time,
        type: "tap",
        lane
      });

      count++;
    }

    return events;
  }

  const result = {};

  for (const [id, song] of Object.entries(songs)) {
    result[id] = {
      easy: createBeatmap(song, "easy"),
      normal: createBeatmap(song, "normal"),
      hard: createBeatmap(song, "hard")
    };
  }

  return result;
})();
