#!/usr/bin/env python3
"""Build data/return-strength.json from the Return to Strength plan text."""
import json
from datetime import date, timedelta
from pathlib import Path

WEEKDAYS = [
    ["Mon", "Strength A · Lower body"],
    ["Tue", "Recumbent bike and hip mobility"],
    ["Wed", "Strength B · Upper body"],
    ["Thu", "Recumbent bike and golf mobility"],
    ["Fri", "Strength C · Full body"],
    ["Sat", "Rest"],
    ["Sun", "Rest"],
]
GOLF_WEEKDAYS = [
    ["Mon", "Strength A · Lower body and anti-rotation"],
    ["Tue", "Recumbent bike and hip mobility"],
    ["Wed", "Strength B · Upper body and grip"],
    ["Thu", "Recumbent bike and golf mobility"],
    ["Fri", "Strength C · Full body and rotation"],
    ["Sat", "Rest"],
    ["Sun", "Rest"],
]
INTERVAL = (
    "Easy, conversational pace. If breathing stays easy and the abdomen feels quiet, "
    "you may add 4 rounds of 1 minute a little quicker and 2 minutes easy. "
    "Skip the quicker bits if anything feels strained."
)


def row(lead, title, detail):
    return {"lead": lead, "title": title, "detail": detail}


def bike(minutes, extra=None):
    pace = extra or "Easy, conversational pace. If you cannot talk in full sentences, slow down."
    tue = [
        row(minutes, "Recumbent bike", pace),
        row("2 × 30 s / side", "Half-kneeling hip flexor stretch", "Back knee down, gently tuck the pelvis, stand tall"),
        row("2 × 30 s / side", "Figure-4 stretch", "Lying on the mat, ankle across the opposite knee, easy range"),
        row("2 × 8 / side", "Ankle rocks", "Knee over the toes, heel stays down"),
        row("6–8 breaths", "Gentle cat-cow", "Slow, comfortable range, no forcing"),
    ]
    thu = [
        row(minutes, "Recumbent bike", pace),
        row("2 × 5 / side", "Open-book stretch", "Side-lying, follow the top arm with your eyes, easy thoracic rotation"),
        row("2 × 5 / side", "Thread the needle", "From all fours, reach one arm under the other, breathe out as you reach"),
        row("2 × 8 / way", "Slow arm circles", "Standing, full easy circles, no shrug"),
        row("1–2 min", "Wrist circles and easy grip holds", "Light holds on a dumbbell or kettlebell handle, keep breathing"),
    ]
    return tue, thu


WEEKS = []


def add(week_id, dates, phase, a_title, c_title, days, a, b, c, tue, thu, note=""):
    WEEKS.append(
        {
            "id": week_id,
            "dates": dates,
            "phase": phase,
            "note": note,
            "aTitle": a_title,
            "cTitle": c_title,
            "days": days,
            "a": a,
            "b": b,
            "c": c,
            "tue": tue,
            "thu": thu,
        }
    )


