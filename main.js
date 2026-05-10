// main.js - Main application logic and initialization

class AirMouseApp {
    constructor() {
        this.handTracker = null;
        this.gestureController = null;
        this.cursorController = null;
        
        this.isControlEnabled = false;
        this.previousLandmarks = null;
        this.trackingEngine = 'mediapipe'; // Default engine
        
        this.waitForScriptsAndInit();
    }
    
    async waitForScriptsAndInit() {
        console.log('Waiting for hand tracking scripts to load...');
        
        // Wait for scripts to load
        const checkScripts = () => {
            const mediaPipeReady = typeof Hands !== 'undefined' && typeof Camera !== 'undefined';
            const tensorFlowReady = typeof handpose !== 'undefined';
            return mediaPipeReady || tensorFlowReady;
        };
        
        if (!checkScripts()) {
            // Wait for scripts to load
            let attempts = 0;
            const maxAttempts = 50; // 5 seconds max
            
            const waitForLoad = () => {
                attempts++;
                if (checkScripts() || attempts >= maxAttempts) {
                    if (checkScripts()) {
                        console.log('Hand tracking scripts loaded successfully');
                        this.init();
                    } else {
                        console.warn('Some hand tracking scripts failed to load, but app can still start');
                        this.init();
                    }
                } else {
                    setTimeout(waitForLoad, 100);
                }
            };
            
            waitForLoad();
        } else {
            this.init();
        }
    }
    
    async init() {
        console.log('Initializing Air Mouse application...');
        
        // Get DOM elements
        const videoElement = document.getElementById('webcam');
        const canvasElement = document.getElementById('canvas');
        const cursorElement = document.getElementById('cursor');
        
        if (!videoElement || !canvasElement || !cursorElement) {
            console.error('Required DOM elements not found');
            alert('Error: Required page elements not found. Please refresh the page.');
            return;
        }
        
        console.log('DOM elements found, initializing components...');
        
        // Initialize components
        this.gestureController = new GestureController();
        this.cursorController = new CursorController(cursorElement);
        
        // Hand tracker will be created when user clicks start
        console.log('Components initialized, setting up event listeners...');
        
        // Setup UI event listeners
        this.setupEventListeners();
        
        console.log('Air Mouse application initialized successfully. Click "Start Hand Tracking" to begin.');
        
        // Log system info for debugging
        console.log('=== Air Mouse Debug Info ===');
        console.log('Browser:', navigator.userAgent);
        console.log('Secure context (HTTPS):', window.isSecureContext);
        console.log('getUserMedia available:', !!navigator.mediaDevices?.getUserMedia);
        console.log('MediaPipe available:', typeof Hands !== 'undefined');
        console.log('TensorFlow.js available:', typeof handpose !== 'undefined');
        console.log('Camera utils available:', typeof Camera !== 'undefined');
        console.log('============================');
    }
    
