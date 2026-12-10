const { getStore } = require("@netlify/blobs");
const webpush = require("web-push");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { title, body, message, password } = JSON.parse(event.body || "{}");

    if (password && password !== (process.env.ADMIN_PASSWORD || "Tom1623")) {
      return { statusCode: 401, body: "Unauthorized" };
    }

    webpush.setVapidDetails(
      "mailto:admin@stewardline.app",
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );

    const store = getStore("push-subscriptions");
    const { blobs } = await store.list();

    const payload = JSON.stringify({
      title: title || "Steward Line",
      body: body || message || "New update"
    });

    let sent = 0;
    for (const blob of blobs) {
      const sub = await store.get(blob.key, { type: "json" });
      if (!sub) continue;
      try {
        await webpush.sendNotification(sub, payload);
        sent++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await store.delete(blob.key);
        }
      }
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true, sent })
    };
  } catch (err) {
    return { statusCode: 500, body: err.message };
  }
};
