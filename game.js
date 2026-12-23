
const ROUND_TIME = 25;

let mode = "daily";
let currentPuzzle = null;
let round = 1;
let solved = 0;
let streak = 0;
let score = 0;
let timeLeft = ROUND_TIME;
let bestTime = null;
let timerInterval;
let deadline;
let playing = false;
let loading = false;
let soundEnabled = true;
let reactionTimeout;
let particleTimeout;
let audioContext;

let usedAnswers = [];
let dailyIndex = 0;

const $ = id => document.getElementById(id);

const arena = $("arena");
const timer = $("timer");
const timerRing = $("timer-ring");
const timerLabel = $("timer-label");
const guess = $("guess");
const guessForm = $("guess-form");
const message = $("message");
const startButton = $("start-button");
const revealButton = $("reveal-button");
const nextButton = $("next-button");

let stats = JSON.parse(
    localStorage.getItem("samebrainStats") || "null"
) || {
    totalSolved: 0,
    highScore: 0,
    bestStreak: 0,
    fastestAnswer: null
};

function getDifficulty() {
    return "easy";
}

// LOAD AI PUZZLES

async function loadPuzzle() {
    if (loading) return;

    loading = true;
    playing = false;

    clearInterval(timerInterval);
    clearTimeout(reactionTimeout);
    clearTimeout(particleTimeout);

    arena.className = "loading";

    $("particles").innerHTML = "";

    timerRing.style.boxShadow = "";
    timer.style.fontSize = "";
    timer.style.color = "#d4fa76";
    timerRing.style.background = "#2b2e35";

    startButton.hidden = true;
    nextButton.hidden = true;
    revealButton.hidden = true;
    guessForm.hidden = true;

    message.textContent = "Finding your next connection...";
    message.style.color = "#85858f";

    timer.textContent = "...";
    timerLabel.textContent = "LOADING";

    document.querySelectorAll(".clue").forEach(clue => {
        clue.textContent = "...";
    });

    const params = new URLSearchParams({
        difficulty: "easy",
        mode: mode,
        index: dailyIndex,
        exclude: usedAnswers.join(",")
    });

    try {
        const response = await fetch(`/api/puzzle?${params}`);

        if (!response.ok) {
            throw new Error("Unable to load puzzle");
        }

        currentPuzzle = await response.json();

        if (
            !Array.isArray(currentPuzzle.clues) ||
            currentPuzzle.clues.length !== 5 ||
            typeof currentPuzzle.answer !== "string"
        ) {
            throw new Error("Invalid puzzle");
        }

        // Restart the collection when all puzzles
        // have been played.

        if (usedAnswers.includes(currentPuzzle.answer)) {
            usedAnswers = [];
        }

        usedAnswers.push(currentPuzzle.answer);

        dailyIndex++;

        displayPuzzle();

    } catch (error) {
        console.error(error);

        arena.className = "";

        message.textContent =
            "Couldn't load a puzzle. Please try again.";

        message.style.color = "#ff405d";

        startButton.textContent = "Try again";
        startButton.hidden = false;

    } finally {
        loading = false;
    }
}

// DISPLAY WORDS

function displayPuzzle() {
    arena.className = "";

    const clues = document.querySelectorAll(".clue");

    clues.forEach((clue, index) => {
        clue.textContent = currentPuzzle.clues[index];

        if (!window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches) {
            clue.animate(
                [
                    {
                        opacity: 0,
                        scale: 0.3,
                        filter: "blur(8px)"
                    },
                    {
                        opacity: 1,
                        scale: 1.1,
                        filter: "blur(0px)"
                    },
                    {
                        opacity: 1,
                        scale: 1
                    }
                ],
                {
                    duration: 450,
                    easing: "ease-out"
                }
            );
        }
    });

    guess.value = "";

    guessForm.hidden = false;
    revealButton.hidden = false;
    nextButton.hidden = true;

    message.textContent =
        "Find the word that connects all five.";

    message.style.color = "#85858f";

    updateScoreboard();
    startTimer();

    guess.focus();
}

// COUNTDOWN

function startTimer() {
    clearInterval(timerInterval);

    timeLeft = ROUND_TIME;
    playing = true;

    deadline = Date.now() + ROUND_TIME * 1000;

    timer.style.fontSize = "";
    timerLabel.textContent = "SECONDS";

    updateTimer();

    timerInterval = setInterval(() => {
        timeLeft = Math.max(
            0,
            (deadline - Date.now()) / 1000
        );

        updateTimer();

        if (timeLeft <= 0) {
            revealAnswer(true);
        }
    }, 50);
}

