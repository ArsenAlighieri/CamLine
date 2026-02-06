# CamLine Teleprompter

**CamLine** is a modern, high-performance teleprompter application for Windows, designed to facilitate direct eye contact during video calls and recordings. It features a unique "Notch" design that sits unobtrusively at the top of your screen, directly under your webcam, with a glassy, transparent aesthetic.

![CamLine Screenshot](https://via.placeholder.com/800x400?text=CamLine+Preview) 
*(Replace with actual screenshot)*

## ✨ Features

*   **Stealthy Notch UI**: A shaped, transparent window that hugs the top of your screen, blending perfectly with your desktop using a blurry glass effect and dark gradient.
*   **Always On Top**: Stays visible over Zoom, Teams, OBS, or any other application.
*   **Global Hotkeys**: Control playback (Play/Pause: `F9`) from anywhere, even while focused on another app.
*   **Distraction-Free**: The main control dashboard minimizes to the taskbar automatically when you start prompting.
*   **Smart Scrolling**:
    *   Variable speed control (WPM or Pixels/sec).
    *   Smooth 60fps scrolling engine.
    *   "Click-through" mode for interacting with windows behind the text.
*   **Rich Text Editor**: Compose and edit scripts directly in the app.
*   **Customizable**:
    *   Adjust font size, line height, and opacity.
    *   Bookmarks support to jump between sections.
    *   Resizable camera/notch constraints.

## 🚀 Installation

### Prerequisites
*   Node.js (v16 or higher)
*   npm or yarn

### Setup
1.  Clone the repository:
    ```bash
    git clone https://github.com/yourusername/HidePrompter.git
    cd HidePrompter
    ```
2.  Install dependencies:
    ```bash
    npm install
    # Ensure electron is installed correctly
    npm install electron --save-dev
    ```
3.  Run the application (Development Mode):
    ```bash
    npm run dev
    ```

## 📦 Build for Production

To create a standalone `.exe` installer for Windows:

```bash
npm run build
```
The output will be in the `dist/` directory.

## 🛠 Tech Stack

*   **Electron**: Cross-platform desktop runtime.
*   **React**: UI components and state management.
*   **Vite**: Fast build tool and dev server.
*   **CSS Modules**: Custom styling with glassmorphism effects.

## 🎮 Usage

1.  **Write/Paste Script**: Use the dashboard editor on the right.
2.  **Configure**: Set your desired speed and font settings on the left panel.
3.  **Start**: Click "Play". The dashboard will minimize, and the Notch Window will start scrolling your text at the top of the screen.
4.  **Control**:
    *   **F9**: Toggle Play/Pause
    *   **Esc**: Stop and Restore Dashboard (if configured)
    *   **Taskbar Icon**: Click to restore the Dashboard.

## 📄 License

MIT