tue, thu = bike("20 min")
add(
    "1",
    "Mon, Dec 14 to Sun, Dec 20, 2026",
    "Rebuild",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("2 × 8", "Goblet squat", "RPE 5, heels down, exhale as you stand"),
        row("2 × 8", "Romanian deadlift", "Kettlebell or dumbbells, soft knees, push the hips back, exhale as you stand"),
        row("2 × 6 / side", "Reverse lunge", "Short steps, a light weight at the chest if you have one that feels easy"),
        row("2 × 10", "Glute bridge", "Optional light dumbbell on the hips, exhale as you lift"),
        row("2 × 10", "Calf raise", "On the floor, pause at the top"),
        row("2 × 5 / side", "Dead bug", "Exhale as the leg reaches away, keep the lower back quiet"),
    ],
    [
        row("2 × 8", "Dumbbell bench press", "RPE 5, exhale as you press"),
        row("2 × 8 / side", "One-arm row", "Free hand on the bench, pull to the hip, not the chest"),
        row("2 × 8", "Seated dumbbell press", "Conservative load, sit tall on the bench, exhale as you press"),
        row("2 × 10", "Bent-over reverse fly", "Light weight, squeeze the shoulder blades"),
        row("2 × 20–30 s", "Farmer hold", "Light weights at your sides, breathe the whole time, do not hold your breath"),
        row("2 × 5 / side", "Bird dog", "Slow, reach long, no sag through the back"),
    ],
    [
        row("2 × 8", "Goblet squat", "The same weight as Monday, or a little lighter"),
        row("2 × 8", "Dumbbell bench press or hands-elevated push-up", "Hands on the bench for the push-up if that feels smoother"),
        row("2 × 8", "Romanian deadlift", "The same weight as Monday, or a little lighter"),
        row("2 × 20 s / side", "Suitcase hold", "One weight at your side, stay tall, keep breathing"),
        row("2 × 30 s / side", "Figure-4 stretch", "Lying on the mat, easy range"),
        row("5–8 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
)

tue, thu = bike("25 min")
add(
    "2",
    "Mon, Dec 21 to Sun, Dec 27, 2026",
    "Rebuild",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("3 × 8", "Goblet squat", "RPE 5–6, heels down, exhale as you stand"),
        row("3 × 8", "Romanian deadlift", "Kettlebell or dumbbells, soft knees, exhale as you stand"),
        row("3 × 6 / side", "Reverse lunge", "Short steps, a light weight at the chest"),
        row("3 × 10", "Glute bridge", "Optional light dumbbell on the hips"),
        row("3 × 10", "Calf raise", "On the floor, pause at the top"),
        row("2 × 6 / side", "Dead bug", "Exhale as the leg reaches away, keep the lower back quiet"),
    ],
    [
        row("3 × 8", "Dumbbell bench press", "RPE 5–6, exhale as you press"),
        row("3 × 8 / side", "One-arm row", "Free hand on the bench, pull to the hip"),
        row("3 × 8", "Seated dumbbell press", "Still conservative, exhale as you press"),
        row("2 × 12", "Bent-over reverse fly", "Light weight, squeeze the shoulder blades"),
        row("3 × 30 s", "Farmer hold", "Light weights, breathe the whole time"),
        row("2 × 6 / side", "Bird dog", "Slow, reach long, no sag"),
    ],
    [
        row("3 × 8", "Goblet squat", "The same weight as Monday, or a little lighter"),
        row("3 × 8", "Dumbbell bench press or hands-elevated push-up", "Choose the version that feels smoother"),
        row("3 × 8", "Romanian deadlift", "The same weight as Monday, or a little lighter"),
        row("3 × 20–30 s / side", "Suitcase hold", "One weight at your side, stay tall, keep breathing"),
        row("2 × 5 / side", "Open-book stretch", "Easy thoracic rotation on the mat"),
        row("5–8 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
    "Friday is Christmas Day. If you skip the session, do not make it up with a harder weekend workout.",
)

tue, thu = bike("25–30 min")
add(
    "3",
    "Mon, Dec 28, 2026 to Sun, Jan 3, 2027",
    "Rebuild",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("3 × 8", "Goblet squat", "RPE 6, heels down, exhale as you stand"),
        row("3 × 8", "Romanian deadlift", "Kettlebell or dumbbells, soft knees, exhale as you stand"),
        row("3 × 8 / side", "Reverse lunge", "Short steps, a light to moderate weight at the chest"),
        row("3 × 10", "Glute bridge", "Optional dumbbell on the hips"),
        row("3 × 12", "Calf raise", "On the floor, pause at the top"),
        row("2 × 6 / side", "Dead bug", "Exhale as the leg reaches away, keep the lower back quiet"),
    ],
    [
        row("3 × 8", "Dumbbell bench press", "RPE 6, exhale as you press"),
        row("3 × 8 / side", "One-arm row", "Free hand on the bench, pull to the hip"),
        row("3 × 8", "Seated dumbbell press", "Exhale as you press, stop if you need to hold your breath"),
        row("3 × 12", "Bent-over reverse fly", "Light weight, squeeze the shoulder blades"),
        row("3 × 30 s", "Farmer hold", "Light to moderate weights, breathe the whole time"),
        row("2 × 6 / side", "Bird dog", "Slow, reach long, no sag"),
    ],
    [
        row("3 × 8", "Goblet squat", "RPE 6, the same weight as Monday, or a little lighter"),
        row("3 × 8", "Dumbbell bench press or hands-elevated push-up", "Choose the version that feels smoother"),
        row("3 × 8", "Romanian deadlift", "The same weight as Monday, or a little lighter"),
        row("3 × 30 s / side", "Suitcase hold", "One weight at your side, stay tall, keep breathing"),
        row("2 × 5 / side", "Open-book stretch", "Easy thoracic rotation on the mat"),
        row("5–8 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
    "Friday is New Year’s Day. If you skip the session, that is fine; do not make it up with a harder weekend workout.",
)

tue, thu = bike("20 min")
add(
    "4",
    "Mon, Jan 4 to Sun, Jan 10, 2027",
    "Deload",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("2 × 8", "Goblet squat", "RPE 4–5, easier than week 3, same movements"),
        row("2 × 8", "Romanian deadlift", "Light, smooth, exhale as you stand"),
        row("2 × 6 / side", "Reverse lunge", "Comfortable range, no grinding"),
        row("2 × 10", "Glute bridge", "Bodyweight is enough this week"),
        row("2 × 10", "Calf raise", "Easy, pause at the top"),
        row("2 × 5 / side", "Dead bug", "Slow and easy, keep the breathing smooth"),
    ],
    [
        row("2 × 8", "Dumbbell bench press", "RPE 4–5, lighter than week 3"),
        row("2 × 8 / side", "One-arm row", "Pull to the hip, no strain"),
        row("2 × 8", "Seated dumbbell press", "Light, exhale as you press"),
        row("2 × 10", "Bent-over reverse fly", "Very light"),
        row("2 × 20 s", "Farmer hold", "Light, keep breathing"),
        row("2 × 5 / side", "Bird dog", "Slow and easy"),
    ],
    [
        row("2 × 8", "Goblet squat", "RPE 4–5, keep it easy"),
        row("2 × 8", "Dumbbell bench press or hands-elevated push-up", "The easier option is the right one this week"),
        row("2 × 8", "Romanian deadlift", "Light and smooth"),
        row("2 × 20 s / side", "Suitcase hold", "Light, stay tall, keep breathing"),
        row("2 × 5 / side", "Open-book stretch", "Easy thoracic rotation"),
        row("5 min", "Easy recumbent bike", "Cool down, or skip if Friday is a short mobility-only day"),
    ],
    tue,
    thu,
    "This is a deload week. Two easier sets are enough. A short bike and mobility session is fine if Friday does not fit.",
)

tue, thu = bike("30 min")
add(
    "5",
    "Mon, Jan 11 to Sun, Jan 17, 2027",
    "Build",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("3 × 8", "Goblet squat", "RPE 6, add a little weight if week 3 felt comfortable"),
        row("3 × 8", "Romanian deadlift", "Exhale as you stand, keep the back long"),
        row("3 × 6 / side", "Split squat", "Back foot can rest lightly. Stay with reverse lunges if balance feels off."),
        row("3 × 10", "Glute bridge", "Dumbbell on the hips if that still feels comfortable"),
        row("3 × 12", "Calf raise", "Pause at the top"),
        row("3 × 6 / side", "Dead bug", "Exhale as the leg reaches away"),
    ],
    [
        row("3 × 8", "Dumbbell bench press", "RPE 6, exhale as you press"),
        row("3 × 8 / side", "One-arm row", "Pull to the hip"),
        row("3 × 8", "Seated dumbbell press", "Exhale as you press"),
        row("3 × 12", "Bent-over reverse fly", "Light to moderate, squeeze the shoulder blades"),
        row("3 × 20–30 s / side", "Suitcase carry", "Walk a short path in the room, one weight at your side, stay tall, breathe"),
        row("2 × 20–30 s / side", "Side plank from the knees", "Stop if you feel abdominal strain or have to hold your breath"),
    ],
    [
        row("3 × 8", "Goblet squat", "RPE 6"),
        row("3 × 8", "Dumbbell bench press or hands-elevated push-up", "Choose the smoother version"),
        row("3 × 8", "Romanian deadlift", "Smooth, not a grind"),
        row("2 × 6 / direction", "Half-kneeling kettlebell halo", "Light bell, slow circles around the head, keep breathing"),
        row("3 × 30 s", "Farmer carry", "Walk a short path, breathe the whole time"),
        row("2 × 4 / side", "90/90 hip switches", "Easy range on the mat, no forcing"),
    ],
    tue,
    thu,
)

tue, thu = bike("30 min")
add(
    "6",
    "Mon, Jan 18 to Sun, Jan 24, 2027",
    "Build",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("3 × 8", "Goblet squat", "RPE 6–7, add a little weight only if last week felt solid"),
        row("3 × 8", "Romanian deadlift", "Exhale as you stand"),
        row("3 × 8 / side", "Split squat", "Stay with reverse lunges if balance is off"),
        row("2 × 6 / side", "Single-leg Romanian deadlift", "Light, use a hand on the bench for balance if you need it"),
        row("3 × 10", "Glute bridge", "Dumbbell on the hips if comfortable"),
        row("3 × 6 / side", "Dead bug", "Exhale as the leg reaches away"),
    ],
    [
        row("3 × 8", "Dumbbell bench press", "RPE 6–7, exhale as you press"),
        row("3 × 8 / side", "One-arm row", "Pull to the hip"),
        row("3 × 8", "Seated dumbbell press", "Exhale as you press"),
        row("3 × 12", "Bent-over reverse fly", "Squeeze the shoulder blades"),
        row("3 × 30–40 s / side", "Suitcase carry", "Walk a short path, stay tall, breathe"),
        row("3 × 20–30 s / side", "Side plank from the knees", "Stop if you feel abdominal strain"),
    ],
    [
        row("3 × 8", "Goblet squat", "RPE 6–7"),
        row("3 × 8", "Dumbbell bench press or hands-elevated push-up", "Choose the smoother version"),
        row("3 × 8", "Romanian deadlift", "Smooth, not a grind"),
        row("3 × 6 / direction", "Half-kneeling kettlebell halo", "Light bell, slow, keep breathing"),
        row("2 × 6 / side", "Standing hip-open steps", "No weight, step and gently open the hip, easy range"),
        row("3 × 30 s", "Farmer carry", "Walk a short path, breathe the whole time"),
    ],
    tue,
    thu,
)

