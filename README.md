# Air Mouse - Gesture Control Web App

A modern web-based air mouse application that uses real-time hand gesture recognition to control a virtual cursor in the browser. Built with JavaScript, MediaPipe Hands, and TensorFlow.js.

## Features

- **Real-time Hand Tracking**: Uses MediaPipe Hands for accurate hand detection and landmark tracking
- **Gesture Recognition**: Supports multiple gestures for cursor control, clicking, and scrolling
- **Virtual Cursor**: Smooth, responsive cursor movement with visual feedback
- **Modern UI**: Cyber-style interface with dark/light mode toggle
- **Performance Optimized**: Maintains 20+ FPS with low CPU usage
- **Responsive Design**: Works on desktop browsers

## Gestures

- **Move Cursor**: Open palm (all fingers raised) OR only index finger raised
- **Scroll**: Index + middle fingers raised (move up/down to scroll)
- **Left Click**: Index finger + thumb pinch
- **Right Click**: Middle finger + thumb pinch
- **Double Click**: Thumb + ring finger pinch

## Setup Instructions

1. **Clone or Download** the project files
2. **Open** `index.html` in a modern web browser (Chrome, Firefox, Edge recommended)
3. **Allow** webcam access when prompted
4. **Click** "Start Hand Tracking" to begin

### Run with Python 3.12

If you want to serve the app using Python 3.12, use the included `server.py`:

```bash
python3.12 server.py
```

Or if `python3.12` is not available directly, use:

```bash
python server.py
```

This script uses the built-in Python modules by default and can optionally use `aiohttp` if installed.

### Python Virtual Environment Setup

Use a virtual environment to install optional dependencies safely:

```bash
python3.12 -m venv .venv
source .venv/Scripts/activate    # Windows PowerShell
# or use .venv\Scripts\activate.bat for Windows CMD
pip install -r requirements.txt
```

To run the server with the optional fast dependency:

```bash
python server.py --prefer-aiohttp
```

### Python OpenCV + MediaPipe App

This project now includes a full Python Air Mouse app using OpenCV and MediaPipe:

```bash
python air_mouse.py
```

To enable system cursor control with gesture movement and clicks:

```bash
python air_mouse.py --control-cursor
```

If you want to use a different camera index or resolution:

```bash
python air_mouse.py --camera 1 --width 1280 --height 720
```

Press `Q` to quit the app. Press `T` while running to toggle system cursor control on/off.

### Python OpenCV + MediaPipe Demo

If you prefer the simpler hand-tracking demo instead of the full Air Mouse app, use:

```bash
python python_hand_tracking.py
```

Press `Q` to quit the demo window.

### Quick Camera Test

If the camera is not working:
1. Open [camera-test.html](camera-test.html) in your browser
2. This diagnostic tool will test your camera configuration
3. Check the results and follow the recommendations

## Browser Requirements

- Modern browser with WebRTC support (Chrome 88+, Firefox 85+, Edge 88+)
- Webcam access permission
- JavaScript enabled
- HTTPS or localhost (webcam requires secure context)

## Dependencies

The app uses CDN links for the following libraries:
- TensorFlow.js v4.15.0
- MediaPipe Hands v0.4.1646424915
- MediaPipe Drawing Utils v0.3.1624666670

No installation required - everything loads from CDN.

## File Structure

```
air-touch/
├── index.html          # Main HTML file
├── styles.css          # CSS styles
├── main.js            # Application initialization
├── handTracking.js    # Webcam and MediaPipe integration
├── gestureController.js # Gesture detection logic
├── cursorController.js  # Virtual cursor control
└── README.md          # This file
```

## Controls

- **Enable/Disable**: Toggle gesture control on/off
- **Pinch Sensitivity**: Adjust pinch detection threshold (0.01-0.1)
- **Cursor Speed**: Adjust cursor movement speed (0.5-2.0x)
- **Dark Mode**: Toggle between dark and light themes

## Technical Details

- **Hand Tracking**: MediaPipe Hands with single-hand detection
- **Performance**: Optimized for real-time processing at 20+ FPS
- **Smoothing**: Exponential smoothing for cursor movement
- **Debouncing**: Gesture cooldown system prevents accidental triggers
- **Audio Feedback**: Optional click sounds using Web Audio API

## Troubleshooting

### Camera Not Working

**If you see "Camera: Error" message:**

1. **Check Camera Connection**
   - Ensure your webcam is physically connected
   - Try using it in another application (e.g., Zoom, Teams) to verify it works
   - Check Device Manager to see if camera is recognized

2. **Grant Camera Permissions**
   - Click the camera icon or popup when prompted
   - Go to browser settings → Privacy/Security → Camera and allow this site
   - **Chrome**: Settings → Privacy and security → Site settings → Camera
   - **Firefox**: Preferences → Privacy & Security → Camera

3. **Close Other Apps Using Camera**
   - Other applications (Zoom, Teams, OBS, etc.) may be blocking camera access
   - Close these apps and refresh the page

4. **Try Different Engine**
   - Select "TensorFlow.js HandPose" from the dropdown and try again
   - Different engines may work better on your setup

5. **Refresh Browser & Clear Cache**
   - Press Ctrl+Shift+Delete to clear browser cache
   - Close and reopen browser
   - Refresh the page (Ctrl+R)

6. **Browser Compatibility**
   - Use Chrome, Firefox, or Edge (latest versions)
   - Ensure HTTPS or localhost (webcam requires secure context)
   - Check browser console for detailed errors (F12)

### Low FPS / Laggy Detection

- Close background applications consuming CPU
- Ensure good lighting for better hand detection
- Reduce other browser tabs/extensions
- Try lower resolution video constraints

### Gestures Not Detected

- Adjust "Pinch Sensitivity" slider
- Ensure good hand visibility in camera frame
- Try different hand positions closer to camera
- Check debug panel for finger state information

### Browser Console (Debugging)

Press `F12` to open browser console and check:
- "Camera stream attached" - Camera is working
- "Hand detection result" - Tracking is active
- "Hand(s) detected" - Hands found in frame
- Error messages - Specific issues

## Browser Compatibility

- ✅ Chrome 88+
- ✅ Firefox 85+
- ✅ Edge 88+
- ❌ Safari (limited MediaPipe support)
- ❌ Mobile browsers (not optimized)

## License

This project is open source. Feel free to modify and distribute.

## Contributing

Contributions welcome! Please test on multiple browsers and ensure gestures work reliably.