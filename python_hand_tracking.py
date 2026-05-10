"""Python webcam hand tracking demo using OpenCV and MediaPipe.

This optional script demonstrates local hand tracking and gesture state detection
using Python packages instead of browser-based tracking.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np


class PythonHandTracker:
    def __init__(self, max_hands: int = 1, detection_confidence: float = 0.7, tracking_confidence: float = 0.7):
        self.max_hands = max_hands
        self.detection_confidence = detection_confidence
        self.tracking_confidence = tracking_confidence
        self.mp_hands = mp.solutions.hands
        self.mp_draw = mp.solutions.drawing_utils
        self.hands = self.mp_hands.Hands(
            max_num_hands=self.max_hands,
            min_detection_confidence=self.detection_confidence,
            min_tracking_confidence=self.tracking_confidence
        )

    def detect(self, frame: np.ndarray) -> tuple[np.ndarray, list[dict]]:
        image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.hands.process(image_rgb)
        hand_data: list[dict] = []

        if results.multi_hand_landmarks:
            for hand_landmarks in results.multi_hand_landmarks:
                landmark_positions = [
                    {'x': lm.x, 'y': lm.y, 'z': lm.z}
                    for lm in hand_landmarks.landmark
                ]
                hand_data.append({'landmarks': landmark_positions})
                self.mp_draw.draw_landmarks(
                    frame,
                    hand_landmarks,
                    self.mp_hands.HAND_CONNECTIONS,
                    self.mp_draw.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=3),
                    self.mp_draw.DrawingSpec(color=(255, 0, 255), thickness=2, circle_radius=2)
                )

        return frame, hand_data

    def close(self) -> None:
        self.hands.close()


def get_finger_state(landmarks: list[dict], finger_tip: int, finger_mcp: int) -> bool:
    return landmarks[finger_tip]['y'] < landmarks[finger_mcp]['y']


def detect_gesture(landmarks: list[dict]) -> str:
    finger_tips = {'thumb': 4, 'index': 8, 'middle': 12, 'ring': 16, 'pinky': 20}
    finger_mcps = {'thumb': 2, 'index': 5, 'middle': 9, 'ring': 13, 'pinky': 17}

    finger_states = {
        finger: get_finger_state(landmarks, finger_tips[finger], finger_mcps[finger])
        for finger in finger_tips
    }

    def distance(i: int, j: int) -> float:
        dx = landmarks[i]['x'] - landmarks[j]['x']
        dy = landmarks[i]['y'] - landmarks[j]['y']
        return np.hypot(dx, dy)

    pinch_threshold = 0.05
    thumb_index = distance(finger_tips['thumb'], finger_tips['index'])
    thumb_middle = distance(finger_tips['thumb'], finger_tips['middle'])
    thumb_ring = distance(finger_tips['thumb'], finger_tips['ring'])

    if finger_states['index'] and finger_states['middle'] and not finger_states['ring'] and not finger_states['pinky']:
        return 'Scroll'
    if thumb_ring < pinch_threshold:
        return 'Double Click'
    if thumb_middle < pinch_threshold:
        return 'Right Click'
    if thumb_index < pinch_threshold:
        return 'Left Click'
    if finger_states['index'] and not finger_states['middle'] and not finger_states['ring'] and not finger_states['pinky']:
        return 'Move'
    if all(finger_states.values()):
        return 'Move'
    return 'None'


def format_status(hand_data: list[dict]) -> str:
    if not hand_data:
        return 'No hand detected'
    landmarks = hand_data[0]['landmarks']
    gesture = detect_gesture(landmarks)
    return f'Gesture: {gesture}'


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description='Python Air Mouse hand tracking demo with OpenCV/MediaPipe')
    parser.add_argument('--camera', type=int, default=0, help='Camera index (default: 0)')
    parser.add_argument('--width', type=int, default=640, help='Capture width')
    parser.add_argument('--height', type=int, default=480, help='Capture height')
    parser.add_argument('--no-gui', action='store_true', help='Run without GUI display')
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    cap = cv2.VideoCapture(args.camera, cv2.CAP_ANY)
    if not cap.isOpened():
        print('Error: Could not open camera', file=sys.stderr)
        return 1

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, args.width)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, args.height)

    tracker = PythonHandTracker()
    print('Starting local hand tracking. Press Q to quit.')

    while True:
        success, frame = cap.read()
        if not success:
            print('Warning: Unable to read frame from camera', file=sys.stderr)
            break

        frame, hand_data = tracker.detect(frame)
        status = format_status(hand_data)

        cv2.putText(frame, status, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 0), 2)

        if not args.no_gui:
            cv2.imshow('Python Air Mouse Hand Tracking', frame)
            key = cv2.waitKey(1) & 0xFF
            if key == ord('q'):
                break

    tracker.close()
    cap.release()
    cv2.destroyAllWindows()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
