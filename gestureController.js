// gestureController.js - Analyzes hand landmarks and detects gestures

class GestureController {
    constructor() {
        this.lastGesture = 'none';
        this.gestureCooldown = 0;
        this.cooldownTime = 500; // ms
        this.pinchThreshold = 0.05; // Default pinch distance threshold
        
        // Finger indices in MediaPipe hand landmarks
        this.fingerTips = {
            thumb: 4,
            index: 8,
            middle: 12,
            ring: 16,
            pinky: 20
        };
        
        this.fingerMCPs = {
            thumb: 2,
            index: 5,
            middle: 9,
            ring: 13,
            pinky: 17
        };
    }
    
    setPinchThreshold(threshold) {
        this.pinchThreshold = threshold;
    }
    
    // Calculate Euclidean distance between two points
    distance(p1, p2) {
        return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2 + (p1.z - p2.z) ** 2);
    }
    
    // Check if finger is raised (tip is above MCP in y-axis)
    isFingerRaised(landmarks, finger) {
        const tip = landmarks[this.fingerTips[finger]];
        const mcp = landmarks[this.fingerMCPs[finger]];
        return tip.y < mcp.y;
    }
    
    // Check if two fingers are pinching (close together)
    isPinching(landmarks, finger1, finger2) {
        const tip1 = landmarks[this.fingerTips[finger1]];
        const tip2 = landmarks[this.fingerTips[finger2]];
        const dist = this.distance(tip1, tip2);
        return dist < this.pinchThreshold;
    }
    
    // Get finger states for debugging
    getFingerStates(landmarks) {
        if (!landmarks) return {};
        
        return {
            thumb: this.isFingerRaised(landmarks, 'thumb'),
            index: this.isFingerRaised(landmarks, 'index'),
            middle: this.isFingerRaised(landmarks, 'middle'),
            ring: this.isFingerRaised(landmarks, 'ring'),
            pinky: this.isFingerRaised(landmarks, 'pinky')
        };
    }
    
    // Get pinch distances for debugging
    getPinchDistances(landmarks) {
        if (!landmarks) return {};
        
        return {
            'index-thumb': this.distance(landmarks[this.fingerTips.index], landmarks[this.fingerTips.thumb]),
            'middle-thumb': this.distance(landmarks[this.fingerTips.middle], landmarks[this.fingerTips.thumb]),
            'ring-thumb': this.distance(landmarks[this.fingerTips.ring], landmarks[this.fingerTips.thumb])
        };
    }
    
    // Detect current gesture
    detectGesture(landmarks) {
        if (!landmarks) return 'none';
        
        const fingerStates = this.getFingerStates(landmarks);
        
        // Check for cooldown
        if (this.gestureCooldown > 0) {
            this.gestureCooldown -= 16; // Approximate frame time at 60fps
            return this.lastGesture;
        }
        
        let gesture = 'none';
        
        // Priority order for gesture detection
        
        // 1. Scroll mode: Index + Middle raised
        if (fingerStates.index && fingerStates.middle && 
            !fingerStates.ring && !fingerStates.pinky) {
            gesture = 'scroll';
        }
        // 2. Double click: Thumb + Ring pinch
        else if (this.isPinching(landmarks, 'thumb', 'ring')) {
            gesture = 'double_click';
            this.gestureCooldown = this.cooldownTime;
        }
        // 3. Right click: Middle + Thumb pinch
        else if (this.isPinching(landmarks, 'middle', 'thumb')) {
            gesture = 'right_click';
            this.gestureCooldown = this.cooldownTime;
        }
        // 4. Left click: Index + Thumb pinch
        else if (this.isPinching(landmarks, 'index', 'thumb')) {
            gesture = 'left_click';
            this.gestureCooldown = this.cooldownTime;
        }
        // 5. Move cursor: Open palm (all fingers raised) OR only index raised
        else if ((fingerStates.index && fingerStates.middle && fingerStates.ring && fingerStates.pinky) ||
                 (fingerStates.index && !fingerStates.middle && !fingerStates.ring && !fingerStates.pinky)) {
            gesture = 'move';
        }
        
        // Update last gesture if changed
        if (gesture !== this.lastGesture && gesture !== 'none') {
            this.lastGesture = gesture;
        }
        
        return gesture;
    }
    
    // Get cursor position from index fingertip
    getCursorPosition(landmarks, videoWidth, videoHeight, screenWidth, screenHeight) {
        if (!landmarks) return null;
        
        const indexTip = landmarks[this.fingerTips.index];
        
        // Map from video coordinates to screen coordinates
        // Flip horizontally for mirror effect
        const x = (1 - indexTip.x) * screenWidth;
        const y = indexTip.y * screenHeight;
        
        return { x, y };
    }
    
    // Get scroll direction from finger movement
    getScrollDirection(landmarks, previousLandmarks) {
        if (!landmarks || !previousLandmarks) return 0;
        
        const currentY = landmarks[this.fingerTips.index].y;
        const previousY = previousLandmarks[this.fingerTips.index].y;
        
        const deltaY = currentY - previousY;
        
        // Return scroll amount (positive = scroll down, negative = scroll up)
        return deltaY * 1000; // Scale for sensitivity
    }
}