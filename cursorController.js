// cursorController.js - Controls virtual cursor movement, clicks, and scrolling

class CursorController {
    constructor(cursorElement) {
        this.cursorElement = cursorElement;
        this.currentX = window.innerWidth / 2;
        this.currentY = window.innerHeight / 2;
        this.targetX = this.currentX;
        this.targetY = this.currentY;
        this.smoothing = 0.1; // Smoothing factor for cursor movement
        this.speed = 1.0; // Cursor speed multiplier
        this.isActive = false;
        
        this.lastScrollTime = 0;
        this.scrollCooldown = 100; // ms
        
        this.init();
    }
    
    init() {
        // Set initial cursor position
        this.updateCursorPosition();
        
        // Start animation loop for smooth movement
        this.animate();
    }
    
    setSpeed(speed) {
        this.speed = speed;
    }
    
    setActive(active) {
        this.isActive = active;
        if (active) {
            this.cursorElement.classList.add('active');
        } else {
            this.cursorElement.classList.remove('active');
        }
    }
    
    // Update target cursor position
    updateTargetPosition(x, y) {
        if (!this.isActive) return;
        
        this.targetX = x * this.speed;
        this.targetY = y * this.speed;
        
        // Constrain to screen bounds
        this.targetX = Math.max(0, Math.min(window.innerWidth, this.targetX));
        this.targetY = Math.max(0, Math.min(window.innerHeight, this.targetY));
    }
    
    // Smooth cursor movement animation
    animate() {
        // Interpolate current position towards target
        this.currentX += (this.targetX - this.currentX) * this.smoothing;
        this.currentY += (this.targetY - this.currentY) * this.smoothing;
        
        this.updateCursorPosition();
        
        requestAnimationFrame(() => this.animate());
    }
    
    updateCursorPosition() {
        this.cursorElement.style.left = `${this.currentX}px`;
        this.cursorElement.style.top = `${this.currentY}px`;
    }
    
    // Simulate left click at current cursor position
    leftClick() {
        this.simulateClick('left');
    }
    
    // Simulate right click at current cursor position
    rightClick() {
        this.simulateClick('right');
    }
    
    // Simulate double click at current cursor position
    doubleClick() {
        this.simulateClick('left');
        setTimeout(() => this.simulateClick('left'), 100);
    }
    
    // Simulate mouse click
    simulateClick(button) {
        const element = document.elementFromPoint(this.currentX, this.currentY);
        if (!element) return;
        
        const eventType = button === 'left' ? 'click' : 'contextmenu';
        const event = new MouseEvent(eventType, {
            bubbles: true,
            cancelable: true,
            clientX: this.currentX,
            clientY: this.currentY,
            button: button === 'left' ? 0 : 2
        });
        
        element.dispatchEvent(event);
        
        // Visual feedback
        this.cursorElement.style.transform = 'translate(-50%, -50%) scale(1.5)';
        setTimeout(() => {
            this.cursorElement.style.transform = 'translate(-50%, -50%) scale(1)';
        }, 150);
        
        // Sound feedback (if supported)
        this.playClickSound();
    }
    
    // Scroll the page
    scroll(deltaY) {
        const now = Date.now();
        if (now - this.lastScrollTime < this.scrollCooldown) return;
        
        this.lastScrollTime = now;
        
        // Scroll the main content area
        window.scrollBy({
            top: deltaY,
            behavior: 'smooth'
        });
    }
    
    // Play click sound (optional)
    playClickSound() {
        // Create audio context for click sound
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
            
            gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.1);
        } catch (e) {
            // Audio not supported or blocked
        }
    }
    
    // Get current cursor position
    getPosition() {
        return { x: this.currentX, y: this.currentY };
    }
}