tue, thu = bike("30 min", INTERVAL)
add(
    "7",
    "Mon, Jan 25 to Sun, Jan 31, 2027",
    "Build",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("3 × 6–8", "Goblet squat", "RPE 7, a little heavier is fine if you can still exhale on every rep"),
        row("3 × 6–8", "Romanian deadlift", "Exhale as you stand, keep 3 or so reps in reserve"),
        row("3 × 8 / side", "Split squat", "Controlled, no bounce"),
        row("3 × 8 / side", "Single-leg Romanian deadlift", "Light to moderate, use the bench for balance if you need it"),
        row("3 × 10", "Glute bridge", "Dumbbell on the hips if comfortable"),
        row("3 × 6 / side", "Dead bug", "Exhale as the leg reaches away"),
    ],
    [
        row("3 × 6–8", "Dumbbell bench press", "RPE 7, exhale as you press"),
        row("3 × 6–8 / side", "One-arm row", "Pull to the hip"),
        row("3 × 6–8", "Seated dumbbell press", "Heavier only if breathing stays easy"),
        row("3 × 12", "Bent-over reverse fly", "Squeeze the shoulder blades"),
        row("3 × 30–40 s / side", "Suitcase carry", "Walk a short path, stay tall, breathe"),
        row("3 × 20–30 s / side", "Side plank", "From the feet only if the kneeling version is easy and the abdomen stays comfortable; otherwise stay on the knees"),
    ],
    [
        row("3 × 6–8", "Goblet squat", "RPE 7"),
        row("3 × 6–8", "Dumbbell bench press or hands-elevated push-up", "Quality over load"),
        row("3 × 6–8", "Romanian deadlift", "Smooth, not a grind"),
        row("3 × 6 / direction", "Half-kneeling kettlebell halo", "Still slow and light, not a heavy lift"),
        row("2 × 6 / side", "Standing hip-open steps", "No weight, easy range"),
        row("3 × 30–40 s", "Farmer carry", "Breathe the whole time"),
    ],
    tue,
    thu,
    "This is the hardest week of the build. If a lift makes you hold your breath, drop the weight. Optional bike intervals are written into Tuesday and Thursday.",
)