function updateTimer() {
    timer.textContent = Math.ceil(timeLeft);

    const percentage = timeLeft / ROUND_TIME * 100;

    let color = "#d4fa76";

    if (timeLeft <= 10) {
        color = "#ffc46b";
    }

    if (timeLeft <= 5 || arena.classList.contains("wrong")) {
        color = "#ff405d";
    }

    timer.style.color = color;

    timerRing.style.background =
        `conic-gradient(
            ${color} ${percentage}%,
            #2b2e35 ${percentage}%
        )`;

    arena.classList.toggle("urgent", timeLeft <= 5);
}

// CHECK ANSWER

function normalizeAnswer(answer) {
    return answer
        .trim()
        .toLowerCase()
        .replace(/[\s-]/g, "");
}

guessForm.addEventListener("submit", event => {
    event.preventDefault();

    if (!playing || !currentPuzzle) return;

    if (Date.now() >= deadline) {
        revealAnswer(true);
        return;
    }

    const userAnswer = normalizeAnswer(guess.value);

    if (!userAnswer) return;

    const correctAnswer = normalizeAnswer(
        currentPuzzle.answer
    );

    if (userAnswer === correctAnswer) {
        correctGuess();
    } else {
        wrongGuess();
    }
});

// CORRECT ANSWER

function correctGuess() {
    playing = false;

    clearInterval(timerInterval);
    clearTimeout(reactionTimeout);

    timeLeft = Math.max(
        0,
        (deadline - Date.now()) / 1000
    );

    const elapsed = ROUND_TIME - timeLeft;

    const speedBonus = Math.floor(timeLeft * 4);
    const points = 100 + speedBonus;

    solved++;
    streak++;
    score += points;

    if (bestTime === null || elapsed < bestTime) {
        bestTime = elapsed;
    }

    arena.className = "correct";

    timer.textContent = currentPuzzle.answer.toUpperCase();

    timer.style.fontSize =
        currentPuzzle.answer.length > 7 ? "17px" : "23px";

    timer.style.color = "#50ff9b";
    timerLabel.textContent = "CONNECTED";

    timerRing.style.background = "#50ff9b";
    timerRing.style.boxShadow = "";

    message.textContent =
        `Connection made! +${points} points`;

    message.style.color = "#50ff9b";

    particleTimeout = setTimeout(() => {
        if (arena.classList.contains("correct")) {
            createParticles();
        }
    }, 550);

    playSound("correct");

    stats.totalSolved++;

    stats.highScore = Math.max(
        stats.highScore,
        score
    );

    stats.bestStreak = Math.max(
        stats.bestStreak,
        streak
    );

    if (
        stats.fastestAnswer === null ||
        elapsed < stats.fastestAnswer
    ) {
        stats.fastestAnswer = elapsed;
    }

    saveStats();
    updateScoreboard();

    animateElement($("score"), "score-pop");
    animateElement($("solved"), "score-pop");
    animateElement($("streak"), "score-pop");

    if (solved % 5 === 0) {
        message.textContent =
            `Milestone reached! ${solved} connections made!`;

        animateElement($("progress"), "milestone-pop");
    }

    finishRound();
}

// WRONG ANSWER

function wrongGuess() {
    clearTimeout(reactionTimeout);

    arena.className = "";

    void arena.offsetWidth;

    arena.className = "wrong";

    timer.style.color = "#ff405d";

    message.textContent = "Not quite. Try again!";
    message.style.color = "#ff405d";

    animateElement(guess, "input-error");

    playSound("wrong");

    guess.select();

    reactionTimeout = setTimeout(() => {
        if (playing) {
            arena.className = "";

            message.textContent = "Keep thinking...";
            message.style.color = "#85858f";

            updateTimer();
        }
    }, 650);
}

// REVEAL ANSWER

function revealAnswer(timedOut = false) {
    if (!playing) return;

    playing = false;

    clearInterval(timerInterval);
    clearTimeout(reactionTimeout);

    streak = 0;

    arena.className = "revealed";

    timer.textContent = currentPuzzle.answer.toUpperCase();

    timer.style.fontSize =
        currentPuzzle.answer.length > 7 ? "17px" : "23px";

    timer.style.color = "#ffc46b";

    timerLabel.textContent = timedOut
        ? "TIME'S UP"
        : "REVEALED";

    timerRing.style.background = "#ffc46b";
    timerRing.style.boxShadow = "";

    message.textContent =
        `Answer: ${currentPuzzle.answer.toUpperCase()}. ` +
        (currentPuzzle.explanation || "");

    message.style.color = "#ffc46b";

    playSound("reveal");

    updateScoreboard();
    finishRound();
}

function finishRound() {
    guessForm.hidden = true;
    revealButton.hidden = true;
    nextButton.hidden = false;

    animateElement(nextButton, "button-enter");
}

function animateElement(element, className) {
    element.classList.remove(className);

    void element.offsetWidth;

    element.classList.add(className);
}

// GREEN PARTICLE EXPLOSION

