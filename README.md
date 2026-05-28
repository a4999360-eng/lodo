# Luxury Ludo | Obsidian Series

A high-end, minimalist Ludo web application built with a focus on luxury aesthetics and smooth animations.

## Features
- **Luxury Dark Mode**: Obsidian black and deep charcoal UI with golden accents.
- **Glassmorphism**: Transparent, blurred interfaces for player bases and piece elements.
- **Procedural Audio**: Elegant synth sounds generated via Web Audio API.
- **3D Dice**: Realistic CSS-driven 3D dice rolling animation.
- **Responsive Design**: Optimized for both Desktop and Mobile play.
- **Modular Architecture**: Clean separation of concerns (Engine, UI, Audio).

## How to Run
1. Open `index.html` in any modern web browser.
2. Select your kingdom (2, 3, or 4 players).
3. Roll the dice to enter the arena.

## Technical Details
- **Logic**: `js/ludoEngine.js`
- **UI & Animations**: `js/uiController.js`
- **Audio**: `js/audioManager.js`
- **Main Controller**: `js/main.js`

## Future Integration
The `LudoEngine` class maintains a pure serializable state, making it trivial to sync with Firebase Realtime Database or Firestore for online multiplayer capability.