tue, thu = bike("20–25 min")
add(
    "8",
    "Mon, Feb 1 to Sun, Feb 7, 2027",
    "Deload",
    "Monday · Strength A · Lower body",
    "Friday · Strength C · Full body",
    WEEKDAYS,
    [
        row("2 × 8", "Goblet squat", "RPE 5, lighter than week 7"),
        row("2 × 8", "Romanian deadlift", "Smooth, exhale as you stand"),
        row("2 × 6 / side", "Split squat", "Comfortable range"),
        row("2 × 6 / side", "Single-leg Romanian deadlift", "Light, balance first"),
        row("2 × 10", "Glute bridge", "Easy"),
        row("2 × 5 / side", "Dead bug", "Slow and easy"),
    ],
    [
        row("2 × 8", "Dumbbell bench press", "RPE 5, lighter than week 7"),
        row("2 × 8 / side", "One-arm row", "Pull to the hip"),
        row("2 × 8", "Seated dumbbell press", "Light, exhale as you press"),
        row("2 × 10", "Bent-over reverse fly", "Very light"),
        row("2 × 20–30 s / side", "Suitcase carry", "Easy walk, keep breathing"),
        row("2 × 20 s / side", "Side plank from the knees", "Easy, stop if anything feels strained"),
    ],
    [
        row("2 × 8", "Goblet squat", "RPE 5"),
        row("2 × 8", "Dumbbell bench press or hands-elevated push-up", "Keep it easy"),
        row("2 × 6 / direction", "Half-kneeling kettlebell halo", "Light and slow, a rehearsal for the next phase"),
        row("2 × 20 s", "Farmer carry", "Light, breathe the whole time"),
        row("2 × 4 / side", "90/90 hip switches", "Easy range"),
        row("2 × 5 / side", "Open-book stretch", "Easy thoracic rotation"),
    ],
    tue,
    thu,
    "A planned easier week before golf-specific work steps up. No quicker bike intervals this week.",
)

