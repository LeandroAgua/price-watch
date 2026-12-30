import assert from "node:assert/strict";
import test from "node:test";
import { setLanguage } from "../extension/lib/i18n.js";
import { cleanKey, cleanPhone, composeMessage, sendWhatsApp } from "../extension/lib/whatsapp.js";
import { at } from "./helpers.mjs";

setLanguage("en");

test("phone and WhatsApp errors", async (t) => {
  assert.equal(cleanPhone("00351 912 345 678"), "+351912345678");
  assert.equal(cleanPhone("912 345 678"), "+351912345678");
  assert.throws(() => cleanPhone("12345"));
  t.mock.method(globalThis, "fetch", async () => new Response("<p>ERROR: APIKey 777 is wrong", { status: 201 }));
  await assert.rejects(sendWhatsApp({ phone: "+351912345678", apikey: "777" }, "hi"), (e) => /accept/.test(e.message) && !e.message.includes("777"));
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url.searchParams.get("phone"), "+351912345678");
    return new Response("Message queued");
  });
  await sendWhatsApp({ phone: "+351912345678", apikey: "777" }, "hi");
});

test("CallMeBot replies: the echoed text never counts as an error, a bad code does", async (t) => {
  const details = { phone: "912345678", apikey: "777" };
  const reply = (status, end) => t.mock.method(globalThis, "fetch", async (url) => new Response(`<p>Message to: +351912345678<p>Text to send: ${url.searchParams.get("text")}<p>${end}`, { status }));
  reply(200, "Message queued.");
  await sendWhatsApp(details, "*TV*\nThe site answered with an error (500). APIKey is invalid");
  reply(203, "<b>APIKey is invalid.</b> Please create a new one");
  await assert.rejects(sendWhatsApp(details, "hi"), (e) => e.key === "errBadKey");
  reply(210, "User is paused");
  await assert.rejects(sendWhatsApp(details, "a long alert ".repeat(40)), (e) => e.params.reason === "User is paused");
});

test("the code can be pasted with the bot's whole message", () => {
  assert.equal(cleanKey(" 123 123 "), "123123");
  assert.equal(cleanKey("API Activated for your phone number. Your APIKEY is 123123"), "123123");
  assert.equal(cleanKey("Your apikey is: 123123"), "123123");
  assert.equal(cleanKey("CallMeBot API Activated for 34000000000\nYour apikey is: 123123\n\nhttps://api.callmebot.com/whatsapp.php?phone=34000000000&text=This+is+a+test&apikey=123123"), "123123");
  assert.throws(() => cleanKey("  "));
});

test("several alerts become one message", () => {
  const alert = (title, name, priority) => ({ title, text: `${name}\nNow 5 €`, url: `https://x.pt/${name}`, priority });
  assert.equal(composeMessage([alert("Drop", "a")]), "*Drop*\na\nNow 5 €\nhttps://x.pt/a");
  const text = composeMessage([alert("Broken", "z", "low"), alert("Drop", "a"), alert("Target", "t", "high"), alert("Drop", "b")]);
  assert.match(text, /^\*PriceWatch: 4 /);
  const order = ["*Target*", "x.pt/t", "*Drop*", "x.pt/a", "x.pt/b", "*Broken*", "x.pt/z"].map((part) => text.indexOf(part));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), text);
  assert.equal(text.split("*Drop*").length, 2);

  const many = composeMessage([...Array.from({ length: 100 }, (_, i) => alert("Drop", "item" + i)), alert("Target", "wanted", "high")]);
  assert.ok(many.length < 1900);
  assert.ok(many.includes("wanted"));
  const listed = many.match(/https:/g).length;
  assert.ok(many.includes(String(101 - listed)), "the rest is counted");
});
