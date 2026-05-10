"""Python Air Mouse - Webcam gesture cursor control using OpenCV and MediaPipe."""

from __future__ import annotations

import argparse
import sys
import time
from dataclasses import dataclass

import cv2
import mediapipe as mp
import numpy as np

try:
    import pyautogui
    pyautogui.FAILSAFE = False
    HAS_SYSTEM_CONTROL = True
except ImportError:
    HAS_SYSTEM_CONTROL = False


@dataclass
class GestureState:
    name: str
    left_click: bool = False
    right_click: bool = False
    double_click: bool = False
    scroll: float = 0.0
    move: bool = False


class PythonAirMouse:
    def __init__(
        self,
        camera_index: int,
        width: int,
        height: int,
        control_system_cursor: bool,
        sensitivity: float,
        smoothing: float,
        click_gap_frames: int,
    ):
        self.camera_index = camera_index
        self.width = width
        self.height = height
        self.control_system_cursor = control_system_cursor and HAS_SYSTEM_CONTROL
        self.sensitivity = sensitivity
        self.smoothing = smoothing
        self.click_gap_frames = click_gap_frames

        self.cap = None
        self.hands = None
        self.mp_draw = mp.solutions.drawing_utils
        self.screen_width, self.screen_height = pyautogui.size() if self.control_system_cursor else (width, height)
        self.prev_cursor = np.array([self.screen_width // 2, self.screen_height // 2], dtype=float)
        self.last_left_click = 0
        self.last_right_click = 0
        self.last_double_click = 0
        self.click_frame_count = 0

        self.init_camera()
        self.init_tracker()

    def init_camera(self) -> None:
        self.cap = cv2.VideoCapture(self.camera_index, cv2.CAP_ANY)
        if not self.cap.isOpened():
            raise RuntimeError(f'Unable to open camera index {self.camera_index}')

        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
        self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)

    def init_tracker(self) -> None:
        self.hands = mp.solutions.hands.Hands(
            static_image_mode=False,
            max_num_hands=1,
            min_detection_confidence=0.65,
            min_tracking_confidence=0.65,
        )

    def normalize_landmark(self, landmark: mp.framework.formats.landmark_pb2.NormalizedLandmark) -> tuple[float, float]:
        return float(landmark.x), float(landmark.y)

    def is_finger_up(self, landmarks: list[tuple[float, float]], tip: int, pip: int) -> bool:
        return landmarks[tip][1] < landmarks[pip][1]

    def distance(self, first: tuple[float, float], second: tuple[float, float]) -> float:
        return np.hypot(first[0] - second[0], first[1] - second[1])

    def detect_gesture(self, landmarks: list[tuple[float, float]]) -> GestureState:
        finger_tips = {'thumb': 4, 'index': 8, 'middle': 12, 'ring': 16, 'pinky': 20}
        finger_pips = {'thumb': 2, 'index': 6, 'middle': 10, 'ring': 14, 'pinky': 18}

        finger_up = {
            finger: self.is_finger_up(landmarks, finger_tips[finger], finger_pips[finger])
            for finger in finger_tips
        }

        thumb_index = self.distance(landmarks[4], landmarks[8])
        thumb_middle = self.distance(landmarks[4], landmarks[12])
        thumb_ring = self.distance(landmarks[4], landmarks[16])
        pinch_threshold = self.sensitivity

        gesture = GestureState('None')
        if finger_up['index'] and not finger_up['middle'] and not finger_up['ring'] and not finger_up['pinky']:
            gesture.name = 'Move'
            gesture.move = True

        if thumb_index < pinch_threshold:
            gesture.name = 'Left Click'
            gesture.left_click = True
        elif thumb_middle < pinch_threshold:
            gesture.name = 'Right Click'
            gesture.right_click = True
        elif thumb_ring < pinch_threshold:
            gesture.name = 'Double Click'
            gesture.double_click = True
        elif finger_up['index'] and finger_up['middle'] and not finger_up['ring']:
            gesture.name = 'Scroll'
            gesture.scroll = (landmarks[8][1] - landmarks[12][1]) * 100
        return gesture

    def map_to_screen(self, x: float, y: float) -> tuple[int, int]:
        screen_x = int(np.interp(x, [0.0, 1.0], [0, self.screen_width]))
        screen_y = int(np.interp(y, [0.0, 1.0], [0, self.screen_height]))
        smoothed = self.prev_cursor + (np.array([screen_x, screen_y], dtype=float) - self.prev_cursor) * self.smoothing
        self.prev_cursor = smoothed
        return int(smoothed[0]), int(smoothed[1])

    def perform_system_actions(self, gesture: GestureState, target: tuple[int, int]) -> None:
        if not self.control_system_cursor:
            return

        if gesture.move:
            pyautogui.moveTo(target[0], target[1], duration=0)

        if gesture.left_click and self.click_frame_count > self.click_gap_frames:
            pyautogui.click(button='left')
            self.last_left_click = self.click_frame_count
            self.click_frame_count = 0

        if gesture.right_click and self.click_frame_count > self.click_gap_frames:
            pyautogui.click(button='right')
            self.last_right_click = self.click_frame_count
            self.click_frame_count = 0

        if gesture.double_click and self.click_frame_count > self.click_gap_frames:
            pyautogui.doubleClick()
            self.last_double_click = self.click_frame_count
            self.click_frame_count = 0

        if abs(gesture.scroll) > 1.0:
            pyautogui.scroll(int(gesture.scroll))
            self.click_frame_count = 0

    def draw_ui(self, frame: np.ndarray, gesture: GestureState, target: tuple[int, int]) -> None:
        cv2.circle(frame, target, 12, (0, 255, 255), cv2.FILLED)
        cv2.circle(frame, target, 24, (0, 255, 255), 2)
        status_text = f'Gesture: {gesture.name} | Control: {"On" if self.control_system_cursor else "Off"}'
        cv2.putText(frame, status_text, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (224, 255, 0), 2)
        guidance = 'Press Q to quit. Press T to toggle system control.'
        cv2.putText(frame, guidance, (10, frame.shape[0] - 20), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)

    def run(self) -> None:
        if self.control_system_cursor and not HAS_SYSTEM_CONTROL:
            print('Warning: pyautogui is not installed. System cursor control is disabled.')

        print('Starting Python Air Mouse. Press Q to quit.')
        while True:
            success, frame = self.cap.read()
            if not success:
                print('Warning: Failed to read from camera.')
                break

            frame = cv2.flip(frame, 1)
            frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            results = self.hands.process(frame_rgb)
            self.click_frame_count += 1

            gesture = GestureState('None')
            target = (int(self.width / 2), int(self.height / 2))
            if results.multi_hand_landmarks:
                hand_landmarks = results.multi_hand_landmarks[0]
                self.mp_draw.draw_landmarks(
                    frame,
                    hand_landmarks,
                    mp.solutions.hands.HAND_CONNECTIONS,
                    self.mp_draw.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=3),
                    self.mp_draw.DrawingSpec(color=(255, 0, 255), thickness=2, circle_radius=2),
                )

                landmarks = [self.normalize_landmark(lm) for lm in hand_landmarks.landmark]
                gesture = self.detect_gesture(landmarks)
                target = self.map_to_screen(landmarks[8][0], landmarks[8][1])
                self.perform_system_actions(gesture, target)

            self.draw_ui(frame, gesture, target)
            cv2.imshow('Python Air Mouse', frame)

            key = cv2.waitKey(1) & 0xFF
            if key == ord('q'):
                break
            if key == ord('t'):
                if HAS_SYSTEM_CONTROL:
                    self.control_system_cursor = not self.control_system_cursor
                else:
                    print('pyautogui is not installed; system cursor control not available.')

        self.cleanup()

    def cleanup(self) -> None:
        if self.hands:
            self.hands.close()
        if self.cap:
            self.cap.release()
        cv2.destroyAllWindows()


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description='Python Air Mouse with OpenCV and MediaPipe')
    parser.add_argument('--camera', type=int, default=0, help='Camera index (default: 0)')
    parser.add_argument('--width', type=int, default=640, help='Capture width')
    parser.add_argument('--height', type=int, default=480, help='Capture height')
    parser.add_argument('--sensitivity', type=float, default=0.05, help='Pinch/gesture sensitivity threshold')
    parser.add_argument('--smoothing', type=float, default=0.25, help='Cursor smoothing factor (0.0-1.0)')
    parser.add_argument('--click-gap', type=int, default=10, help='Minimum frames between clicks')
    parser.add_argument('--control-cursor', action='store_true', help='Enable system cursor control with gestures')
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    try:
        app = PythonAirMouse(
            camera_index=args.camera,
            width=args.width,
            height=args.height,
            control_system_cursor=args.control_cursor,
            sensitivity=args.sensitivity,
            smoothing=args.smoothing,
            click_gap_frames=args.click_gap,
        )
        app.run()
        return 0
    except Exception as exc:
        print(f'Error: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