tue, thu = bike("30 min")
add(
    "9",
    "Mon, Feb 8 to Sun, Feb 14, 2027",
    "Golf prep",
    "Monday · Strength A · Lower body and anti-rotation",
    "Friday · Strength C · Full body and rotation",
    GOLF_WEEKDAYS,
    [
        row("3 × 6–8", "Goblet squat", "RPE 6–7, exhale as you stand"),
        row("3 × 6–8", "Romanian deadlift", "Smooth, keep reps in reserve"),
        row("3 × 8 / side", "Split squat", "Controlled, no bounce"),
        row("3 × 8 / side", "Single-leg Romanian deadlift", "Light to moderate, bench for balance if needed"),
        row("3 × 30–40 s / side", "Suitcase carry", "Stay tall, resist leaning, breathe"),
        row("3 × 8 / side", "Anti-rotation hold", "Athletic stance, hold one kettlebell or dumbbell at the chest, move it a few inches left and right without letting the ribs turn, exhale"),
    ],
    [
        row("3 × 6–8", "Dumbbell bench press", "RPE 6–7, exhale as you press"),
        row("3 × 6–8 / side", "One-arm row", "Pull to the hip"),
        row("3 × 6–8", "Seated dumbbell press", "Exhale as you press"),
        row("3 × 12", "Bent-over reverse fly", "Squeeze the shoulder blades"),
        row("3 × 30–40 s", "Farmer carry", "A bit heavier than phase 2 only if breathing stays easy"),
        row("2 × 20–30 s", "Bottoms-up kettlebell hold", "Very light, one arm or both, stop if the shoulder feels unstable"),
    ],
    [
        row("3 × 6–8", "Goblet squat", "RPE 6–7"),
        row("3 × 6–8", "Dumbbell bench press or hands-elevated push-up", "Quality over load"),
        row("3 × 6 / direction", "Half-kneeling kettlebell halo", "Light and slow"),
        row("2 × 6 / side", "Standing rotation with a light dumbbell", "Athletic stance, small range, exhale as you rotate. This is not a power swing."),
        row("2 rounds", "90/90 hip switches and open books", "Easy range, a reset after the loaded work"),
        row("5–8 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
    "Golf-specific work steps up this week. Keep rotation slow and light, and stop it if you feel abdominal strain or heartburn.",
)

tue, thu = bike("30 min", INTERVAL)
add(
    "10",
    "Mon, Feb 15 to Sun, Feb 21, 2027",
    "Golf prep",
    "Monday · Strength A · Lower body and anti-rotation",
    "Friday · Strength C · Full body and rotation",
    GOLF_WEEKDAYS,
    [
        row("3 × 6–8", "Goblet squat", "RPE 7, only if you can still exhale on every rep"),
        row("3 × 6–8", "Romanian deadlift", "Smooth, keep reps in reserve"),
        row("3 × 8 / side", "Split squat", "Controlled"),
        row("3 × 8 / side", "Single-leg Romanian deadlift", "Light to moderate"),
        row("3 × 30–40 s / side", "Suitcase carry", "Stay tall, resist leaning, breathe"),
        row("3 × 8 / side", "Anti-rotation hold", "Athletic stance, small left-right move at the chest without letting the ribs turn, exhale"),
    ],
    [
        row("3 × 6–8", "Dumbbell bench press", "RPE 7, exhale as you press"),
        row("3 × 6–8 / side", "One-arm row", "Pull to the hip"),
        row("3 × 6–8", "Seated dumbbell press", "Exhale as you press"),
        row("3 × 12", "Bent-over reverse fly", "Squeeze the shoulder blades"),
        row("3 × 30–40 s", "Farmer carry", "Breathe the whole time"),
        row("3 × 20–30 s", "Bottoms-up kettlebell hold", "Still very light, stop if the shoulder feels unstable"),
    ],
    [
        row("3 × 6–8", "Goblet squat", "RPE 7"),
        row("3 × 6 / direction", "Half-kneeling kettlebell halo", "Light and slow"),
        row("3 × 6 / side", "Standing rotation with a light dumbbell", "Athletic stance, a little more range than week 9 only if there is no strain or heartburn, exhale as you rotate"),
        row("2 × 6 / side", "Half-kneeling kettlebell chop", "Light bell, diagonal and slow, exhale as you chop, not a swing"),
        row("2 rounds", "90/90 hip switches and open books", "Easy range"),
        row("5–8 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
)

tue, thu = bike("30 min", INTERVAL)
add(
    "11",
    "Mon, Feb 22 to Sun, Feb 28, 2027",
    "Golf prep",
    "Monday · Strength A · Lower body and anti-rotation",
    "Friday · Strength C · Full body and rotation",
    GOLF_WEEKDAYS,
    [
        row("3 × 6–8", "Goblet squat", "RPE 7, no breath-holding"),
        row("3 × 6–8", "Romanian deadlift", "Smooth, keep reps in reserve"),
        row("3 × 8 / side", "Split squat", "Controlled"),
        row("3 × 8 / side", "Single-leg Romanian deadlift", "Moderate, balance first"),
        row("3 × 40 s / side", "Suitcase carry", "Stay tall, resist leaning, breathe"),
        row("3 × 8 / side", "Anti-rotation hold", "Athletic stance, small left-right move at the chest without letting the ribs turn, exhale"),
    ],
    [
        row("3 × 6–8", "Dumbbell bench press", "RPE 7, exhale as you press"),
        row("3 × 6–8 / side", "One-arm row", "Pull to the hip"),
        row("3 × 6–8", "Seated dumbbell press", "Exhale as you press"),
        row("3 × 12", "Bent-over reverse fly", "Squeeze the shoulder blades"),
        row("3 × 40 s", "Farmer carry", "Breathe the whole time"),
        row("3 × 20–30 s / side", "Side plank", "From the knees or feet as tolerated, stop at any abdominal strain"),
    ],
    [
        row("3 × 6–8", "Goblet squat", "RPE 7, quality over load"),
        row("3 × 6 / direction", "Half-kneeling kettlebell halo", "Light and slow"),
        row("3 × 6 / side", "Standing rotation with a light dumbbell", "Athletic stance, comfortable golf-like range only if week 10 felt quiet, exhale as you rotate, not a power swing"),
        row("3 × 6 / side", "Half-kneeling kettlebell chop", "Light bell, diagonal and slow, exhale as you chop"),
        row("2 rounds", "90/90 hip switches and open books", "Easy range"),
        row("5–8 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
    "The peak work week, not a max-strength test. Leave a few reps in reserve on every lift.",
)

tue, thu = bike("20–25 min")
add(
    "12",
    "Mon, Mar 1 to Sun, Mar 7, 2027",
    "Taper",
    "Monday · Strength A · Lower body and anti-rotation",
    "Friday · Strength C · Full body and rotation",
    GOLF_WEEKDAYS,
    [
        row("2 × 6–8", "Goblet squat", "RPE 5–6, lighter than week 11"),
        row("2 × 6–8", "Romanian deadlift", "Smooth and easy"),
        row("2 × 6 / side", "Split squat", "Comfortable range"),
        row("2 × 20–30 s / side", "Suitcase carry", "Easy, stay tall, breathe"),
        row("2 × 6 / side", "Anti-rotation hold", "Light, crisp, not a grind"),
        row("2 × 5 / side", "Dead bug", "Easy closer"),
    ],
    [
        row("2 × 6–8", "Dumbbell bench press", "RPE 5–6, lighter than week 11"),
        row("2 × 6–8 / side", "One-arm row", "Pull to the hip"),
        row("2 × 6–8", "Seated dumbbell press", "Light, exhale as you press"),
        row("2 × 20–30 s", "Farmer carry", "Easy, keep breathing"),
        row("2 × 20 s", "Bottoms-up kettlebell hold", "Very light, or skip if the shoulder feels off"),
        row("2 × 8", "Bent-over reverse fly", "Very light"),
    ],
    [
        row("2 × 6–8", "Goblet squat", "RPE 5–6"),
        row("2 × 6 / direction", "Half-kneeling kettlebell halo", "Light and smooth"),
        row("2 × 6 / side", "Standing rotation with a light dumbbell", "Comfortable range, exhale as you rotate, quality not power"),
        row("2 × 6 / side", "Half-kneeling kettlebell chop", "Light, slow, exhale as you chop"),
        row("2 rounds", "90/90 hip switches and open books", "Easy range, leave feeling loose"),
        row("5 min", "Easy recumbent bike", "Cool down"),
    ],
    tue,
    thu,
    "A taper week, not a test week. Leave Friday feeling fresh for spring golf practice as the weather allows, then keep building from there rather than jumping into long days.",
)

DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
START = date(2026, 12, 14)


def expand():
    out_weeks = []
    for index, week in enumerate(WEEKS):
        week_start = START + timedelta(days=7 * index)
        days = []
        for offset, dow in enumerate(DOW):
            day = week_start + timedelta(days=offset)
            label = week["days"][offset][1]
            if offset == 0:
                rows = week["a"]
                heading = week["aTitle"]
            elif offset == 1:
                rows = week["tue"]
                heading = LONG[offset] + " · " + label
            elif offset == 2:
                rows = week["b"]
                heading = LONG[offset] + " · " + label
            elif offset == 3:
                rows = week["thu"]
                heading = LONG[offset] + " · " + label
            elif offset == 4:
                rows = week["c"]
                heading = week["cTitle"]
            else:
                rows = []
                heading = LONG[offset] + " · Rest"
            days.append(
                {
                    "date": day.isoformat(),
                    "dow": dow,
                    "label": label,
                    "heading": heading,
                    "rest": offset >= 5,
                    "rows": rows,
                }
            )
        out_weeks.append(
            {
                "id": week["id"],
                "dates": week["dates"],
                "start": days[0]["date"],
                "end": days[-1]["date"],
                "phase": week["phase"],
                "note": week["note"],
                "days": days,
            }
        )
    return {
        "id": "return-to-strength",
        "name": "Return to Strength",
        "start": "2026-12-14",
        "end": "2027-03-07",
        "weeks": out_weeks,
    }


def main():
    plan = expand()
    assert len(plan["weeks"]) == 12
    assert plan["weeks"][0]["days"][0]["date"] == "2026-12-14"
    assert plan["weeks"][0]["days"][1]["date"] == "2026-12-15"
    assert plan["weeks"][-1]["days"][-1]["date"] == "2027-03-07"
    assert plan["weeks"][0]["days"][0]["rows"][0]["title"] == "Goblet squat"
    assert plan["weeks"][6]["days"][1]["rows"][0]["detail"].startswith("Easy, conversational pace. If breathing")
    assert "New Year" in plan["weeks"][2]["note"]
    dest = Path(__file__).resolve().parents[1] / "data" / "return-strength.json"
    dest.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(dest, "weeks", len(plan["weeks"]), "bytes", dest.stat().st_size)


if __name__ == "__main__":
    main()
