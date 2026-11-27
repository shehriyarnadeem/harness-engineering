import "../server/env";
import { client, MODEL } from "../harness/model";

const message = await client.messages.create({
  model: MODEL,
  max_tokens: 50,
  messages: [{ role: "user", content: "Reply with exactly: harness online" }],
});

console.log(message.content);
console.log(message.stop_reason, message.usage);