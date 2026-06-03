const { schedule } = require("@netlify/functions");
const update = require("./update-stockbit.js");

exports.handler = schedule("*/5 2-3 * * 1-5", async function () {
  return update.handler();
});
