// handTracking.js - Handles webcam access and hand tracking (MediaPipe and TensorFlow implementations)

// MediaPipe Hand Tracker
class MediaPipeHandTracker {
    constructor(videoElement, canvasElement, onResultsCallback) {
        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.canvasCtx = canvasElement.getContext('2d');
        this.onResultsCallback = onResultsCallback;
        
        this.hands = null;
        this.camera = null;
        this.lastFrameTime = 0;
        this.fps = 0;
        
        this.init();
    }
    
    async init() {
        try {
            console.log('Initializing MediaPipe Hands...');
            
            // Check if video element exists and is visible
            if (!this.videoElement) {
                throw new Error('Video element not found in DOM');
            }
            console.log('Video element found:', this.videoElement);
            
            // Initialize MediaPipe Hands
            this.hands = new Hands({
                locateFile: (file) => {
                    console.log('Loading MediaPipe file:', file);
                    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`;
                }
            });
            
            this.hands.setOptions({
                maxNumHands: 1,
                modelComplexity: 1,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });
            
            this.hands.onResults(this.onResults.bind(this));
            
            console.log('MediaPipe Hands initialized, setting up camera...');
            
            // Initialize webcam
            await this.setupCamera();
            
            console.log('MediaPipe hand tracking initialization complete');
        } catch (error) {
            console.error('Failed to initialize MediaPipe hand tracking:', error);
            alert('Failed to initialize MediaPipe hand tracking: ' + error.message + '\n\nPlease check your internet connection and try refreshing the page.');
            throw error;
        }
    }
    
    async setupCamera() {
        console.log('Requesting webcam access...');
        
        // Try different constraint options in order of preference
        const constraintOptions = [
            // Full HD with ideal dimensions
            {
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                }
            },
            // VGA with ideal dimensions
            {
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    facingMode: 'user'
                }
            },
            // Minimal constraints - just request video
            {
                video: true
            }
        ];
        
        let stream = null;
        let lastError = null;
        
        // Try each constraint option
        for (let i = 0; i < constraintOptions.length; i++) {
            try {
                console.log(`Attempting camera access with constraint set ${i + 1}...`);
                stream = await navigator.mediaDevices.getUserMedia(constraintOptions[i]);
                console.log(`Camera access granted with constraint set ${i + 1}`);
                break;
            } catch (error) {
                console.warn(`Constraint set ${i + 1} failed:`, error.message);
                lastError = error;
                // Continue to next constraint option
            }
        }
        
        if (!stream) {
            console.error('Failed to get camera stream with all constraint options:', lastError);
            if (lastError.name === 'NotAllowedError') {
                alert('Camera access denied. Please allow camera access in your browser settings and refresh the page.');
            } else if (lastError.name === 'NotFoundError') {
                alert('No camera found. Please connect a camera and refresh the page.');
            } else if (lastError.name === 'NotReadableError') {
                alert('Camera is in use by another application. Please close other apps using the camera and refresh.');
            } else {
                alert('Error accessing camera: ' + lastError.message);
            }
            throw lastError;
        }
        
        // Attach stream to video element
        this.videoElement.srcObject = stream;
        console.log('Camera stream attached to video element');
        
        // Make sure video element is visible
        this.videoElement.style.display = 'block';
        
        // Wait for video to be ready
        return new Promise((resolve, reject) => {
            let resolved = false;
            
            // Timeout after 5 seconds
            const timeout = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    console.error('Timeout waiting for video metadata');
                    reject(new Error('Timeout waiting for video to load'));
                }
            }, 5000);
            
            // Try multiple events that might fire
            const onLoadedMetadata = () => {
                if (resolved) return;
                resolved = true;
                clearTimeout(timeout);
                
                console.log('Video metadata loaded, dimensions:', this.videoElement.videoWidth, 'x', this.videoElement.videoHeight);
                this.canvasElement.width = this.videoElement.videoWidth;
                this.canvasElement.height = this.videoElement.videoHeight;
                
                // Ensure video is playing
                const playPromise = this.videoElement.play();
                if (playPromise !== undefined) {
                    playPromise.catch(error => {
                        console.warn('Video play failed:', error);
                    });
                }
                
                resolve();
            };
            
            this.videoElement.onloadedmetadata = onLoadedMetadata;
            
            // Also listen for canplay event as fallback
            this.videoElement.oncanplay = () => {
                if (!resolved && this.videoElement.videoWidth > 0) {
                    onLoadedMetadata();
                }
            };
            
            // If metadata is already available, resolve immediately
            if (this.videoElement.readyState >= 1 && this.videoElement.videoWidth > 0) {
                onLoadedMetadata();
            }
            
            // Ensure video is playing
            const playPromise = this.videoElement.play();
            if (playPromise !== undefined) {
                playPromise.catch(error => {
                    console.warn('Initial video play failed:', error);
                });
            }
        });
    }
    
    onResults(results) {
        // Calculate FPS
        const now = performance.now();
        if (this.lastFrameTime > 0) {
            this.fps = Math.round(1000 / (now - this.lastFrameTime));
        }
        this.lastFrameTime = now;
        
        // Clear canvas
        this.canvasCtx.save();
        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
        
        // Draw video frame
        this.canvasCtx.drawImage(this.videoElement, 0, 0, this.canvasElement.width, this.canvasElement.height);
        
        // Check if hands are detected
        const hasHands = results.multiHandLandmarks && results.multiHandLandmarks.length > 0;
        console.log('MediaPipe hand detection result:', hasHands ? `${results.multiHandLandmarks.length} hand(s) detected` : 'No hands detected');
        
        // Draw hand landmarks if detected
        if (hasHands) {
            const landmarks = results.multiHandLandmarks[0];
            
            // Draw connections - check if HAND_CONNECTIONS is available
            if (typeof HAND_CONNECTIONS !== 'undefined') {
                drawConnectors(this.canvasCtx, landmarks, HAND_CONNECTIONS, {
                    color: '#00ffff',
                    lineWidth: 2
                });
            } else {
                console.warn('HAND_CONNECTIONS not available, skipping connection drawing');
            }
            
            // Draw landmarks
            drawLandmarks(this.canvasCtx, landmarks, {
                color: '#ff0000',
                lineWidth: 1,
                radius: 3
            });
        }
        
        this.canvasCtx.restore();
        
        // Call callback with results
        if (this.onResultsCallback) {
            this.onResultsCallback(results, this.fps);
        }
    }
    
    startTracking() {
        console.log('Starting MediaPipe hand tracking...');
        
        if (this.camera) {
            this.camera.stop();
            this.camera = null;
        }
        
        if (typeof Camera !== 'undefined') {
            try {
                this.camera = new Camera(this.videoElement, {
                    onFrame: async () => {
                        if (this.hands) {
                            await this.hands.send({ image: this.videoElement });
                        }
                    },
                    width: 640,
                    height: 480
                });
                
                this.camera.start();
                console.log('MediaPipe hand tracking started successfully with Camera util');
                return;
            } catch (error) {
                console.warn('MediaPipe Camera util unavailable or failed. Falling back to manual frame loop.', error);
            }
        } else {
            console.warn('MediaPipe Camera class is not available. Using manual frame loop fallback.');
        }
        
        // Fallback path: manually send video frames to MediaPipe Hands
        this.isManualFrameLoop = true;
        const frameLoop = async () => {
            if (!this.isManualFrameLoop) return;
            try {
                if (this.hands && this.videoElement.readyState >= 2) {
                    await this.hands.send({ image: this.videoElement });
                }
            } catch (error) {
                console.error('Error sending video frame to MediaPipe Hands:', error);
            }
            this.manualFrameId = requestAnimationFrame(frameLoop);
        };
        
        this.manualFrameId = requestAnimationFrame(frameLoop);
        console.log('MediaPipe hand tracking started with manual video frame loop fallback');
    }
    
    stopTracking() {
        if (this.camera) {
            this.camera.stop();
            this.camera = null;
        }
        if (this.isManualFrameLoop) {
            this.isManualFrameLoop = false;
            if (this.manualFrameId) {
                cancelAnimationFrame(this.manualFrameId);
                this.manualFrameId = null;
            }
        }
    }
    
    getFPS() {
        return this.fps;
    }
}

// TensorFlow.js HandPose Tracker
class TensorFlowHandTracker {
    constructor(videoElement, canvasElement, onResultsCallback) {
        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.canvasCtx = canvasElement.getContext('2d');
        this.onResultsCallback = onResultsCallback;
        
        this.model = null;
        this.animationId = null;
        this.lastFrameTime = 0;
        this.fps = 0;
        
        this.init();
    }
    
    async init() {
        try {
            console.log('Initializing TensorFlow.js HandPose...');
            
            // Load the model
            this.model = await handpose.load();
            console.log('TensorFlow.js HandPose model loaded');
            
            // Initialize webcam
            await this.setupCamera();
            
            console.log('TensorFlow.js hand tracking initialization complete');
        } catch (error) {
            console.error('Failed to initialize TensorFlow.js hand tracking:', error);
            alert('Failed to initialize TensorFlow.js hand tracking: ' + error.message + '\n\nPlease check your internet connection and try refreshing the page.');
            throw error;
        }
    }
    
    async setupCamera() {
        console.log('Requesting webcam access for TensorFlow.js...');
        
        // Try different constraint options
        const constraintOptions = [
            {
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                }
            },
            {
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    facingMode: 'user'
                }
            },
            {
                video: true
            }
        ];
        
        let stream = null;
        let lastError = null;
        
        // Try each constraint option
        for (let i = 0; i < constraintOptions.length; i++) {
            try {
                console.log(`Attempting TensorFlow.js camera access with constraint set ${i + 1}...`);
                stream = await navigator.mediaDevices.getUserMedia(constraintOptions[i]);
                console.log(`TensorFlow.js camera access granted with constraint set ${i + 1}`);
                break;
            } catch (error) {
                console.warn(`Constraint set ${i + 1} failed:`, error.message);
                lastError = error;
            }
        }
        
        if (!stream) {
            console.error('Failed to get camera stream for TensorFlow.js:', lastError);
            if (lastError.name === 'NotAllowedError') {
                alert('Camera access denied. Please allow camera access in your browser settings and refresh the page.');
            } else if (lastError.name === 'NotFoundError') {
                alert('No camera found. Please connect a camera and refresh the page.');
            } else {
                alert('Error accessing camera: ' + lastError.message);
            }
            throw lastError;
        }
        
        // Attach stream to video element
        this.videoElement.srcObject = stream;
        console.log('Camera stream attached to video element');
        
        this.videoElement.style.display = 'block';
        
        // Wait for video to be ready
        return new Promise((resolve, reject) => {
            let resolved = false;
            const timeout = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    console.error('Timeout waiting for video metadata (TensorFlow.js)');
                    reject(new Error('Timeout waiting for video to load'));
                }
            }, 5000);
            
            const onLoadedMetadata = () => {
                if (resolved) return;
                resolved = true;
                clearTimeout(timeout);
                
                console.log('Video metadata loaded for TensorFlow.js, dimensions:', this.videoElement.videoWidth, 'x', this.videoElement.videoHeight);
                this.canvasElement.width = this.videoElement.videoWidth;
                this.canvasElement.height = this.videoElement.videoHeight;
                
                const playPromise = this.videoElement.play();
                if (playPromise !== undefined) {
                    playPromise.catch(error => {
                        console.warn('Video play failed (TensorFlow.js):', error);
                    });
                }
                
                resolve();
            };
            
            this.videoElement.onloadedmetadata = onLoadedMetadata;
            this.videoElement.oncanplay = () => {
                if (!resolved && this.videoElement.videoWidth > 0) {
                    onLoadedMetadata();
                }
            };
            
            const playPromise = this.videoElement.play();
            if (playPromise !== undefined) {
                playPromise.catch(error => {
                    console.warn('Initial video play failed (TensorFlow.js):', error);
                });
            }
        });
    }
    
    async detectHands() {
        if (!this.model || !this.videoElement) return;
        
        try {
            const predictions = await this.model.estimateHands(this.videoElement);
            
            // Calculate FPS
            const now = performance.now();
            if (this.lastFrameTime > 0) {
                this.fps = Math.round(1000 / (now - this.lastFrameTime));
            }
            this.lastFrameTime = now;
            
            // Clear canvas
            this.canvasCtx.save();
            this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
            
            // Draw video frame
            this.canvasCtx.drawImage(this.videoElement, 0, 0, this.canvasElement.width, this.canvasElement.height);
            
            // Convert TensorFlow.js predictions to MediaPipe-like format for compatibility
            const results = this.convertPredictionsToResults(predictions);
            
            console.log('TensorFlow.js hand detection result:', predictions.length > 0 ? `${predictions.length} hand(s) detected` : 'No hands detected');
            
            // Draw hand landmarks if detected
            if (predictions.length > 0) {
                this.drawHand(predictions[0]);
            }
            
            this.canvasCtx.restore();
            
            // Call callback with converted results
            if (this.onResultsCallback) {
                this.onResultsCallback(results, this.fps);
            }
        } catch (error) {
            console.error('Error in TensorFlow.js hand detection:', error);
        }
    }
    
    convertPredictionsToResults(predictions) {
        // Convert TensorFlow.js predictions to a format similar to MediaPipe results
        if (predictions.length === 0) {
            return { multiHandLandmarks: [] };
        }
        
        const prediction = predictions[0];
        const landmarks = prediction.landmarks.map(point => ({
            x: point[0] / this.videoElement.videoWidth,
            y: point[1] / this.videoElement.videoHeight,
            z: point[2] / 1000 // Normalize z-coordinate
        }));
        
        return {
            multiHandLandmarks: [landmarks]
        };
    }
    
    drawHand(prediction) {
        const landmarks = prediction.landmarks;
        
        // Draw landmarks
        this.canvasCtx.fillStyle = '#ff0000';
        landmarks.forEach(point => {
            this.canvasCtx.beginPath();
            this.canvasCtx.arc(point[0], point[1], 3, 0, 2 * Math.PI);
            this.canvasCtx.fill();
        });
        
        // Draw connections (simplified)
        this.canvasCtx.strokeStyle = '#00ffff';
        this.canvasCtx.lineWidth = 2;
        
        // Draw finger connections
        const connections = [
            [0, 1], [1, 2], [2, 3], [3, 4], // thumb
            [0, 5], [5, 6], [6, 7], [7, 8], // index
            [0, 9], [9, 10], [10, 11], [11, 12], // middle
            [0, 13], [13, 14], [14, 15], [15, 16], // ring
            [0, 17], [17, 18], [18, 19], [19, 20] // pinky
        ];
        
        connections.forEach(([start, end]) => {
            this.canvasCtx.beginPath();
            this.canvasCtx.moveTo(landmarks[start][0], landmarks[start][1]);
            this.canvasCtx.lineTo(landmarks[end][0], landmarks[end][1]);
            this.canvasCtx.stroke();
        });
    }
    
    startTracking() {
        console.log('Starting TensorFlow.js hand tracking...');
        
        const detectFrame = () => {
            this.detectHands();
            this.animationId = requestAnimationFrame(detectFrame);
        };
        
        detectFrame();
        console.log('TensorFlow.js hand tracking started successfully');
    }
    
    stopTracking() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
    
    getFPS() {
        return this.fps;
    }
}