/** @typedef {'text' | 'keyframe' | 'reference'} AgnesVideoMode */
/** @typedef {'720P'} AgnesVideoSize */

const AGNES_VIDEO_25 = {
  modelKey: "agnes-video-2.5-flash",
  displayName: "Agnes Video 2.5 Flash",
  providerCode: "AGNES",
  providerName: "Agnes AI",
  fallbackModelId: "00000000-0000-4000-8000-000000000010",
  defaultMode: "text",
  defaultSeconds: "5",
  defaultSize: "720P",
  defaultAspectRatio: "16:9",
  minSeconds: 4,
  maxSeconds: 12,
  modes: ["text", "keyframe", "reference"],
  sizes: ["720P"],
  maxImages: 5,
  maxAudios: 3,
  aspectRatios: ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
  /** Flash is $0/second during the current Agnes promotion. */
  creditsPerSecond: {
    "720P": 0,
  },
};

/**
 * Output pixels for Agnes Video 2.5 Flash at 720P.
 * @param {string} _size
 * @param {string} aspectRatio
 * @returns {{ width: number, height: number }}
 */
function outputDimensions(_size, aspectRatio) {
  /** @type {Record<string, [number, number]>} */
  const table = {
    "21:9": [1680, 720],
    "16:9": [1280, 704],
    "4:3": [960, 720],
    "1:1": [720, 720],
    "3:4": [720, 960],
    "9:16": [720, 1280],
  };
  const pair = table[aspectRatio] ?? table["16:9"];
  return { width: pair[0], height: pair[1] };
}

/**
 * @param {string} size
 * @param {string} seconds
 */
function creditsForVideo(size, seconds) {
  const rate = AGNES_VIDEO_25.creditsPerSecond[size] ?? AGNES_VIDEO_25.creditsPerSecond["720P"];
  return rate * Number(seconds);
}

module.exports = {
  AGNES_VIDEO_25,
  outputDimensions,
  creditsForVideo,
};