function createParticles() {
    const container = $("particles");

    container.innerHTML = "";

    if (window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches) return;

    for (let i = 0; i < 65; i++) {
        const particle = document.createElement("div");

        particle.className = "particle";

        const angle = Math.random() * Math.PI * 2;
        const distance = 60 + Math.random() * 200;

        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;

        particle.style.setProperty("--x", `${x}px`);
        particle.style.setProperty("--y", `${y}px`);

        const size = 3 + Math.random() * 6;

        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;

        particle.style.animationDuration =
            `${0.6 + Math.random() * 0.6}s`;

        const colors = [
            "#50ff9b",
            "#a0ffcb",
            "#ffffff",
            "#d4fa76"
        ];

        particle.style.background =
            colors[Math.floor(Math.random() * colors.length)];

        container.appendChild(particle);
    }

    particleTimeout = setTimeout(() => {
        container.innerHTML = "";
    }, 1300);
}

// SOUND EFFECTS

function playSound(type) {
    if (!soundEnabled) return;

    try {
        if (!audioContext) {
            audioContext = new (
                window.AudioContext ||
                window.webkitAudioContext
            )();
        }

        audioContext.resume().catch(() => {});

        const notes = {
            correct: [523, 659, 784, 1046],
            wrong: [220, 150],
            reveal: [440, 330]
        };

        notes[type].forEach((frequency, index) => {
            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();

            const start = audioContext.currentTime
                + index * 0.1;

            oscillator.type = "sine";
            oscillator.frequency.value = frequency;

            gain.gain.setValueAtTime(0.08, start);

            gain.gain.exponentialRampToValueAtTime(
                0.001,
                start + 0.2
            );

            oscillator.connect(gain);
            gain.connect(audioContext.destination);

            oscillator.start(start);
            oscillator.stop(start + 0.2);
        });

    } catch (error) {
        console.log("Sound unavailable");
    }
}

// SCOREBOARD

function updateScoreboard() {
    $("round").textContent =
        String(round).padStart(2, "0");

    $("difficulty").textContent = "Easy";
    $("streak").textContent = streak;
    $("score").textContent = score;
    $("solved").textContent = solved;

    $("best-time").textContent =
        bestTime === null
            ? "--"
            : `${bestTime.toFixed(1)}s`;

    const progress =
        solved > 0 && solved % 5 === 0
            ? 5
            : solved % 5;

    $("progress-text").textContent = `${progress} / 5`;

    $("progress").innerHTML = "";

    for (let i = 0; i < 5; i++) {
        const segment = document.createElement("div");

        segment.className =
            i < progress ? "segment filled" : "segment";

        $("progress").appendChild(segment);
    }
}

// SAVE STATISTICS

function saveStats() {
    localStorage.setItem(
        "samebrainStats",
        JSON.stringify(stats)
    );
}

$("stats-button").addEventListener("click", () => {
    $("total-solved").textContent = stats.totalSolved;
    $("high-score").textContent = stats.highScore;
    $("best-streak").textContent = stats.bestStreak;

    $("fastest-answer").textContent =
        stats.fastestAnswer === null
            ? "--"
            : `${stats.fastestAnswer.toFixed(1)}s`;

    $("stats-dialog").showModal();
});

$("close-stats").addEventListener("click", () => {
    $("stats-dialog").close();
});

// GAME MODES

function changeMode(newMode) {
    if (loading || mode === newMode) return;

    clearInterval(timerInterval);
    clearTimeout(reactionTimeout);
    clearTimeout(particleTimeout);

    mode = newMode;
    playing = false;

    round = 1;
    solved = 0;
    streak = 0;
    score = 0;
    bestTime = null;

    usedAnswers = [];
    dailyIndex = 0;

    $("daily-mode").classList.toggle(
        "active",
        mode === "daily"
    );

    $("endless-mode").classList.toggle(
        "active",
        mode === "endless"
    );

    updateScoreboard();
    loadPuzzle();
}

$("daily-mode").addEventListener("click", () => {
    changeMode("daily");
});

$("endless-mode").addEventListener("click", () => {
    changeMode("endless");
});

// BUTTONS

startButton.addEventListener("click", () => {
    if (soundEnabled && !audioContext) {
        try {
            audioContext = new (
                window.AudioContext ||
                window.webkitAudioContext
            )();
        } catch (error) {
            console.log("Sound unavailable");
        }
    }

    loadPuzzle();
});

nextButton.addEventListener("click", () => {
    if (loading) return;

    round++;
    loadPuzzle();
});

revealButton.addEventListener("click", () => {
    revealAnswer();
});

$("sound-button").addEventListener("click", () => {
    soundEnabled = !soundEnabled;

    $("sound-button").textContent =
        soundEnabled ? "Sound: On" : "Sound: Off";
});

updateScoreboard();
