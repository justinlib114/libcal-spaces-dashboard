"use strict";
// Isolated test process: run the same server regression suite with bundled settings.
process.env.TEST_SETUP_BUNDLE = "true";
require("./server.test");
