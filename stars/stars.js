/* =========================================
   TWO STARS, ONE SKY
   INTERACTIVE CONSTELLATION SYSTEM
========================================= */

(() => {
  const map = document.getElementById("constellation-map");
  const starContainer = document.getElementById("constellation-stars");
  const lineContainer = document.getElementById("constellation-lines");
  const ambientLayer = document.getElementById("stars-layer");
  const memoryCard = document.getElementById("memory-card");
  const starCount = document.getElementById("star-count");
  const filterButtons = document.querySelectorAll(".filter-btn");

  if (!map || !starContainer || !lineContainer || !memoryCard) {
    console.error("Two Stars, One Sky: Missing HTML elements.");
    return;
  }

  if (typeof memories === "undefined") {
    console.error("Two Stars, One Sky: memories.js was not loaded.");
    return;
  }

  let currentFilter = "all";
  let activeMemoryId = null;

  // STAR POSITIONS
  // x and y are percentages of the constellation map.

  const starPositions = {
    1: { x: 18, y: 28 },
    2: { x: 37, y: 58 },
    3: { x: 55, y: 25 },
    4: { x: 72, y: 55 },
    5: { x: 84, y: 25 },
    6: { x: 51, y: 79 }
  };

  // CREATE AMBIENT STARS

  function createAmbientStars() {
    if (!ambientLayer) return;

    ambientLayer.innerHTML = "";

    for (let i = 0; i < 85; i++) {
      const star = document.createElement("span");

      star.className = "ambient-star";

      star.style.left = Math.random() * 100 + "%";
      star.style.top = Math.random() * 100 + "%";

      const size = Math.random() * 2 + 1;

      star.style.width = size + "px";
      star.style.height = size + "px";

      star.style.animationDelay =
        Math.random() * 4 + "s";

      star.style.animationDuration =
        Math.random() * 3 + 2 + "s";

      ambientLayer.appendChild(star);
    }
  }

  // GET FILTERED MEMORIES

  function getVisibleMemories() {
    if (currentFilter === "all") {
      return memories;
    }

    return memories.filter(
      memory => memory.category === currentFilter
    );
  }

  // UPDATE STAR COUNT

  function updateStarCount(list) {
    if (!starCount) return;

    starCount.textContent =
      String(list.length).padStart(2, "0") + " MEMORIES";
  }

  // DRAW CONSTELLATION LINES

  function drawLines(list) {
    lineContainer.innerHTML = "";

    if (list.length < 2) return;

    const points = list
      .map(memory => starPositions[memory.id])
      .filter(Boolean);

    if (points.length < 2) return;

    const svgNS = "http://www.w3.org/2000/svg";

    const polyline = document.createElementNS(
      svgNS,
      "polyline"
    );

    polyline.setAttribute(
      "points",
      points.map(point => {
        return `${point.x * 10},${point.y * 6}`;
      }).join(" ")
    );

    polyline.setAttribute(
      "class",
      "constellation-line"
    );

    lineContainer.appendChild(polyline);
  }

  // SHOW EMPTY FILTER MESSAGE

  function showEmptyState() {
    memoryCard.innerHTML = `
      <div class="memory-placeholder">
        <span class="placeholder-star">✦</span>
        <h2>More Stars Are Coming</h2>
        <p>
          This part of our universe is still waiting
          <br>
          for its memories.
        </p>
      </div>
    `;
  }

  // SHOW MEMORY DETAILS

  function showMemory(memory) {
    if (!memory) return;

    activeMemoryId = memory.id;

    const categoryName = {
      kimtuyen: "KIM TUYẾN",
      daq: "ĐỒNG ÁNH QUỲNH",
      together: "A SHARED MEMORY"
    };

    memoryCard.innerHTML = `
      <div class="memory-detail">

        <div class="memory-topline">
          <span class="memory-category">
            ${categoryName[memory.category] || "MEMORY"}
          </span>

          <span class="memory-number">
            STAR NO. ${String(memory.id).padStart(2, "0")}
          </span>
        </div>

        <p class="memory-date">
          ${memory.date}
        </p>

        <h2 class="memory-title">
          ${memory.title}
        </h2>

        <div class="memory-divider"></div>

        <p class="memory-description">
          ${memory.description}
        </p>

        <p class="memory-label">
          ✦ ${memory.label || "A LITTLE MEMORY"}
        </p>

      </div>
    `;

    document
      .getElementById("memory-section")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

    renderStars();
  }

  // CREATE STAR BUTTONS

  function renderStars() {
    const visibleMemories = getVisibleMemories();

    starContainer.innerHTML = "";

    updateStarCount(visibleMemories);
    drawLines(visibleMemories);

    if (visibleMemories.length === 0) {
      showEmptyState();
      return;
    }

    visibleMemories.forEach(memory => {
      const position = starPositions[memory.id];

      if (!position) return;

      const star = document.createElement("button");

      star.type = "button";
      star.className =
        `memory-star ${memory.category}`;

      if (memory.id === activeMemoryId) {
        star.classList.add("active");
      }

      star.style.left = position.x + "%";
      star.style.top = position.y + "%";

      star.setAttribute(
        "aria-label",
        `${memory.date}: ${memory.title}`
      );

      star.title = memory.title;
      star.innerHTML = "✦";

      star.addEventListener("click", () => {
        showMemory(memory);
      });

      starContainer.appendChild(star);
    });
  }

  // FILTER BUTTONS

  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.filter;

      filterButtons.forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      activeMemoryId = null;

      renderStars();
      showEmptyState();
    });
  });

  // INITIALIZE

  createAmbientStars();
  renderStars();

})();
