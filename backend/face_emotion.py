from typing import Dict, Any

try:
    import cv2  # type: ignore
    import numpy as np  # type: ignore
    HAS_OPENCV = True
except Exception:
    cv2 = None
    np = None
    HAS_OPENCV = False


def analyze_face_bytes(image_bytes: bytes) -> Dict[str, Any]:
    """
    Runs OpenCV Haar Cascade face & smile detection on uploaded image bytes.
    Gracefully reports if OpenCV isn't installed or no face is visible.
    """
    if not HAS_OPENCV:
        return {
            "available": False,
            "face_detected": False,
            "suggested_emotion": "reflective",
            "confidence": 0.4,
            "note": "OpenCV is not installed in this environment. Install opencv-python-headless to enable face detection.",
        }

    try:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return {
                "available": True,
                "face_detected": False,
                "suggested_emotion": "reflective",
                "confidence": 0.35,
                "note": "Could not decode image frame.",
            }

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
        smile_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_smile.xml")

        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.15, minNeighbors=5, minSize=(40, 40))
        if len(faces) == 0:
            return {
                "available": True,
                "face_detected": False,
                "faces_count": 0,
                "suggested_emotion": "reflective",
                "confidence": 0.42,
                "note": "No face clearly detected — relying on your words instead.",
            }

        x, y, w, h = faces[0]
        roi_gray = gray[y : y + h, x : x + w]
        smiles = smile_cascade.detectMultiScale(roi_gray, scaleFactor=1.7, minNeighbors=18, minSize=(25, 25))

        if len(smiles) > 0:
            return {
                "available": True,
                "face_detected": True,
                "faces_count": int(len(faces)),
                "suggested_emotion": "hopeful",
                "confidence": 0.72,
                "note": "OpenCV detected a subtle smile / lifted expression.",
            }

        brightness = float(np.mean(roi_gray))
        if brightness < 85:
            return {
                "available": True,
                "face_detected": True,
                "faces_count": int(len(faces)),
                "suggested_emotion": "melancholy",
                "confidence": 0.56,
                "note": "OpenCV detected a face in softer, darker lighting.",
            }

        return {
            "available": True,
            "face_detected": True,
            "faces_count": int(len(faces)),
            "suggested_emotion": "calm",
            "confidence": 0.61,
            "note": "OpenCV detected a neutral, still expression.",
        }
    except Exception as exc:
        return {
            "available": True,
            "face_detected": False,
            "suggested_emotion": "reflective",
            "confidence": 0.35,
            "note": f"Face analysis error: {exc}",
        }
