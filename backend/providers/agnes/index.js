const { AGNES_VIDEO_25 } = require("../../config/agnes");
const { createAndWaitForVideo } = require("./video");
const { buildVideoCreateBody } = require("./videoRequest");

module.exports = {
  AGNES_VIDEO_25,
  createAndWaitForVideo,
  buildVideoCreateBody,
};
