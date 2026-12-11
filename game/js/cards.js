/* =========================================
   RHYTHM ROOM - CARD COLLECTION SYSTEM
   70 SONG CARDS + 10 SECRET CARDS
========================================= */

(function () {
  const STORAGE_KEY = "rhythmRoomCollection_v1";

  const SONG_COUNT = 10;
  const CARDS_PER_SONG = 7;
  const SECRET_COUNT = 10;

  // Tỷ lệ rơi Secret Card: 0.5%
  const SECRET_DROP_RATE = 0.005;

  /* CARD DATABASE */

  const songCards = [];

  for (let song = 1; song <= SONG_COUNT; song++) {
    for (let card = 1; card <= CARDS_PER_SONG; card++) {
      songCards.push({
        id: `song-${song}-${card}`,
        type: "song",
        song: song - 1,
        number: card,
        name: `Song ${song} · Card ${card}`,
        image: ""
      });
    }
  }

  const secretCards = [];

  for (let i = 1; i <= SECRET_COUNT; i++) {
    secretCards.push({
      id: `secret-${i}`,
      type: "secret",
      number: i,
      name: `Secret Card ${i}`,
      image: ""
    });
  }

  const allCards = [...songCards, ...secretCards];

  /* DEFAULT DATA */

  function createDefaultState() {
    const cards = {};
    const packs = {};

    allCards.forEach(card => {
      cards[card.id] = 0;
    });

    for (let i = 0; i < SONG_COUNT; i++) {
      packs[i] = 0;
    }

    return {
      version: 1,
      cards,
      packs,
      totalSongsCleared: 0,
      totalPacksOpened: 0,
      totalSecretDrops: 0
    };
  }

  /* LOAD DATA */

  function loadState() {
    const defaults = createDefaultState();

    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (!saved) return defaults;

      const parsed = JSON.parse(saved);

      if (!parsed || parsed.version !== 1) {
        return defaults;
      }

      allCards.forEach(card => {
        const value = Number(parsed.cards?.[card.id] ?? 0);

        defaults.cards[card.id] =
          Number.isInteger(value) && value >= 0 ? value : 0;
      });

      for (let i = 0; i < SONG_COUNT; i++) {
        const value = Number(parsed.packs?.[i] ?? 0);

        defaults.packs[i] =
          Number.isInteger(value) && value >= 0 ? value : 0;
      }

      defaults.totalSongsCleared =
        Math.max(0, Number(parsed.totalSongsCleared) || 0);

      defaults.totalPacksOpened =
        Math.max(0, Number(parsed.totalPacksOpened) || 0);

      defaults.totalSecretDrops =
        Math.max(0, Number(parsed.totalSecretDrops) || 0);

      return defaults;

    } catch (error) {
      console.error("Cannot load card collection:", error);
      return defaults;
    }
  }

  let state = loadState();

  /* SAVE DATA */

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.error("Cannot save card collection:", error);
      return false;
    }
  }

  /* GET CARD DATA */

  function getAllCards() {
    return allCards.map(card => ({
      ...card,
      owned: state.cards[card.id] || 0
    }));
  }

  function getSongCards(songIndex) {
    return getAllCards().filter(card =>
      card.type === "song" && card.song === songIndex
    );
  }

  function getSecretCards() {
    return getAllCards().filter(card =>
      card.type === "secret"
    );
  }

  function getCardCount(cardId) {
    return state.cards[cardId] || 0;
  }

  /* COLLECTION SUMMARY */

  function getSummary() {
    const ownedUnique = allCards.filter(card =>
      state.cards[card.id] > 0
    ).length;

    const totalCopies = Object.values(state.cards)
      .reduce((sum, amount) => sum + amount, 0);

    const songOwned = songCards.filter(card =>
      state.cards[card.id] > 0
    ).length;

    const secretOwned = secretCards.filter(card =>
      state.cards[card.id] > 0
    ).length;

    const duplicates = Object.values(state.cards)
      .reduce((sum, amount) => sum + Math.max(0, amount - 1), 0);

    return {
      totalCards: 80,
      ownedUnique,
      totalCopies,
      duplicates,
      songOwned,
      songTotal: 70,
      secretOwned,
      secretTotal: 10,
      completion: Math.floor((ownedUnique / 80) * 100),
      totalSongsCleared: state.totalSongsCleared,
      totalPacksOpened: state.totalPacksOpened,
      totalSecretDrops: state.totalSecretDrops
    };
  }

  /* SONG PACK INVENTORY */

  function getSongPackCount(songIndex) {
    return state.packs[songIndex] || 0;
  }

  function getAllPackCounts() {
    return { ...state.packs };
  }

  function grantSongPack(songIndex) {
    if (
      !Number.isInteger(songIndex) ||
      songIndex < 0 ||
      songIndex >= SONG_COUNT
    ) {
      return false;
    }

    state.packs[songIndex]++;
    saveState();

    return state.packs[songIndex];
  }

  /* OPEN SONG PACK */

  function openSongPack(songIndex) {
    if (
      !Number.isInteger(songIndex) ||
      songIndex < 0 ||
      songIndex >= SONG_COUNT
    ) {
      return null;
    }

    if (state.packs[songIndex] <= 0) {
      return null;
    }

    const availableCards = songCards.filter(card =>
      card.song === songIndex
    );

    const randomIndex = Math.floor(
      Math.random() * availableCards.length
    );

    const obtainedCard = availableCards[randomIndex];

    state.packs[songIndex]--;
    state.cards[obtainedCard.id]++;
    state.totalPacksOpened++;

    saveState();

    return {
      ...obtainedCard,
      owned: state.cards[obtainedCard.id],
      isDuplicate: state.cards[obtainedCard.id] > 1
    };
  }

  /* SECRET CARD DROP */

  function rollSecretDrop() {
    if (Math.random() >= SECRET_DROP_RATE) {
      return null;
    }

    const randomIndex = Math.floor(
      Math.random() * secretCards.length
    );

    const obtainedCard = secretCards[randomIndex];

    state.cards[obtainedCard.id]++;
    state.totalSecretDrops++;

    saveState();

    return {
      ...obtainedCard,
      owned: state.cards[obtainedCard.id],
      isDuplicate: state.cards[obtainedCard.id] > 1
    };
  }

  /* SUCCESSFUL SONG COMPLETION */

  function completeSong(songIndex) {
    if (
      !Number.isInteger(songIndex) ||
      songIndex < 0 ||
      songIndex >= SONG_COUNT
    ) {
      return null;
    }

    state.totalSongsCleared++;
    state.packs[songIndex]++;

    const secretCard = rollSecretDrop();

    saveState();

    return {
      songPack: {
        song: songIndex,
        total: state.packs[songIndex]
      },
      secretCard
    };
  }

  /* EXPORT BACKUP */

  function exportBackup() {
    return JSON.stringify({
      app: "Rhythm Room",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    }, null, 2);
  }

  /* IMPORT BACKUP */

  function importBackup(backupText) {
    try {
      const backup = JSON.parse(backupText);

      if (
        backup.app !== "Rhythm Room" ||
        backup.version !== 1 ||
        !backup.data ||
        backup.data.version !== 1 ||
        typeof backup.data.cards !== "object" ||
        typeof backup.data.packs !== "object"
      ) {
        return false;
      }

      const defaults = createDefaultState();

      allCards.forEach(card => {
        const value = Number(backup.data.cards[card.id] ?? 0);

        if (!Number.isInteger(value) || value < 0) {
          throw new Error("Invalid card data");
        }

        defaults.cards[card.id] = value;
      });

      for (let i = 0; i < SONG_COUNT; i++) {
        const value = Number(backup.data.packs[i] ?? 0);

        if (!Number.isInteger(value) || value < 0) {
          throw new Error("Invalid pack data");
        }

        defaults.packs[i] = value;
      }

      defaults.totalSongsCleared =
        Math.max(0, Number(backup.data.totalSongsCleared) || 0);

      defaults.totalPacksOpened =
        Math.max(0, Number(backup.data.totalPacksOpened) || 0);

      defaults.totalSecretDrops =
        Math.max(0, Number(backup.data.totalSecretDrops) || 0);

      state = defaults;

      if (!saveState()) {
        throw new Error("Cannot save imported data");
      }

      return true;

    } catch (error) {
      console.error("Cannot import collection backup:", error);
      return false;
    }
  }

  /* PUBLIC API */

  window.RhythmCards = {
    getAllCards,
    getSongCards,
    getSecretCards,
    getCardCount,
    getSummary,

    getSongPackCount,
    getAllPackCounts,
    grantSongPack,
    openSongPack,

    rollSecretDrop,
    completeSong,

    exportBackup,
    importBackup,

    saveState
  };

})();
