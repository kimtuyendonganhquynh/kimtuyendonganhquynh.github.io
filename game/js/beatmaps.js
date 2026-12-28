window.rhythmBeatmaps = (() => {
  // Beat thực tế trích từ MP3 bài 1.
  // Mỗi giá trị là khoảng cách thời gian tính bằng milliseconds.
  const song1Encoded =
    "A4oBuQG5AbkBuQG5AboBuQG5AbkBuQG6AaIBuQG5AbkBogG5AbkBugG5AbkBuQG5AbkBogG6AbkBuQGiAaIBuQHQAboBuQG5AaIBogHQAbkBugG5AbkBuQG5AaIBuQG6AbkBuQG5AbkBugGiAbkBuQG5AbkBuQG6AbkBogG5AbkBuQG5AboBuQG5AbkBogGiAbkBuQG6AbkBuQG5AbkBugGhAboBuQG5AbkBuQG6AaIBuQG5AbkBuQGiAbkBugG5AbkBuQG5AaIBuQG6AbkBuQG5AbkBuQG6AbkBuQGiAbkBuQG6AaEBugG5AbkBuQG5AboBuQGiAbkBuQG5AbkBugG5AaIBuQG5AbkBuQG6AbkBuQG5AbkBugG5AaIBuQG5AbkBogG5AboBuQG5AbkBogG5AbkBugG5AbkBogG5AbkBuQG6AbkBuQGiAbkBuQG5AboBuQG5AbkBuQG6AaEBugG5AbkBogG5AbkBugG5AbkBuQG5AaIBuQG6AbkBuQG5AbkBuQGiAboBuQG5AbkBuQG5AboBuQG5AegB5wHoAecBugG5AbkBuQG5AboBogG5AbkBuQG5AbkBogG6AbkBuQG5AbkBuQGiAboBuQG5AbkBuQG5AboBuQH/Af8B5wG5AbkBugG5AaIBuQG5AbkBugG5AbkBuQG5AaIBuQG6AbkBuQG5AbkBuQG6AbkBogG5AbkBuQG5AboBuQGiAbkBogG5AbkBuQG6AbkBuQG5AaIBuQG6AbkBuQG5AbkBogG5AboBuQG5AbkBuQG5AaIBugG5AbkBuQG5AbkBugG5AaIBuQG5AbkBugGhAboBuQG5AbkBuQG6AbkBogG5AbkBuQG5AboBuQGiAbkBuQG5AbkBugG5AaIBuQG5AbkB0QHQAdAB0QHQAdEB0AHQAboBuQG5AbkBuQG6AaIBuQG5AbkBuQG5AaIBugG5AbkBuQG5AbkBugGiAbkBuQG5AbkBuQG6AbkBogHQAhYCFgG5AboBuQG5AbkBuQGiAboBuQG5AbkBuQG5AaIBugG5AbkBuQG5AbkBogG6AbkBuQG5AbkBuQG6AbkBuQGiAbkBuQG6AaEBugG5AbkBuQG5AboBogG5AbkBuQG5AbkBogG6AbkBuQG5AbkBuQG6AaIBuQG5AbkBuQG5AboBuQGiAbkBuQG5AboBuQGiAbkBuQG5AbkBugG5AbkBogG5AbkBuQG6AbkBuQG5AaIBuQG5AboBuQG5AbkBuQG6AbkBuQG5AbkBuQ==";

  function decodeBeatTimes(encoded) {
    const binary = atob(encoded);
    const times = [];
    let currentMs = 0;

    for (let i = 0; i < binary.length; i += 2) {
      const delta =
        binary.charCodeAt(i) * 256 +
        binary.charCodeAt(i + 1);

      currentMs += delta;
      times.push(currentMs / 1000);
    }

    return times;
  }

  const songs = {
    1: {
      duration: 211.09,
      beatTimes: decodeBeatTimes(song1Encoded)
    },
    2: { bpm: 123.05, offset: 0.14, duration: 122.90 },
    3: { bpm: 136, offset: 0.00, duration: 172.67 },
    4: { bpm: 143.55, offset: 2.74, duration: 266.67 },
    5: { bpm: 143.55, offset: 0.19, duration: 193.83 },
    6: { bpm: 95.70, offset: 0.07, duration: 185.67 },
    7: { bpm: 136, offset: 0.58, duration: 328.24 },
    8: { bpm: 99.38, offset: 0.02, duration: 223.00 },
    9: { bpm: 136, offset: 0.00, duration: 242.68 },
    10: { bpm: 66.26, offset: 0.07, duration: 265.45 }
  };

  function getBeatTimes(song) {
    if (song.beatTimes) return song.beatTimes;

    const beat = 60 / song.bpm;
    const times = [];

    for (let i = 0; ; i++) {
      const time = song.offset + i * beat;
      if (time >= song.duration - 1.5) break;
      times.push(time);
    }

    return times;
  }

  function createBeatmap(song, difficulty) {
    const beatTimes = getBeatTimes(song);
    const schedule = [];
    const events = [];

    for (let i = 0; i < beatTimes.length; i++) {
      const time = beatTimes[i];

      if (difficulty === "easy") {
        if (i % 2 === 0) {
          schedule.push({ time, index: i });
        }
      } else {
        schedule.push({ time, index: i });
      }

      if (difficulty === "hard" && i % 2 === 1) {
        const nextTime = beatTimes[i + 1];

        if (nextTime) {
          schedule.push({
            time: time + (nextTime - time) / 2,
            index: i + 0.5
          });
        }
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
