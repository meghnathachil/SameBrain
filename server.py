
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from datetime import date
from pathlib import Path
import random
import json

app = FastAPI()

BASE_DIR = Path(__file__).parent

PUZZLE_FILE = BASE_DIR / "puzzles.json"

puzzles = json.loads(
    PUZZLE_FILE.read_text()
)


@app.get("/api/puzzle")
def get_puzzle(
    difficulty: str = "easy",
    mode: str = "endless",
    index: int = 0,
    exclude: str = ""
):

    if mode not in ["daily", "endless"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid game mode"
        )

    if index < 0:
        raise HTTPException(
            status_code=400,
            detail="Invalid puzzle index"
        )

    if not puzzles:
        raise HTTPException(
            status_code=503,
            detail="No puzzles available"
        )

    excluded = {
        word.strip().lower()
        for word in exclude.split(",")
        if word.strip()
    }

    # DAILY CHALLENGE

    if mode == "daily":

        today = date.today().isoformat()

        daily_puzzles = puzzles.copy()

        random.Random(today).shuffle(
            daily_puzzles
        )

        return daily_puzzles[
            index % len(daily_puzzles)
        ]

    # ENDLESS MODE

    available = [
        puzzle for puzzle in puzzles
        if puzzle["answer"].lower() not in excluded
    ]

    # Restart when all puzzles have been played

    if not available:
        available = puzzles

    return random.choice(available)


@app.get("/")
def home():
    return FileResponse(
        BASE_DIR / "index.html"
    )


@app.get("/style.css")
def stylesheet():
    return FileResponse(
        BASE_DIR / "style.css",
        media_type="text/css"
    )


@app.get("/game.js")
def javascript():
    return FileResponse(
        BASE_DIR / "game.js",
        media_type="application/javascript"
    )