    setupEventListeners() {
        // Engine selection
        document.getElementById('trackingEngine').addEventListener('change', (e) => {
            this.trackingEngine = e.target.value;
            console.log('Switched to tracking engine:', this.trackingEngine);
        });
        
        // Start hand tracking button
        document.getElementById('startTracking').addEventListener('click', async () => {
            const btn = document.getElementById('startTracking');
            const cameraStatus = document.getElementById('cameraStatus');
            btn.textContent = 'Starting...';
            btn.disabled = true;
            cameraStatus.textContent = 'Camera: Requesting access...';
            cameraStatus.classList.remove('active');
            
            try {
                // Create appropriate hand tracker based on selected engine
                const videoElement = document.getElementById('webcam');
                const canvasElement = document.getElementById('canvas');
                
                if (this.trackingEngine === 'tensorflow' && typeof handpose !== 'undefined') {
                    this.handTracker = new TensorFlowHandTracker(videoElement, canvasElement, this.onHandResults.bind(this));
                } else if (this.trackingEngine === 'mediapipe' && typeof Hands !== 'undefined') {
                    this.handTracker = new MediaPipeHandTracker(videoElement, canvasElement, this.onHandResults.bind(this));
                } else if (typeof Hands !== 'undefined') {
                    console.warn('Requested engine not available, falling back to MediaPipe.');
                    this.handTracker = new MediaPipeHandTracker(videoElement, canvasElement, this.onHandResults.bind(this));
                } else if (typeof handpose !== 'undefined') {
                    console.warn('Requested engine not available, falling back to TensorFlow.js.');
                    this.handTracker = new TensorFlowHandTracker(videoElement, canvasElement, this.onHandResults.bind(this));
                } else {
                    throw new Error('No hand tracking library loaded. Refresh the page after checking network access.');
                }
                
                console.log('Hand tracker created, initializing...');
                cameraStatus.textContent = 'Camera: Initializing...';
                await this.handTracker.init();
                console.log('Hand tracker initialized, starting tracking...');
                cameraStatus.textContent = 'Camera: Active';
                cameraStatus.classList.add('active');
                
                this.handTracker.startTracking();
                btn.textContent = 'Tracking Started';
                btn.classList.add('active');
                
                // Enable gesture control button
                document.getElementById('toggleControl').disabled = false;
                document.getElementById('toggleControl').textContent = 'Enable Gesture Control';
            } catch (error) {
                console.error('Failed to start tracking:', error);
                btn.textContent = 'Start Failed - Retry';
                btn.disabled = false;
                cameraStatus.textContent = 'Camera: Error - ' + error.message;
                cameraStatus.classList.remove('active');
                alert('Failed to start hand tracking:\\n\\n' + error.message + '\\n\\nPlease check:\\n1. Camera is connected\\n2. Camera permissions are granted\\n3. No other app is using the camera');
            }
        });
        
        // Toggle gesture control
        document.getElementById('toggleControl').addEventListener('click', () => {
            this.isControlEnabled = !this.isControlEnabled;
            this.cursorController.setActive(this.isControlEnabled);
            
            const btn = document.getElementById('toggleControl');
            btn.textContent = this.isControlEnabled ? 'Disable Gesture Control' : 'Enable Gesture Control';
            btn.classList.toggle('active', this.isControlEnabled);
            
            document.getElementById('mode').textContent = this.isControlEnabled ? 'Active' : 'Inactive';
        });
        
        // Sensitivity slider
        document.getElementById('sensitivity').addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.gestureController.setPinchThreshold(value);
            document.getElementById('sensitivityValue').textContent = value.toFixed(2);
        });
        
        // Cursor speed slider
        document.getElementById('cursorSpeed').addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.cursorController.setSpeed(value);
            document.getElementById('cursorSpeedValue').textContent = value.toFixed(1);
        });
        
        // Dark mode toggle
        document.getElementById('darkModeToggle').addEventListener('click', () => {
            document.body.dataset.theme = document.body.dataset.theme === 'light' ? 'dark' : 'light';
        });
        
        // Handle window resize
        window.addEventListener('resize', () => {
            if (this.handTracker && this.handTracker.canvasElement) {
                this.handTracker.canvasElement.width = window.innerWidth;
                this.handTracker.canvasElement.height = window.innerHeight;
            }
        });
    }
    
    onHandResults(results, fps) {
        // Update FPS display
        document.getElementById('fps').textContent = fps;
        
        if (!this.isControlEnabled || !results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
            document.getElementById('gesture').textContent = 'None';
            this.updateDebugInfo(null);
            return;
        }
        
        const landmarks = results.multiHandLandmarks[0];
        
        // Detect gesture
        const gesture = this.gestureController.detectGesture(landmarks);
        document.getElementById('gesture').textContent = gesture.charAt(0).toUpperCase() + gesture.slice(1);
        
        // Handle gestures
        this.handleGesture(gesture, landmarks);
        
        // Update debug info
        this.updateDebugInfo(landmarks);
        
        // Store previous landmarks for scroll detection
        this.previousLandmarks = landmarks;
    }
    
    handleGesture(gesture, landmarks) {
        switch (gesture) {
            case 'move':
                const pos = this.gestureController.getCursorPosition(
                    landmarks, 
                    this.handTracker.canvasElement.width, 
                    this.handTracker.canvasElement.height,
                    window.innerWidth, 
                    window.innerHeight
                );
                if (pos) {
                    this.cursorController.updateTargetPosition(pos.x, pos.y);
                }
                break;
                
            case 'scroll':
                const scrollDelta = this.gestureController.getScrollDirection(landmarks, this.previousLandmarks);
                if (Math.abs(scrollDelta) > 0.01) {
                    this.cursorController.scroll(scrollDelta);
                }
                break;
                
            case 'left_click':
                this.cursorController.leftClick();
                break;
                
            case 'right_click':
                this.cursorController.rightClick();
                break;
                
            case 'double_click':
                this.cursorController.doubleClick();
                break;
        }
    }
    
    updateDebugInfo(landmarks) {
        if (!landmarks) {
            document.getElementById('fingerStates').textContent = 'No hand detected';
            document.getElementById('pinchDistances').textContent = '';
            return;
        }
        
        const fingerStates = this.gestureController.getFingerStates(landmarks);
        const pinchDistances = this.gestureController.getPinchDistances(landmarks);
        
        // Format finger states
        const fingerText = Object.entries(fingerStates)
            .map(([finger, raised]) => `${finger}: ${raised ? 'UP' : 'DOWN'}`)
            .join('\n');
        
        // Format pinch distances
        const pinchText = Object.entries(pinchDistances)
            .map(([pair, dist]) => `${pair}: ${dist.toFixed(3)}`)
            .join('\n');
        
        document.getElementById('fingerStates').textContent = fingerText;
        document.getElementById('pinchDistances').textContent = pinchText;
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AirMouseApp();
});