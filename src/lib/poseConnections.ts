/**
 * Pairs of landmark indices to draw skeleton lines (MediaPipe Pose 33-landmark topology).
 * Format: [fromIndex, toIndex]
 */
export const POSE_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 7],   // face
  [0, 4], [4, 5], [5, 6], [6, 8],
  [9, 10],                            // shoulders
  [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],  // left arm
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22],            // right arm
  [23, 24], [23, 25], [25, 27], [27, 29], [27, 31],            // left leg
  [24, 26], [26, 28], [28, 30], [28, 32],                      // right leg
]
