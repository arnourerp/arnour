/* The schedule for the daily link check of imported roles (see job-link-check.js). Every 15 minutes it checks the few roles that are due (each role once a day).
   Does nothing until FEED_WORKER_SECRET exists in Netlify (created in Admin > Job feeds > Daily check; the same secret the Job feed uses). */
const check = require('./job-link-check.js')._run;

exports.handler = async function () {
  const secret = process.env.FEED_WORKER_SECRET;
  if (!secret) return { statusCode: 200, body: 'off' };
  try {
    const r = await check.tick(secret);
    console.log('job-link-check-cron: ' + JSON.stringify(r));
    return { statusCode: 200, body: JSON.stringify(r) };
  } catch (e) {
    console.log('job-link-check-cron: failed (' + (e && (e.name || e.message)) + ')');
    return { statusCode: 200, body: 'failed' };
  }
};
